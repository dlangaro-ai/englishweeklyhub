import Link from "next/link";
import { LibraryLink } from "@/lib/courseData";
import { normalizeUrl } from "@/lib/normalizeUrl";
import Icon from "./Icon";

// The week page's "Library" section: the same Tumble Library button and book
// links as the Library page, so students can start reading from any week.
export default function WeekLibraryCard({ tumble, books }: { tumble?: LibraryLink; books: LibraryLink[] }) {
  return (
    <article id="library-books" className="infoCard infoCardLibraryBooks">
      <span className="infoIcon"><Icon name="libraryBook" size={48} /></span>
      <div className="infoCardBody">
        <div className="infoCardHead">
          <p className="infoLabel">LIBRARY</p>
        </div>
        <h2>Library</h2>
        <p className="infoText">Read and listen to English books online.</p>

        {tumble && (
          <a
            href={normalizeUrl(tumble.href)}
            target="_blank"
            rel="noreferrer"
            className="libraryChoiceButton weekLibraryTumble"
          >
            📖 Open Tumble Library ↗
          </a>
        )}

        {books.length > 0 && (
          <ul className="weekLibraryBooks">
            {books.map((book) => (
              <li key={book.id}>
                <a href={normalizeUrl(book.href)} target="_blank" rel="noreferrer">
                  <span aria-hidden="true">📖</span> {book.title} ↗
                </a>
              </li>
            ))}
          </ul>
        )}

        <Link href="/library" className="textLink weekLibraryMore">
          Go to the Library page →
        </Link>
      </div>
    </article>
  );
}
