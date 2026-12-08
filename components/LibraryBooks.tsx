"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LibraryLink } from "@/lib/courseData";
import { normalizeUrl } from "@/lib/normalizeUrl";

const TINTS = ["resBlue", "resSun", "resPink", "resPurple"];

// The books on the Library page: a title and a link each. Teachers can add,
// edit and delete them right here; students just click a book to open it.
export default function LibraryBooks({ books, isEditor }: { books: LibraryLink[]; isEditor: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [href, setHref] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editHref, setEditHref] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(url: string, method: string, body?: object) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save.");
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addBook(event: FormEvent) {
    event.preventDefault();
    const ok = await send("/api/library", "POST", { title, href, resourceType: "link", section: "library" });
    if (ok) {
      setTitle("");
      setHref("");
    }
  }

  async function saveEdit(event: FormEvent, id: string) {
    event.preventDefault();
    const ok = await send(`/api/library/${id}`, "PATCH", { title: editTitle, href: editHref });
    if (ok) setEditingId(null);
  }

  async function deleteBook(book: LibraryLink) {
    if (!window.confirm(`Delete "${book.title}" from the library?`)) return;
    await send(`/api/library/${book.id}`, "DELETE");
  }

  if (books.length === 0 && !isEditor) return null;

  return (
    <section className="libraryBooks">
      <h2 className="libraryBooksTitle">📚 Books to read</h2>

      {books.length === 0 ? (
        <p className="infoText">No books yet. Add the first one below.</p>
      ) : (
        <ul className="libraryBookGrid">
          {books.map((book, index) =>
            editingId === book.id ? (
              <li key={book.id} className="libraryBook libraryBookEditing">
                <form onSubmit={(event) => saveEdit(event, book.id)} className="libraryBookForm">
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Book title" required />
                  <input value={editHref} onChange={(e) => setEditHref(e.target.value)} placeholder="Link" required />
                  <div className="libraryBookTools">
                    <button type="submit" disabled={busy}>Save</button>
                    <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </form>
              </li>
            ) : (
              <li key={book.id} className={`libraryBook ${TINTS[index % TINTS.length]}`}>
                <a href={normalizeUrl(book.href)} target="_blank" rel="noreferrer" className="libraryBookLink">
                  <span className="libraryBookIcon" aria-hidden="true">📖</span>
                  <span className="libraryBookName">{book.title}</span>
                  <span className="libraryBookOpen">Open ↗</span>
                </a>
                {isEditor && (
                  <div className="libraryBookTools">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(book.id);
                        setEditTitle(book.title);
                        setEditHref(book.href);
                      }}
                    >
                      ✏️ Edit
                    </button>
                    <button type="button" onClick={() => deleteBook(book)} disabled={busy}>
                      🗑️ Delete
                    </button>
                  </div>
                )}
              </li>
            )
          )}
        </ul>
      )}

      {isEditor && (
        <form onSubmit={addBook} className="libraryBookForm libraryBookAdd">
          <p className="libraryBookAddTitle">Add a book</p>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Book title" required />
          <input value={href} onChange={(e) => setHref(e.target.value)} placeholder="Link (https://…)" required />
          <button type="submit" disabled={busy}>{busy ? "Saving…" : "➕ Add book"}</button>
        </form>
      )}

      {error && <p className="formError" role="alert">{error}</p>}
    </section>
  );
}
