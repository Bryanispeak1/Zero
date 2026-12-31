import { Track } from '../types/zero';

const GATEWAY_MIRRORS = [
  'https://backend.listenfree.in/api',
  'https://backend2.listenfree.in/api',
  'https://music-api.albatross0071.workers.dev/api',
  'https://music-api2.albatross0071.workers.dev/api',
];

function decodeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function pickImageUrl(image: unknown): string | undefined {
  if (typeof image === 'string' && /^https:\/\//i.test(image)) return image;
  if (Array.isArray(image) && image.length > 0) {
    const last = image[image.length - 1] as { url?: string } | string;
    const url = typeof last === 'string' ? last : last?.url;
    if (typeof url === 'string' && /^https:\/\//i.test(url)) return url;
  }
  return undefined;
}

function pickDownloadUrl(downloadUrl: unknown): string {
  if (!Array.isArray(downloadUrl)) return '';
  let stream320 = '';
  let fallback = '';
  for (const entry of downloadUrl as Array<{ quality?: string; url?: string }>) {
    const url = entry?.url ? String(entry.url).trim() : '';
    if (!/^https:\/\//i.test(url)) continue;
    if (String(entry.quality || '').includes('320')) {
      stream320 = url;
    }
    fallback = url;
  }
  return stream320 || fallback;
}

function mapItemToTrack(item: Record<string, any>): Track | null {
  const rawId = item?.providerItemId || item?.id || item?.songId;
  if (!rawId) return null;

  const title = decodeHtml(String(item.title || item.name || 'Untitled'));
  let artist = 'Unknown Artist';
  if (item.artist) {
    artist = String(item.artist);
  } else if (item.primaryArtists) {
    artist = String(item.primaryArtists);
  } else if (item.primary_artists) {
    artist = String(item.primary_artists);
  } else if (Array.isArray(item.artists?.primary) && item.artists.primary.length > 0) {
    artist = item.artists.primary
      .map((a: { name?: string }) => a?.name)
      .filter(Boolean)
      .join(', ');
  }
  artist = decodeHtml(artist);

  const album =
    typeof item.album === 'string'
      ? decodeHtml(item.album)
      : item.album?.name
        ? decodeHtml(String(item.album.name))
        : undefined;

  const durationSec = Number(item.durationSeconds || item.duration) || 0;

  return {
    id: String(rawId),
    title,
    artist,
    album,
    durationMs: durationSec > 0 ? durationSec * 1000 : 0,
    streamUrl: pickDownloadUrl(item.downloadUrl),
    artworkUrl: pickImageUrl(item.image || item.imageUrl),
    sourceModuleId: 'synthetiq-music-gateway-v1',
  };
}

async function mirrorGet(path: string): Promise<any> {
  let lastError: Error | null = null;
  for (const base of GATEWAY_MIRRORS) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${base}${path}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status}`);
        continue;
      }
      return await res.json();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Network error');
    }
  }
  throw lastError || new Error('All music gateway mirrors are unavailable.');
}

export async function searchGatewayMusic(query: string): Promise<Track[]> {
  const term = query.trim();
  if (!term) return [];

  const json = await mirrorGet(
    `/search/songs?query=${encodeURIComponent(term)}&page=1&limit=24`
  );

  const results = json?.data?.results ?? json?.results ?? json?.data ?? [];
  if (!Array.isArray(results)) return [];

  return results
    .map((item) => mapItemToTrack(item))
    .filter((t): t is Track => t !== null);
}

export async function resolveGatewayStreamUrl(trackId: string): Promise<string> {
  const json = await mirrorGet(`/songs/${encodeURIComponent(trackId)}`);
  const data = json?.data;
  const song = Array.isArray(data) ? data[0] : data;
  const url = pickDownloadUrl(song?.downloadUrl);
  if (!url) {
    throw new Error('No playable HTTPS audio stream found for this track.');
  }
  return url;
}
