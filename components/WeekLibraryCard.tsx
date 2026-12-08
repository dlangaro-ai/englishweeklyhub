"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LibraryLink } from "@/lib/courseData";
import { normalizeUrl } from "@/lib/normalizeUrl";
import Icon from "./Icon";

const TINTS = ["resBlue", "resSun", "resPink", "resPurple"];

// The week page's "Library" section: only the books a teacher picked for this
// week from the Library page. Books are kept in the
// week's resourceIds (like resources), so taking one off a week never deletes
// it from the Library.
export default function WeekLibraryCard({
  weekNumber,
  resourceIds,
  weekBooks,
  allBooks,
  isEditor
}: {
  weekNumber: number;
  resourceIds: string[];
  weekBooks: LibraryLink[];
  // Every book on the Library page — only sent to the page for the teacher.
  allBooks: LibraryLink[];
  isEditor: boolean;
}) {
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function setWeekIds(ids: string[], id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/weeks/${weekNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resourceIds: ids })
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error ?? "Could not save.");
      }
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  const available = allBooks.filter((book) => !resourceIds.includes(book.id));

  return (
    <article id="library-books" className="infoCard infoCardLibraryBooks">
      <span className="infoIcon"><Icon name="libraryBook" size={48} /></span>
      <div className="infoCardBody">
        <div className="infoCardHead">
          <p className="infoLabel">LIBRARY</p>
        </div>
        <h2>Library</h2>
        <p className="infoText">Click a book to read or listen to it.</p>

        {weekBooks.length > 0 ? (
          <ul className="libraryBookGrid weekLibraryBookGrid">
            {weekBooks.map((book, index) => (
              <li key={book.id} className={`libraryBook ${TINTS[index % TINTS.length]}`}>
                <a href={normalizeUrl(book.href)} target="_blank" rel="noreferrer" className="libraryBookLink">
                  {book.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={book.image} alt="" className="libraryBookCover" />
                  ) : (
                    <span className="libraryBookIcon" aria-hidden="true">📖</span>
                  )}
                  <span className="libraryBookName">{book.title}</span>
                  <span className="libraryBookOpen">Open ↗</span>
                </a>
                {isEditor && (
                  <div className="libraryBookTools">
                    <button
                      type="button"
                      title="Take off this week (stays in the Library)"
                      onClick={() => setWeekIds(resourceIds.filter((id) => id !== book.id), book.id)}
                      disabled={busyId === book.id}
                    >
                      ✕ Remove
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="infoText">No books for this week yet.</p>
        )}

        {isEditor && (
          <div className="libraryPicker">
            {!pickerOpen ? (
              <div className="addActivityBar">
                <button type="button" className="addActivityButton" onClick={() => setPickerOpen(true)}>
                  📚 Add a book from the library
                </button>
              </div>
            ) : (
              <div className="editForm addActivityForm">
                <p className="infoText">Pick a book to show on this week.</p>
                {available.length > 0 ? (
                  <ul className="libraryPickList">
                    {available.map((book) => (
                      <li key={book.id}>
                        <span>📖 {book.title}</span>
                        <button
                          type="button"
                          className="addActivityButton"
                          onClick={() => setWeekIds([...resourceIds, book.id], book.id)}
                          disabled={busyId === book.id}
                        >
                          {busyId === book.id ? "…" : "＋ Add"}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="infoText">
                    {allBooks.length === 0
                      ? "There are no books in the library yet."
                      : "Every book in the library is already on this week."}
                  </p>
                )}
                <p className="infoText">
                  <Link href="/library">Add new books on the Library page →</Link>
                </p>
                <div className="editActions">
                  <button className="cancelButton" type="button" onClick={() => setPickerOpen(false)}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
