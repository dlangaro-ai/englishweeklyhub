// Shared by the audio upload route (server) and the Extra Credit form (browser).
export const MAX_AUDIO_MB = 50;
export const MAX_AUDIO_BYTES = MAX_AUDIO_MB * 1024 * 1024;
export const AUDIO_CONTENT_TYPES = ["audio/mpeg", "audio/mp3"];
// MP3s up to this size go through the site's own /api/upload route, like
// images (a Vercel function accepts a body of about 4.5 MB). Bigger files are
// sent straight from the browser to Blob storage, which needs a
// BLOB_READ_WRITE_TOKEN on the project.
export const MAX_SERVER_AUDIO_MB = 4;
export const MAX_SERVER_AUDIO_BYTES = MAX_SERVER_AUDIO_MB * 1024 * 1024;
