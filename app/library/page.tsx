import Link from "next/link";
import { cookies } from "next/headers";
import { getAllWeeks } from "@/lib/getWeeks";
import { isLibraryBook, isTumbleLibrary, loadLibrary } from "@/lib/library";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import { normalizeUrl } from "@/lib/normalizeUrl";
import ResourceFold from "@/components/ResourceFold";
import LibraryBooks from "@/components/LibraryBooks";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

// The school library's page of online databases (Tumble Library is one of them).
const SCHOOL_LIBRARY_URL = "https://library.tedankara.k12.tr/index.php/tr/ekutup/abone-veri-tabanlar.html";

// The Library page: two big choices (Tumble Library and the school library
// website), then the books teachers have added, each a title and a link.
// Every other item is on the Resources page.
export default async function LibraryPage() {
  const [weeks, library] = await Promise.all([getAllWeeks(), loadLibrary()]);
  const cookieStore = await cookies();
  const isEditor = isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value);

  const items = library.filter(isTumbleLibrary);
  const tumble = items[0];
  // Books a teacher added here, oldest first so the list reads in the order added.
  const books = library.filter(isLibraryBook);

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
          <p className="unitLabel">Read and listen to English books online</p>
        </div>
      </header>

      <section className="libraryChoices">
        {tumble && (
          <a
            href={normalizeUrl(tumble.href)}
            target="_blank"
            rel="noreferrer"
            className="libraryChoice libraryChoiceMain"
          >
            {tumble.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tumble.image} alt="" className="libraryChoicePicture" />
            ) : (
              <span className="libraryChoiceIcon"><Icon name="libraryBook" size={56} /></span>
            )}
            <span className="libraryChoiceTitle">Tumble Library</span>
            <span className="libraryChoiceText">Read and listen to English e-books.</span>
            <span className="libraryChoiceButton">📖 Open Tumble Library ↗</span>
          </a>
        )}

        <a href={SCHOOL_LIBRARY_URL} target="_blank" rel="noreferrer" className="libraryChoice">
          <span className="libraryChoiceIcon"><Icon name="books" size={56} /></span>
          <span className="libraryChoiceTitle">School library website</span>
          <span className="libraryChoiceText">All our school&apos;s online books and databases.</span>
          <span className="libraryChoiceButton">🏫 Open library website ↗</span>
        </a>
      </section>

      <LibraryBooks books={books} isEditor={isEditor} />

      {isEditor && (
        <section className="libraryTeacherTools">
          <h2>Tumble Library settings</h2>
          {items.length === 0 ? (
            <p className="infoText">
              Tumble Library is not in the collection yet. Add it on the{" "}
              <Link href="/resources">Resources</Link> page with &quot;Tumble&quot; in its name and its
              button will appear above.
            </p>
          ) : (
            <div className="activityList resourceFoldList">
              {items.map((link) => (
                <ResourceFold
                  key={link.id}
                  link={link}
                  weekNumbers={(usedIn.get(link.id) ?? []).sort((a, b) => a - b)}
                  isEditor
                  weekOptions={weekOptions}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <Link href="/" className="homepageButton">
        🏠 Homepage
      </Link>
    </main>
  );
}
