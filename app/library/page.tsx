import Link from "next/link";
import { cookies } from "next/headers";
import { getAllWeeks } from "@/lib/getWeeks";
import { isTumbleLibrary, loadLibrary } from "@/lib/library";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import ResourceFold from "@/components/ResourceFold";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

// The Library page: only Tumble Library, our online reading library.
// Everything else in the shared collection is on the Resources page.
export default async function LibraryPage() {
  const [weeks, library] = await Promise.all([getAllWeeks(), loadLibrary()]);
  const cookieStore = await cookies();
  const isEditor = isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value);

  const items = library.filter(isTumbleLibrary);

  // Which weeks it is used in (students only see published weeks).
  const usedIn = new Map<string, number[]>();
  for (const week of weeks) {
    if (!week.published && !isEditor) continue;
    for (const id of week.resourceIds ?? []) {
      usedIn.set(id, [...(usedIn.get(id) ?? []), week.number]);
    }
  }

  const weekOptions = weeks.map((week) => ({
    number: week.number,
    title: week.title,
    ids: week.resourceIds ?? []
  }));

  return (
    <main className="shell narrow">
      <Link href="/" className="backLink">← Home</Link>

      <header className="weekHero simpleWeekHero heroPurple">
        <div>
          <p className="eyebrow">LIBRARY</p>
          <h1>Library</h1>
          <p className="unitLabel">Read and listen to books online with Tumble Library</p>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="emptyState compact">
          <div className="emptyIcon"><Icon name="libraryBook" size={64} /></div>
          <h2>Tumble Library is not here yet</h2>
          <p>
            {isEditor ? (
              <>Add it on the <Link href="/resources">Resources</Link> page with &quot;Tumble&quot; in its name and it will show up here.</>
            ) : (
              "The library will show up here soon."
            )}
          </p>
        </div>
      ) : (
        <section className="activityList resourceFoldList">
          {items.map((link) => (
            <ResourceFold
              key={link.id}
              link={link}
              weekNumbers={(usedIn.get(link.id) ?? []).sort((a, b) => a - b)}
              isEditor={isEditor}
              weekOptions={weekOptions}
              defaultOpen
            />
          ))}
        </section>
      )}
      <Link href="/" className="homepageButton">
        🏠 Homepage
      </Link>
    </main>
  );
}
