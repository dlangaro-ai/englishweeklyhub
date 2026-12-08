import Link from "next/link";
import { cookies } from "next/headers";
import { getAllWeeks } from "@/lib/getWeeks";
import { isTumbleLibrary, loadLibrary } from "@/lib/library";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import ResourceFold from "@/components/ResourceFold";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

// The school library's page of online databases (Tumble Library is one of them).
const SCHOOL_LIBRARY_URL = "https://library.tedankara.k12.tr/index.php/tr/ekutup/abone-veri-tabanlar.html";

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

      <div className="emptyState compact">
        <div className="emptyIcon"><Icon name="libraryBook" size={64} /></div>
        <h2>Our school library</h2>
        <p>Find Tumble Library and our other online books on the school library website.</p>
        <a href={SCHOOL_LIBRARY_URL} target="_blank" rel="noreferrer" className="textLink">
          Open the library website ↗
        </a>
      </div>

      {items.length === 0 ? (
        isEditor && (
          <p className="infoText">
            To show Tumble Library here too, add it on the <Link href="/resources">Resources</Link> page
            with &quot;Tumble&quot; in its name.
          </p>
        )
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
