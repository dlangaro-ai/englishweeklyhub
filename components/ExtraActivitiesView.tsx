"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExtraActivity, Week } from "@/lib/courseData";
import { listActivityToHtml, sanitizeRichText } from "@/lib/sanitizeHtml";
import { imageWidthStyle } from "@/lib/imageSize";
import RichTextEditor from "./RichTextEditor";
import TeacherEmails from "./TeacherEmails";
import ImageSizeControl from "./ImageSizeControl";
import ActivityImageSize from "./ActivityImageSize";
import ListActivityEditor from "./ListActivityEditor";
import Icon, { IconName } from "./Icon";
import { upload, uploadPresigned } from "@vercel/blob/client";
import { MAX_AUDIO_BYTES, MAX_AUDIO_MB, MAX_SERVER_AUDIO_BYTES } from "@/lib/audio";

const iconFor = (type?: string) => {
  if (type === "video") return "▶️";
  if (type === "pdf") return "📄";
  if (type === "link") return "🔗";
  if (type === "image") return "🖼️";
  if (type === "list") return "📋";
  if (type === "audio") return "🎧";
  return "⭐";
};

const iconNameFor = (type?: string): IconName => {
  if (type === "video") return "play";
  if (type === "pdf") return "pdf";
  if (type === "link") return "link";
  if (type === "image") return "picture";
  if (type === "list") return "list";
  if (type === "audio") return "headphones";
  return "star";
};

// What the open button says for each kind of activity.
const openLabelFor = (type?: string) => {
  if (type === "video") return "Watch the video";
  if (type === "pdf") return "Open the PDF";
  if (type === "link") return "Open the website";
  return "Open the activity";
};

const CAPS: Record<"link" | "image" | "pdf" | "list" | "audio", number> = { link: 3, image: 3, pdf: 2, list: 5, audio: 3 };

type AddType = "link" | "image" | "pdf" | "list" | "audio" | null;

export default function ExtraActivitiesView({ week, isEditor }: { week: Week; isEditor: boolean }) {
  const router = useRouter();

  const [addingType, setAddingType] = useState<AddType>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [imageWidth, setImageWidth] = useState<number | undefined>(undefined);
  const [audioImage, setAudioImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [savingSizeId, setSavingSizeId] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [savingListId, setSavingListId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const audioImagePreview = useMemo(() => (audioImage ? URL.createObjectURL(audioImage) : null), [audioImage]);
  useEffect(() => {
    return () => {
      if (audioImagePreview) URL.revokeObjectURL(audioImagePreview);
    };
  }, [audioImagePreview]);

  const counts = week.extraActivities.reduce<Record<string, number>>((acc, activity) => {
    if (activity.resourceType) acc[activity.resourceType] = (acc[activity.resourceType] ?? 0) + 1;
    return acc;
  }, {});

  function startAdding(type: AddType) {
    setAddingType(type);
    setTitle("");
    setDescription(type === "list" ? "<ul><li></li></ul>" : "");
    setUrl("");
    setFile(null);
    setImageWidth(undefined);
    setAudioImage(null);
  }

  function cancelAdding() {
    setAddingType(null);
  }

  async function saveActivities(nextActivities: ExtraActivity[]) {
    const response = await fetch(`/api/weeks/${week.number}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extraActivities: nextActivities })
    });

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error ?? "Could not save changes.");
    }
  }

  async function uploadSmallFile(fileToSend: File): Promise<string> {
    const formData = new FormData();
    formData.append("file", fileToSend);
    const uploadResponse = await fetch("/api/upload", { method: "POST", body: formData });
    if (!uploadResponse.ok) {
      const result = await uploadResponse.json().catch(() => ({}));
      throw new Error(result.error ?? "Upload failed.");
    }
    return (await uploadResponse.json()).url;
  }

  async function handleAdd() {
    if (!addingType || !title.trim()) {
      alert("Please add a title.");
      return;
    }

    if (addingType === "list" && !description.replace(/<[^>]+>/g, " ").trim()) {
      alert("Please add at least one list item.");
      return;
    }

    setSaving(true);

    try {
      let href = url.trim();
      let imageHref: string | undefined;

      if (addingType === "image" || addingType === "pdf") {
        if (!file) {
          alert("Please choose a file.");
          setSaving(false);
          return;
        }
        href = await uploadSmallFile(file);
      } else if (addingType === "audio") {
        if (!file) {
          alert("Please choose an MP3 file.");
          setSaving(false);
          return;
        }
        const isMp3 = file.type === "audio/mpeg" || file.type === "audio/mp3" || /\.mp3$/i.test(file.name);
        if (!isMp3) {
          alert("Please choose an MP3 file.");
          setSaving(false);
          return;
        }
        if (file.size > MAX_AUDIO_BYTES) {
          alert(`This file is too big. Please use an MP3 under ${MAX_AUDIO_MB} MB.`);
          setSaving(false);
          return;
        }
        if (file.size <= MAX_SERVER_AUDIO_BYTES) {
          // Small MP3s go through the site's own upload route, like images.
          href = await uploadSmallFile(file);
        } else {
          // Bigger MP3s are sent straight from the browser to storage.
          const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "-");
          setUploadPercent(0);
          const uploadOptions = {
            access: "public" as const,
            handleUploadUrl: "/api/upload/audio",
            contentType: "audio/mpeg",
            onUploadProgress: ({ percentage }: { percentage: number }) =>
              setUploadPercent(Math.round(percentage))
          };
          let blob;
          try {
            blob = await upload(`audio/${safeName}`, file, uploadOptions);
          } catch (error) {
            // "Failed to retrieve the client token": the server could not hand out
            // a client token (e.g. the Blob store is connected via OIDC, so there
            // is no read-write token). Nothing was uploaded yet, so try the
            // presigned-URL method, which works either way.
            if (!(error instanceof Error && /client token/i.test(error.message))) throw error;
            try {
              blob = await uploadPresigned(`audio/${safeName}`, file, uploadOptions);
            } catch (fallbackError) {
              console.error("Audio upload failed:", error, fallbackError);
              throw new Error(
                "Could not start the audio upload. Please log out and log in again, then retry. " +
                  "If it still fails, the site's Blob storage connection needs checking in Vercel."
              );
            }
          }
          href = blob.url;
        }
        if (audioImage) {
          setUploadPercent(null);
          imageHref = await uploadSmallFile(audioImage);
        }
      } else if (addingType === "link" && !href) {
        alert("Please add a link.");
        setSaving(false);
        return;
      }

      const newActivity: ExtraActivity = {
        id: `activity-${Date.now()}`,
        title: title.trim(),
        description: description.trim() || undefined,
        href: addingType === "list" ? undefined : href,
        resourceType: addingType,
        ...(imageHref ? { imageHref } : {}),
        ...((addingType === "image" || (addingType === "audio" && imageHref)) && imageWidth != null
          ? { imageWidth }
          : {})
      };

      await saveActivities([...week.extraActivities, newActivity]);
      setAddingType(null);
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setSaving(false);
      setUploadPercent(null);
    }
  }

  async function handleRemove(activityId: string) {
    if (!confirm("Remove this activity? Any file it uploaded will be deleted too.")) return;

    setRemovingId(activityId);

    try {
      await saveActivities(week.extraActivities.filter((activity) => activity.id !== activityId));
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not remove this.");
    } finally {
      setRemovingId(null);
    }
  }

  async function handleListEdit(activityId: string, html: string) {
    const plain = html.replace(/<[^>]+>/g, " ").trim();
    if (!plain) {
      alert("Please keep at least one item in the list.");
      return;
    }

    setSavingListId(activityId);

    try {
      await saveActivities(
        week.extraActivities.map((activity) =>
          activity.id === activityId ? { ...activity, description: html } : activity
        )
      );
      setEditingListId(null);
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not save the list.");
    } finally {
      setSavingListId(null);
    }
  }

  async function handleActivityWidth(activityId: string, width: number) {
    setSavingSizeId(activityId);

    try {
      await saveActivities(
        week.extraActivities.map((activity) =>
          activity.id === activityId ? { ...activity, imageWidth: width } : activity
        )
      );
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not save the size.");
    } finally {
      setSavingSizeId(null);
    }
  }

  return (
    <main className="shell narrow">
      <Link href={`/week/${week.number}`} className="backLink">← Week {week.number}</Link>

      <header className="skillHero">
        <div className="skillIcon large"><Icon name="gift" size={72} /></div>
        <div>
          <p className="eyebrow">WEEK {week.number} · EXTRA CREDIT</p>
          <h1>Extra Credit Activities</h1>
          <p className="heroText">
            Optional Extra Credit practice for this week! Choose one activity or try them all.
          </p>
        </div>
      </header>

      {isEditor && (
        <div className="addActivityBar">
          {(["link", "image", "pdf", "list", "audio"] as const).map((type) => {
            const count = counts[type] ?? 0;
            const atCap = count >= CAPS[type];
            return (
              <button
                key={type}
                type="button"
                className="addActivityButton"
                disabled={atCap}
                onClick={() => startAdding(type)}
              >
                {iconFor(type)} Add {type} ({count}/{CAPS[type]})
              </button>
            );
          })}
        </div>
      )}

      {addingType && (
        <div className="editForm addActivityForm">
          <input
            className="editTextarea"
            placeholder="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <RichTextEditor
            key={addingType}
            value={description}
            onChange={setDescription}
            maxWords={200}
          />
          {addingType === "link" && (
            <input
              className="editTextarea"
              placeholder="https://..."
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          )}
          {(addingType === "image" || addingType === "pdf") && (
            <input
              ref={fileInputRef}
              type="file"
              accept={addingType === "image" ? "image/*" : "application/pdf"}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          )}
          {addingType === "audio" && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/mpeg,.mp3"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="audioHint">
                MP3 only, up to {MAX_AUDIO_MB} MB. Tip: export speech as mono, 64 kbps (about 0.5 MB per minute).
              </p>
              {filePreview && (
                <div className="audioPreview">
                  <p className="audioPreviewLabel">▶ Listen before adding:</p>
                  <audio className="activityAudio" controls src={filePreview}>
                    Your browser can&apos;t play this audio.
                  </audio>
                </div>
              )}
              <label className="audioImageLabel">
                <span>🖼️ Picture (optional) — shown above the player</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => setAudioImage(event.target.files?.[0] ?? null)}
                />
              </label>
              {audioImagePreview && (
                <ImageSizeControl src={audioImagePreview} width={imageWidth} onChange={setImageWidth} />
              )}
            </>
          )}
          {addingType === "image" && filePreview && (
            <ImageSizeControl src={filePreview} width={imageWidth} onChange={setImageWidth} />
          )}
          <div className="editActions">
            <button className="primaryButton" type="button" onClick={handleAdd} disabled={saving}>
              {saving ? (uploadPercent !== null ? `Uploading… ${uploadPercent}%` : "Saving…") : "Add"}
            </button>
            <button className="cancelButton" type="button" onClick={cancelAdding} disabled={saving}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <section className="activityList extraActivityList">
        {week.extraActivities.length === 0 ? (
          <div className="emptyState compact">
            <div className="emptyIcon"><Icon name="sparkle" size={64} /></div>
            <h2>Nothing here yet</h2>
            <p>Check back soon — new activities will appear here.</p>
          </div>
        ) : (
          week.extraActivities.map((activity, index) => {
            return (
              <details className="activityCard activityFold" key={activity.id}>
                <summary className="activityFoldSummary">
                  <span className="activityIndex"><Icon name={iconNameFor(activity.resourceType)} size={30} /></span>
                  <span className="activityType activityTypeButton">ACTIVITY {index + 1}</span>
                  <span className="activityFoldTitle">{activity.title}</span>
                  <span className="aboutFoldChevron" aria-hidden="true">▾</span>
                </summary>
                <div className="activityFoldBody">
                <div className="activityBody">
                  {activity.resourceType === "list" ? (
                    editingListId === activity.id ? (
                      <ListActivityEditor
                        initialText={activity.description ?? ""}
                        saving={savingListId === activity.id}
                        onSave={(text) => handleListEdit(activity.id, text)}
                        onCancel={() => setEditingListId(null)}
                      />
                    ) : (
                      <>
                        {activity.description && (
                          <div
                            className="richTextDisplay"
                            dangerouslySetInnerHTML={{
                              __html: sanitizeRichText(listActivityToHtml(activity.description))
                            }}
                          />
                        )}
                        {isEditor && (
                          <button
                            type="button"
                            className="editButton"
                            onClick={() => setEditingListId(activity.id)}
                          >
                            ✏️ Edit list
                          </button>
                        )}
                      </>
                    )
                  ) : (
                    activity.description && (
                      <div
                        className="richTextDisplay"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichText(activity.description) }}
                      />
                    )
                  )}
                  {activity.resourceType === "image" && activity.href && (
                    <>
                      <a href={activity.href} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activity.href}
                          alt={activity.title}
                          className="activityThumbnail"
                          style={imageWidthStyle(activity.imageWidth)}
                        />
                      </a>
                      {isEditor && (
                        <ActivityImageSize
                          src={activity.href}
                          width={activity.imageWidth}
                          saving={savingSizeId === activity.id}
                          onSave={(width) => handleActivityWidth(activity.id, width)}
                        />
                      )}
                    </>
                  )}
                  {activity.resourceType === "audio" && activity.imageHref && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activity.imageHref}
                        alt={activity.title}
                        className="activityThumbnail"
                        style={imageWidthStyle(activity.imageWidth)}
                      />
                      {isEditor && (
                        <ActivityImageSize
                          src={activity.imageHref}
                          width={activity.imageWidth}
                          saving={savingSizeId === activity.id}
                          onSave={(width) => handleActivityWidth(activity.id, width)}
                        />
                      )}
                    </>
                  )}
                  {activity.resourceType === "audio" && activity.href && (
                    <audio
                      className="activityAudio"
                      controls
                      preload="none"
                      controlsList="nodownload"
                      src={activity.href}
                    >
                      Your browser can&apos;t play this audio.
                    </audio>
                  )}
                  {activity.resourceType !== "image" && activity.resourceType !== "audio" && activity.href && (
                    <a href={activity.href} target="_blank" rel="noreferrer" className="activityOpenButton">
                      <span className="activityOpenIcon" aria-hidden="true">
                        <Icon name={iconNameFor(activity.resourceType)} size={26} />
                      </span>
                      <span>{openLabelFor(activity.resourceType)}</span>
                      <span className="activityOpenArrow" aria-hidden="true">↗</span>
                      <span className="srOnly"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
                {isEditor && (
                  <div className="activityActions">
                    <button
                      className="removeButton"
                      type="button"
                      onClick={() => handleRemove(activity.id)}
                      disabled={removingId === activity.id}
                    >
                      {removingId === activity.id ? "Removing…" : "🗑 Remove"}
                    </button>
                  </div>
                )}
                </div>
              </details>
            );
          })
        )}
      </section>

      <TeacherEmails />
    </main>
  );
}
