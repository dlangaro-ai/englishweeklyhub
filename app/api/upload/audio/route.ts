import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import { AUDIO_CONTENT_TYPES, MAX_AUDIO_BYTES } from "@/lib/audio";

// MP3s are usually bigger than the ~4.5 MB a Vercel function will accept in
// a request body, so audio skips /api/upload: the browser asks this route for
// a short-lived upload token and then sends the file straight to Blob storage.
export async function POST(request: NextRequest) {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const cookieStore = await cookies();
        if (!isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value)) {
          throw new Error("Not authorized");
        }
        if (!pathname.startsWith("audio/")) {
          throw new Error("Invalid upload path.");
        }
        return {
          allowedContentTypes: AUDIO_CONTENT_TYPES,
          maximumSizeInBytes: MAX_AUDIO_BYTES,
          addRandomSuffix: true
        };
      }
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not upload audio.";
    const status = message === "Not authorized" ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
