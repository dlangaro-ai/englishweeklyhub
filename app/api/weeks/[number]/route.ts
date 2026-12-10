import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import { deleteUploadedFiles, loadWeeks, saveWeeks } from "@/lib/blob";
import { ExtraActivity, LibraryLink, SummaryButton, Week } from "@/lib/courseData";
import { normalizeUrl } from "@/lib/normalizeUrl";
import { sanitizeRichText } from "@/lib/sanitizeHtml";
import { clampImageWidth, IMAGE_ALIGNS } from "@/lib/imageSize";

const EDITABLE_FIELDS = [
  "title",
  "unit",
  "summary",
  "summaryImage",
  "summaryImageWidth",
  "summaryImageAlign",
  "summaryButtons",
  "books",
  "bookImage",
  "bookImageWidth",
  "bookImage2",
  "bookImage2Width",
  "homework",
  "homeworkImage",
  "homeworkImageWidth",
  "bonusText",
  "bonusImage",
  "bonusImageWidth",
  "libraryText",
  "libraryImage",
  "libraryImageWidth",
  "libraryLinks",
  "resourceIds",
  "published",
  "extraActivities"
] as const;

const IMAGE_WIDTH_FIELDS = new Set([
  "summaryImageWidth",
  "bookImageWidth",
  "bookImage2Width",
  "homeworkImageWidth",
  "bonusImageWidth",
  "libraryImageWidth"
]);

const MAX_SUMMARY_BUTTONS = 8;

function validateSummaryButtons(buttons: unknown): string | null {
  if (!Array.isArray(buttons)) return "summaryButtons must be a list.";
  if (buttons.length > MAX_SUMMARY_BUTTONS) {
    return `You can only have up to ${MAX_SUMMARY_BUTTONS} buttons.`;
  }
  for (const button of buttons) {
    const candidate = button as Partial<SummaryButton>;
    if (!candidate?.label?.trim() || !candidate?.href?.trim()) {
      return "Each button needs a name and a destination.";
    }
  }
  return null;
}

const MAX_LIBRARY_LINKS = 12;

function validateLibraryLinks(links: unknown): string | null {
  if (!Array.isArray(links)) return "libraryLinks must be a list.";
  if (links.length > MAX_LIBRARY_LINKS) {
    return `You can only have up to ${MAX_LIBRARY_LINKS} library links.`;
  }
  for (const link of links) {
    const candidate = link as Partial<LibraryLink>;
    if (!candidate?.title || !candidate?.href) {
      return "Each library link needs a title and a URL.";
    }
  }
  return null;
}

const MAX_ACTIVITY_LINKS = 5;

const MAX_BY_TYPE: Partial<Record<NonNullable<ExtraActivity["resourceType"]>, number>> = {
  image: 3,
  link: 3,
  pdf: 2,
  list: 5,
  audio: 3
};

function validateExtraActivities(activities: unknown): string | null {
  if (!Array.isArray(activities)) return "extraActivities must be a list.";

  const counts: Record<string, number> = {};
  for (const activity of activities) {
    const type = (activity as ExtraActivity)?.resourceType;
    if (!type) continue;
    counts[type] = (counts[type] ?? 0) + 1;
  }

  for (const [type, max] of Object.entries(MAX_BY_TYPE)) {
    if ((counts[type] ?? 0) > max) {
      return `You can only have up to ${max} ${type} activities per week.`;
    }
  }

  return null;
}

async function isEditor() {
  const cookieStore = await cookies();
  return isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ number: string }> }
) {
  if (!(await isEditor())) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }

  const { number } = await params;
  const weekNumber = Number(number);
  const body = await request.json();

  const updates: Record<string, unknown> = {};
  for (const key of EDITABLE_FIELDS) {
    if (key in body) updates[key] = body[key];
  }

  // Image widths: clamp to a sane range, or drop entirely (null → cleared).
  for (const key of IMAGE_WIDTH_FIELDS) {
    if (!(key in updates)) continue;
    if (updates[key] === null) continue;
    const clamped = clampImageWidth(updates[key]);
    if (clamped === undefined) delete updates[key];
    else updates[key] = clamped;
  }

  if ("resourceIds" in updates) {
    const ids = updates.resourceIds;
    if (
      !Array.isArray(ids) ||
      ids.length > MAX_LIBRARY_LINKS ||
      !ids.every((id) => typeof id === "string" && id.length < 80)
    ) {
      return NextResponse.json(
        { error: `A week can show up to ${MAX_LIBRARY_LINKS} resources.` },
        { status: 400 }
      );
    }
    updates.resourceIds = Array.from(new Set(ids as string[]));
  }

  if ("summaryButtons" in updates) {
    const validationError = validateSummaryButtons(updates.summaryButtons);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }
    updates.summaryButtons = (updates.summaryButtons as SummaryButton[]).map((button) => ({
      id: String(button.id || `button-${Date.now()}`),
      label: button.label.trim().slice(0, 40),
      href: normalizeUrl(button.href)
    }));
  }

  if ("libraryLinks" in updates) {
    const validationError = validateLibraryLinks(updates.libraryLinks);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }
    updates.libraryLinks = (updates.libraryLinks as LibraryLink[]).map((link) => {
      const width = clampImageWidth(link.imageWidth);
      const next = { ...link, href: normalizeUrl(link.href) };
      if (width === undefined) delete next.imageWidth;
      else next.imageWidth = width;
      return next;
    });
  }

  if ("extraActivities" in updates) {
    const validationError = validateExtraActivities(updates.extraActivities);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }
    updates.extraActivities = (updates.extraActivities as ExtraActivity[]).map((activity) => {
      const width = clampImageWidth(activity.imageWidth);
      const next = { ...activity };
      if (width === undefined) delete next.imageWidth;
      else next.imageWidth = width;

      // Picture + extra links on a listening (audio) card.
      const extraWidth = clampImageWidth(activity.extraImageWidth);
      if (typeof next.extraImage !== "string" || !next.extraImage.trim()) {
        delete next.extraImage;
        delete next.extraImageWidth;
      } else if (extraWidth === undefined) delete next.extraImageWidth;
      else next.extraImageWidth = extraWidth;

      const links = Array.isArray(activity.extraLinks)
        ? activity.extraLinks
            .filter((link) => typeof link?.href === "string" && link.href.trim())
            .slice(0, MAX_ACTIVITY_LINKS)
            .map((link) => ({
              label: typeof link.label === "string" ? link.label.trim().slice(0, 120) : "",
              href: normalizeUrl(link.href)
            }))
        : [];
      if (links.length) next.extraLinks = links;
      else delete next.extraLinks;
      return next;
    });
  }

  for (const field of ["summary", "books", "homework", "libraryText"] as const) {
    if (typeof updates[field] === "string") {
      updates[field] = sanitizeRichText(updates[field] as string);
    }
  }

  if (
    "summaryImageAlign" in updates &&
    updates.summaryImageAlign !== null &&
    !IMAGE_ALIGNS.includes(updates.summaryImageAlign as never)
  ) {
    delete updates.summaryImageAlign;
  }

  try {
    const weeks = await loadWeeks();
    const index = weeks.findIndex((week) => week.number === weekNumber);

    if (index === -1) {
      return NextResponse.json({ error: "Week not found" }, { status: 404 });
    }

    const updated: Record<string, unknown> = { ...weeks[index], ...updates };
    for (const key of Object.keys(updates)) {
      if (updates[key] === null) delete updated[key];
    }

    const previousActivities = weeks[index].extraActivities ?? [];
    weeks[index] = updated as Week;
    await saveWeeks(weeks);

    // When an Extra Credit activity is removed, also delete the image / PDF /
    // MP3 it uploaded, so storage doesn't fill up with files nothing uses.
    // Skip any file still used elsewhere on the site, just in case.
    if ("extraActivities" in updates) {
      const filesOf = (activity: ExtraActivity) => [activity.href, activity.extraImage];
      const remaining = new Set((weeks[index].extraActivities ?? []).flatMap(filesOf));
      const allData = JSON.stringify(weeks);
      const removed = previousActivities
        .flatMap(filesOf)
        .filter((href): href is string => Boolean(href) && !remaining.has(href))
        .filter((href) => !allData.includes(href));
      await deleteUploadedFiles(removed);
    }

    return NextResponse.json({ ok: true, week: weeks[index] });
  } catch (error) {
    console.error("Saving week failed:", error);
    const message = error instanceof Error ? error.message : "Could not save changes.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
