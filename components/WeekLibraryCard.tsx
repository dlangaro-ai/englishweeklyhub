"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LibraryLink } from "@/lib/courseData";
import { normalizeUrl } from "@/lib/normalizeUrl";
import Icon from "./Icon";

// The week page's "Library" section: the Tumble Library button, then the books
// a teacher picked for this week from the Library page. Books are kept in the
// week's resourceIds (like resources), so taking one off a week never deletes
// it from the Library.
export default function WeekLibraryCard({
  weekNumber,
  resourceIds,
  tumble,
  weekBooks,
  allBooks,
  isEditor
}: {
  weekNumber: number;
  resourceIds: string[];
  tumble?: LibraryLink;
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

        {weekBooks.length > 0 && (
          <>
            <p className="weekLibraryBooksLabel">Books for this week</p>
            <ul className="weekLibraryBooks">
              {weekBooks.map((book) => (
                <li key={book.id}>
                  <a href={normalizeUrl(book.href)} target="_blank" rel="noreferrer">
                    {book.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={book.image} alt="" className="weekLibraryCover" />
                    ) : (
                      <span aria-hidden="true">📖</span>
                    )}{" "}
                    {book.title} ↗
                  </a>
                  {isEditor && (
                    <button
                      type="button"
                      className="weekLibraryRemove"
                      title="Take off this week (stays in the Library)"
                      aria-label={`Take ${book.title} off this week`}
                      onClick={() => setWeekIds(resourceIds.filter((id) => id !== book.id), book.id)}
                      disabled={busyId === book.id}
                    >
                      ✕
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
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
