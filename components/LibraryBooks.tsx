"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LibraryLink } from "@/lib/courseData";
import { normalizeUrl } from "@/lib/normalizeUrl";

const TINTS = ["resBlue", "resSun", "resPink", "resPurple"];

async function uploadCover(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/upload", { method: "POST", body: formData });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error ?? "Could not upload the picture.");
  }
  return (await response.json()).url;
}

// A local preview of a picked file, freed when it changes.
function usePreview(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}

// "Add cover picture" button with a preview, used by the add and edit forms.
function CoverPicker({
  file,
  current,
  onPick,
  onRemove
}: {
  file: File | null;
  current?: string;
  onPick: (file: File | null) => void;
  onRemove?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const preview = usePreview(file);
  const shown = preview ?? current;
  return (
    <div className="libraryCoverPicker">
      {shown && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="Cover preview" className="libraryCoverPreview" />
      )}
      <div className="libraryBookTools">
        <button type="button" onClick={() => input.current?.click()}>
          🖼️ {shown ? "Change cover picture" : "Add cover picture"}
        </button>
        {shown && (
          <button type="button" onClick={() => (file ? onPick(null) : onRemove?.())}>
            Remove picture
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          onPick(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />
    </div>
  );
}

// The books on the Library page: a title and a link each. Teachers can add,
// edit and delete them right here; students just click a book to open it.
export default function LibraryBooks({ books, isEditor }: { books: LibraryLink[]; isEditor: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [href, setHref] = useState("");
  const [cover, setCover] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editHref, setEditHref] = useState("");
  const [editCover, setEditCover] = useState<File | null>(null);
  const [editRemoveCover, setEditRemoveCover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(url: string, method: string, body?: object, coverFile?: File | null) {
    setBusy(true);
    setError("");
    try {
      if (coverFile) body = { ...body, image: await uploadCover(coverFile) };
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
    const ok = await send("/api/library", "POST", { title, href, resourceType: "link", section: "library" }, cover);
    if (ok) {
      setTitle("");
      setHref("");
      setCover(null);
    }
  }

  async function saveEdit(event: FormEvent, id: string) {
    event.preventDefault();
    const ok = await send(
      `/api/library/${id}`,
      "PATCH",
      { title: editTitle, href: editHref, ...(editRemoveCover && !editCover ? { image: null } : {}) },
      editCover
    );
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
                  <CoverPicker
                    file={editCover}
                    current={editRemoveCover ? undefined : book.image}
                    onPick={(file) => {
                      setEditCover(file);
                      if (file) setEditRemoveCover(false);
                    }}
                    onRemove={() => setEditRemoveCover(true)}
                  />
                  <div className="libraryBookTools">
                    <button type="submit" disabled={busy}>Save</button>
                    <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </form>
              </li>
            ) : (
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
                      onClick={() => {
                        setEditingId(book.id);
                        setEditTitle(book.title);
                        setEditHref(book.href);
                        setEditCover(null);
                        setEditRemoveCover(false);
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
          <CoverPicker file={cover} onPick={setCover} />
          <button type="submit" disabled={busy}>{busy ? "Saving…" : "➕ Add book"}</button>
        </form>
      )}

      {error && <p className="formError" role="alert">{error}</p>}
    </section>
  );
}
