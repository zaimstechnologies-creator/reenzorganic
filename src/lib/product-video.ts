export type ProductVideoSource =
  | { type: "file"; src: string; mimeType: "video/mp4" | "video/webm" }
  | { type: "embed"; src: string };

const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);
const vimeoHosts = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

function isYouTubeId(value: string | undefined): value is string {
  return value !== undefined && /^[\w-]{11}$/.test(value);
}

function getYouTubeEmbedUrl(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  const id =
    host === "youtu.be"
      ? segments[0]
      : url.pathname === "/watch"
        ? url.searchParams.get("v") ?? undefined
        : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];

  if (!isYouTubeId(id)) {
    return null;
  }

  return `https://www.youtube-nocookie.com/embed/${id}`;
}

function getVimeoEmbedUrl(url: URL): string | null {
  const segments = url.pathname.split("/").filter(Boolean);
  const idIndex = segments.findIndex((segment) => /^\d+$/.test(segment));
  if (idIndex < 0 || !vimeoHosts.has(url.hostname.toLowerCase())) {
    return null;
  }

  const id = segments[idIndex];
  const privacyHash = segments[idIndex + 1];
  const suffix =
    privacyHash && /^[A-Za-z0-9]+$/.test(privacyHash)
      ? `?h=${encodeURIComponent(privacyHash)}`
      : "";

  return `https://player.vimeo.com/video/${id}${suffix}`;
}

export function getProductVideoSource(value: string): ProductVideoSource | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password
  ) {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (host === "youtu.be" || youtubeHosts.has(host)) {
    const src = getYouTubeEmbedUrl(url);
    return src ? { type: "embed", src } : null;
  }

  if (vimeoHosts.has(host)) {
    const src = getVimeoEmbedUrl(url);
    return src ? { type: "embed", src } : null;
  }

  if (/\.mp4$/i.test(url.pathname)) {
    return { type: "file", src: url.href, mimeType: "video/mp4" };
  }
  if (/\.webm$/i.test(url.pathname)) {
    return { type: "file", src: url.href, mimeType: "video/webm" };
  }

  return null;
}
