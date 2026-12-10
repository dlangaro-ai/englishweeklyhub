import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import { uploadAudio, uploadImage } from "@/lib/blob";
import { MAX_SERVER_AUDIO_BYTES, MAX_SERVER_AUDIO_MB } from "@/lib/audio";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  if (!isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";
  const isMp3 = file.type === "audio/mpeg" || file.type === "audio/mp3" || /\.mp3$/i.test(file.name);

  if (!isImage && !isPdf && !isMp3) {
    return NextResponse.json({ error: "Only image, PDF or MP3 files are allowed" }, { status: 400 });
  }

  if (isMp3 && file.size > MAX_SERVER_AUDIO_BYTES) {
    return NextResponse.json(
      { error: `MP3s sent this way must be under ${MAX_SERVER_AUDIO_MB} MB.` },
      { status: 400 }
    );
  }

  try {
    const url = isMp3 ? await uploadAudio(file) : await uploadImage(file);
    return NextResponse.json({ url });
  } catch (error) {
    console.error("File upload failed:", error);
    const message = error instanceof Error ? error.message : "Could not upload file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
