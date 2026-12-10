import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { issueSignedToken } from "@vercel/blob";
import {
  handleUpload,
  handleUploadPresigned,
  type HandleUploadBody,
  type HandleUploadPresignedBody
} from "@vercel/blob/client";
import { EDITOR_COOKIE_NAME, isValidSessionCookie } from "@/lib/auth";
import { AUDIO_CONTENT_TYPES, MAX_AUDIO_BYTES } from "@/lib/audio";

// MP3s are usually bigger than the ~4.5 MB a Vercel function will accept in
// a request body, so audio skips /api/upload: the browser asks this route for
// short-lived upload permission and then sends the file straight to Blob.
//
// Two ways of granting that permission are supported, because a Blob store
// can be connected to the project in two ways:
// - "client token" (handleUpload): needs a BLOB_READ_WRITE_TOKEN variable.
// - "presigned URL" (handleUploadPresigned): also works when the store is
//   connected via OIDC, where Vercel only sets BLOB_STORE_ID and there is no
//   read-write token. The browser falls back to this one automatically.

async function checkUpload(pathname: string) {
  const cookieStore = await cookies();
  if (!isValidSessionCookie(cookieStore.get(EDITOR_COOKIE_NAME)?.value)) {
    throw new Error("Not authorized");
  }
  if (!pathname.startsWith("audio/")) {
    throw new Error("Invalid upload path.");
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as HandleUploadBody | HandleUploadPresignedBody;

  try {
    if (body.type === "blob.generate-presigned-url") {
      const result = await handleUploadPresigned({
        body,
        request,
        // Only used to verify "upload completed" callbacks, which this route
        // never asks for; the helper refuses to run without some value.
        webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "not-used",
        getSignedToken: async (pathname) => {
          await checkUpload(pathname);
          const token = await issueSignedToken({
            pathname,
            operations: ["put"],
            allowedContentTypes: AUDIO_CONTENT_TYPES,
            maximumSizeInBytes: MAX_AUDIO_BYTES
          });
          return { token, urlOptions: { addRandomSuffix: true } };
        }
      });
      return NextResponse.json(result);
    }

    const result = await handleUpload({
      body: body as HandleUploadBody,
      request,
      onBeforeGenerateToken: async (pathname) => {
        await checkUpload(pathname);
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
    console.error("Audio upload route:", message);
    const status = message === "Not authorized" ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
