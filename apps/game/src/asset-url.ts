import { reportLoadingAsset } from "./loading";
/** Only bundled asset paths move to the CDN; authenticated APIs remain same-origin. */
const urls: Record<string, string> = JSON.parse(import.meta.env.VITE_ASSET_URLS ?? "{}");
const pathsByUrl = new Map(Object.entries(urls).map(([path, url]) => [url, path]));
const cdn = Object.keys(urls).length > 0;
const assetPath = /^\/(?:audio|effects|fonts|icons|licenses|maps|models|skins|ui)\//;
const localFiles = new Map<string, File>();
const localObjectUrls = new Map<string, string>();

function assetPathFromReference(reference: string): string | undefined {
  const mapped = pathsByUrl.get(reference);
  if (mapped) return mapped;
  const path = reference.split(/[?#]/, 1)[0];
  return path === "/icon.svg" || assetPath.test(path) ? path : undefined;
}

function localAssetUrl(reference: string): string | undefined {
  const path = assetPathFromReference(reference);
  if (!path) return undefined;
  const file = localFiles.get(path);
  if (!file) return undefined;
  let objectUrl = localObjectUrls.get(path);
  if (!objectUrl) {
    objectUrl = URL.createObjectURL(file);
    localObjectUrls.set(path, objectUrl);
  }
  return objectUrl;
}

/** Map a selected web-ready asset directory without uploading or reading file contents. */
export function registerLocalGameAssets(
  entries: Iterable<{ path: string; file: File }>,
): { ok: true; count: number } | { ok: false } {
  const normalized = Array.from(entries, ({ path, file }) => ({
    path: path.replaceAll("\\", "/").replace(/^\/+/, ""),
    file,
  }));
  const marker = normalized.find(({ path }) =>
    /(?:^|\/)models\/maps\/dust2-nav\.json$/i.test(path),
  );
  if (!marker) return { ok: false };

  const markerParts = marker.path.split("/");
  const assetRoot = markerParts.slice(0, -3).join("/");
  for (const objectUrl of localObjectUrls.values()) URL.revokeObjectURL(objectUrl);
  localObjectUrls.clear();
  localFiles.clear();

  for (const { path, file } of normalized) {
    if (assetRoot && !path.startsWith(`${assetRoot}/`)) continue;
    const relativePath = assetRoot ? path.slice(assetRoot.length + 1) : path;
    const assetPath = `/${relativePath}`;
    if (
      assetPath === "/icon.svg" ||
      /^\/(?:audio|effects|fonts|icons|licenses|maps|models|skins|ui)\//.test(assetPath)
    )
      localFiles.set(assetPath, file);
  }

  return localFiles.has("/models/maps/dust2-nav.json")
    ? { ok: true, count: localFiles.size }
    : { ok: false };
}

export function assetUrl(path: string): string {
  const localUrl = localAssetUrl(path);
  if (localUrl) return localUrl;
  if (!cdn || (!assetPath.test(path) && path !== "/icon.svg")) return path;
  const url = urls[path];
  if (!url) throw new Error(`Asset missing from manifest: ${path}`);
  return url;
}
export function assetFetch(path: string, init?: RequestInit) {
  reportLoadingAsset(path);
  return fetch(assetUrl(path), init);
}
