"use client";

import { useEffect, useMemo, useState } from "react";
import { ActivityLink, ExtraActivity } from "@/lib/courseData";
import ImageSizeControl from "./ImageSizeControl";

const MAX_LINKS = 5;

// Edit-mode panel on a listening (audio) card: add, change or remove a
// picture, and up to MAX_LINKS extra links shown under the player.
export default function AudioExtrasEditor({
  activity,
  saving,
  onSave,
  onCancel
}: {
  activity: ExtraActivity;
  saving: boolean;
  onSave: (changes: Pick<ExtraActivity, "extraImage" | "extraImageWidth" | "extraLinks">) => Promise<void>;
  onCancel: () => void;
}) {
  const [image, setImage] = useState<string | undefined>(activity.extraImage);
  const [imageWidth, setImageWidth] = useState<number | undefined>(activity.extraImageWidth);
  const [file, setFile] = useState<File | null>(null);
  const [links, setLinks] = useState<ActivityLink[]>(
    activity.extraLinks?.length ? activity.extraLinks : [{ label: "", href: "" }]
  );
  const [uploading, setUploading] = useState(false);

  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const shownImage = filePreview ?? image;

  function updateLink(index: number, field: keyof ActivityLink, value: string) {
    setLinks((current) => current.map((link, i) => (i === index ? { ...link, [field]: value } : link)));
  }

  async function handleSave() {
    const cleanLinks = links
      .map((link) => ({ label: link.label.trim(), href: link.href.trim() }))
      .filter((link) => link.href);

    if (links.some((link) => link.label.trim() && !link.href.trim())) {
      alert("Each link needs a web address (https://...). Remove the empty ones or fill them in.");
      return;
    }

    let imageUrl = image;
    if (file) {
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const response = await fetch("/api/upload", { method: "POST", body: formData });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error ?? "Could not upload the picture.");
        }
        imageUrl = (await response.json()).url;
      } catch (error) {
        alert(error instanceof Error ? error.message : "Could not upload the picture.");
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    await onSave({
      extraImage: imageUrl,
      extraImageWidth: imageUrl ? imageWidth : undefined,
      extraLinks: cleanLinks
    });
  }

  const busy = saving || uploading;

  return (
    <div className="editForm audioExtrasEditor">
      <h3 className="audioExtrasHeading">Picture</h3>
      {shownImage ? (
        <>
          <ImageSizeControl src={shownImage} width={imageWidth} onChange={setImageWidth} />
          <button
            type="button"
            className="removeButton"
            onClick={() => {
              setFile(null);
              setImage(undefined);
            }}
            disabled={busy}
          >
            🗑 Remove picture
          </button>
        </>
      ) : null}
      <label className="audioExtrasFile">
        <span>{shownImage ? "Replace with another picture:" : "Add a picture:"}</span>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          disabled={busy}
        />
      </label>

      <h3 className="audioExtrasHeading">Links</h3>
      {links.map((link, index) => (
        <div className="audioExtrasLinkRow" key={index}>
          <input
            className="editTextarea"
            placeholder="Button text (e.g. Watch the video)"
            value={link.label}
            onChange={(event) => updateLink(index, "label", event.target.value)}
            disabled={busy}
          />
          <input
            className="editTextarea"
            placeholder="https://..."
            value={link.href}
            onChange={(event) => updateLink(index, "href", event.target.value)}
            disabled={busy}
          />
          <button
            type="button"
            className="cancelButton"
            aria-label={`Remove link ${index + 1}`}
            onClick={() => setLinks((current) => current.filter((_, i) => i !== index))}
            disabled={busy}
          >
            ✕
          </button>
        </div>
      ))}
      {links.length < MAX_LINKS && (
        <button
          type="button"
          className="editButton"
          onClick={() => setLinks((current) => [...current, { label: "", href: "" }])}
          disabled={busy}
        >
          + Add another link ({links.length}/{MAX_LINKS})
        </button>
      )}

      <div className="editActions">
        <button className="primaryButton" type="button" onClick={handleSave} disabled={busy}>
          {uploading ? "Uploading picture…" : saving ? "Saving…" : "Save"}
        </button>
        <button className="cancelButton" type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  );
}
