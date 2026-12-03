import Link from "next/link";
import { cookies } from "next/headers";
import { getAllWeeks } from "@/lib/getWeeks";
import { loadLibrary, weekResourceIds } from "@/lib/library";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import { LibraryAddBar } from "@/components/ResourceAdmin";
import ResourceFold from "@/components/ResourceFold";
import { LibraryLink, Week } from "@/lib/courseData";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

// Pull the timestamp out of a "library-<timestamp>" id so newest additions
// can be shown first, without needing a separate createdAt field.
function idTimestamp(id: string): number {
  const match = /library-(\d+)/.exec(id);
  return match ? Number(match[1]) : 0;
}

// A week's unit name, or "Week N" while the unit is still a placeholder.
function unitName(week: Week): string {
  const unit = week.unit?.trim() ?? "";
  if (!unit || /coming soon/i.test(unit)) return `Week ${week.number}`;
  return unit;
}

function unitAnchor(unit: string): string {
  return `unit-${unit.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

const OTHER_GROUP = "More resources";

type Group = { unit: string; firstWeek: number; items: LibraryLink[] };

export default async function ResourcesPage() {
  const [weeks, library] = await Promise.all([getAllWeeks(), loadLibrary()]);
  const cookieStore = await cookies();
  const isEditor = isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value);

  const items: LibraryLink[] = library.slice().sort((a, b) => idTimestamp(b.id) - idTimestamp(a.id));

  // Which weeks each item is used in (students only see published weeks).
  const visibleWeeks = weeks
    .filter((week) => week.published || isEditor)
    .sort((a, b) => a.number - b.number);
  const usedIn = new Map<string, Week[]>();
  for (const week of visibleWeeks) {
    for (const id of weekResourceIds(week)) {
      usedIn.set(id, [...(usedIn.get(id) ?? []), week]);
    }
  }

  // Units each item belongs to, in week order, without repeats.
  const unitsFor = (id: string) =>
    Array.from(new Set((usedIn.get(id) ?? []).map(unitName)));

  // One section per unit, in the order the units come up in the course.
  // An item used in several units sits under the first one, with every
  // unit shown on its bar. Items no week uses yet go in a last section.
  const groups = new Map<string, Group>();
  for (const item of items) {
    const firstWeek = usedIn.get(item.id)?.[0];
    const unit = firstWeek ? unitName(firstWeek) : OTHER_GROUP;
    const group = groups.get(unit) ?? { unit, firstWeek: firstWeek?.number ?? Infinity, items: [] };
    group.items.push(item);
    groups.set(unit, group);
  }
  const orderedGroups = Array.from(groups.values()).sort((a, b) => a.firstWeek - b.firstWeek);

  const weekOptions = weeks.map((week) => ({
    number: week.number,
    title: week.title,
    ids: week.resourceIds ?? []
  }));

  return (
    <main className="shell narrow">
      <Link href="/" className="backLink">← Home</Link>

      <header className="weekHero simpleWeekHero heroBlue">
        <div>
          <p className="eyebrow">RESOURCES & LIBRARY</p>
          <h1>Resources & Library</h1>
          <p className="unitLabel">Our library of websites, pictures and PDFs, sorted by unit</p>
        </div>
      </header>

      {isEditor && <LibraryAddBar />}

      {items.length === 0 ? (
        <div className="emptyState compact">
          <div className="emptyIcon"><Icon name="book" size={64} /></div>
          <h2>No resources added yet</h2>
          <p>{isEditor ? "Add your first resource above." : "Resources will show up here."}</p>
        </div>
      ) : (
        <>
          {orderedGroups.length > 1 && (
            <nav className="resourceUnitNav" aria-label="Jump to a unit">
              <span className="resourceUnitNavLabel">Jump to:</span>
              {orderedGroups.map((group) => (
                <a key={group.unit} href={`#${unitAnchor(group.unit)}`} className="resourceUnitNavLink">
                  {group.unit} <span className="resourceUnitCount">{group.items.length}</span>
                </a>
              ))}
            </nav>
          )}

          {orderedGroups.map((group) => (
            <section key={group.unit} id={unitAnchor(group.unit)} className="resourceUnitSection">
              <h2 className="resourceUnitHeading">
                {group.unit}
                {group.unit !== OTHER_GROUP && !/^Week \d+$/.test(group.unit) && (
                  <span className="resourceUnitWeeks">{weeksLabel(visibleWeeks, group.unit)}</span>
                )}
              </h2>
              <div className="activityList resourceFoldList">
                {group.items.map((link) => (
                  <ResourceFold
                    key={link.id}
                    link={link}
                    weekNumbers={(usedIn.get(link.id) ?? []).map((week) => week.number)}
                    units={unitsFor(link.id)}
                    isEditor={isEditor}
                    weekOptions={weekOptions}
                  />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      <Link href="/" className="homepageButton">
        🏠 Homepage
      </Link>
    </main>
  );
}

// "Week 3" or "Weeks 3–5" for the weeks that make up a unit.
function weeksLabel(weeks: Week[], unit: string): string {
  const numbers = weeks.filter((week) => unitName(week) === unit).map((week) => week.number);
  if (numbers.length === 0) return "";
  if (numbers.length === 1) return `Week ${numbers[0]}`;
  const first = numbers[0];
  const last = numbers[numbers.length - 1];
  const continuous = last - first === numbers.length - 1;
  return continuous ? `Weeks ${first}–${last}` : `Weeks ${numbers.join(", ")}`;
}
