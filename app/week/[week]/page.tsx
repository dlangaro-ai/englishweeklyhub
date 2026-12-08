import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import WeekView from "@/components/WeekView";
import { getWeekByNumber } from "@/lib/getWeeks";
import { loadLibrary } from "@/lib/library";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WeekPage({
  params
}: {
  params: Promise<{ week: string }>
}) {
  const { week: weekParam } = await params;
  const weekNumber = Number(weekParam);
  const week = await getWeekByNumber(weekNumber);

  const cookieStore = await cookies();
  const isEditor = isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value);

  // Unpublished weeks are still reachable (e.g. from a search result) — the
  // "Soon" badge on the dashboard is the signal, not a hard lock.
  if (!week) notFound();

  // The whole collection: the Library section needs Tumble Library and the
  // books for everyone; the teacher's resource picker needs the rest.
  const libraryItems = await loadLibrary();

  return <WeekView week={week} isEditor={isEditor} libraryItems={libraryItems} />;
}
