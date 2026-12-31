import { Track } from '../types/zero';

export const GATEWAY_MODULE_ID = 'synthetiq-music-gateway-v1';
export const GLOBAL_RESOLVER_MODULE_ID = 'synthetiq-global-resolver-v1';

const GATEWAY_MIRRORS = [
  'https://backend.listenfree.in/api',
  'https://backend2.listenfree.in/api',
  'https://music-api.albatross0071.workers.dev/api',
  'https://music-api2.albatross0071.workers.dev/api',
];

const GLOBAL_RESOLVER_BASE =
  'https://stop-using-my-instance.anothermoumen4.workers.dev';
const GLOBAL_QUALITIES = 'FLAC_HIRES,FLAC,AACLC';
const HTTPS_URL_RE = /^https:\/\//i;

declare const __DEV__: boolean | undefined;
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : false;

function isHttpsUrl(value: unknown): value is string {
  return typeof value === 'string' && HTTPS_URL_RE.test(value.trim());
}

function decodeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function pickImageUrl(image: unknown): string | undefined {
  if (isHttpsUrl(image)) return image.trim();
  if (Array.isArray(image) && image.length > 0) {
    const last = image[image.length - 1] as { url?: string } | string;
    const url = typeof last === 'string' ? last : last?.url;
    if (isHttpsUrl(url)) return url.trim();
  }
  return undefined;
}

function pickDownloadUrl(downloadUrl: unknown): string {
  if (!Array.isArray(downloadUrl)) return '';
  let stream320 = '';
  let fallback = '';
  for (const entry of downloadUrl as Array<{ quality?: string; url?: string }>) {
    const url = entry?.url ? String(entry.url).trim() : '';
    if (!isHttpsUrl(url)) continue;
    if (String(entry.quality || '').includes('320')) {
      stream320 = url;
    }
    fallback = url;
  }
  return stream320 || fallback;
}

function mapGatewayItem(item: Record<string, any>): Track | null {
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
    id: `gw:${rawId}`,
    title,
    artist,
    album,
    durationMs: durationSec > 0 ? durationSec * 1000 : 0,
    streamUrl: pickDownloadUrl(item.downloadUrl),
    artworkUrl: pickImageUrl(item.image || item.imageUrl),
    sourceModuleId: GATEWAY_MODULE_ID,
  };
}

function mapGlobalItem(item: Record<string, any>): Track | null {
  const rawId = item?.id || item?.trackId || item?.appleId;
  if (!rawId) return null;

  const title = decodeHtml(String(item.title || item.name || 'Untitled'));
  const artist = decodeHtml(
    String(
      item.artist ||
        item.artistName ||
        (Array.isArray(item.artists) ? item.artists.join(', ') : '') ||
        'Unknown Artist'
    )
  );
  const album = item.album?.name
    ? decodeHtml(String(item.album.name))
    : typeof item.album === 'string'
      ? decodeHtml(item.album)
      : item.albumName
        ? decodeHtml(String(item.albumName))
        : undefined;

  const durationSec = Number(item.durationSeconds || item.duration) || 0;
  const durationMs =
    durationSec > 10000 ? durationSec : durationSec > 0 ? durationSec * 1000 : 0;

  return {
    id: `gl:${rawId}`,
    title,
    artist,
    album,
    durationMs,
    streamUrl: '',
    artworkUrl: pickImageUrl(item.artwork || item.artworkUrl || item.image || item.cover),
    sourceModuleId: GLOBAL_RESOLVER_MODULE_ID,
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 9000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function gatewayGet(path: string): Promise<any> {
  let lastError: Error | null = null;
  for (const base of GATEWAY_MIRRORS) {
    try {
      return await fetchJsonWithTimeout(`${base}${path}`, 8000);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Network error');
      if (isDev) {
        console.warn('[musicGateway] mirror failed:', base, path, lastError.message);
      }
    }
  }
  throw lastError || new Error('All music gateway mirrors are unavailable.');
}

export async function searchGatewayMusic(query: string): Promise<Track[]> {
  const term = query.trim();
  if (!term) return [];
  const json = await gatewayGet(
    `/search/songs?query=${encodeURIComponent(term)}&page=1&limit=24`
  );
  const results = json?.data?.results ?? json?.results ?? json?.data ?? [];
  if (!Array.isArray(results)) return [];
  return results
    .map((item) => mapGatewayItem(item))
    .filter((t): t is Track => t !== null);
}

export async function searchGlobalResolver(query: string): Promise<Track[]> {
  const term = query.trim();
  if (!term) return [];
  const json = await fetchJsonWithTimeout(
    `${GLOBAL_RESOLVER_BASE}/global/search/?term=${encodeURIComponent(term)}&limit=24`,
    12000
  );
  const items = json?.tracks ?? json?.items ?? json?.results ?? [];
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => mapGlobalItem(item))
    .filter((t): t is Track => t !== null);
}

export async function searchAllSources(query: string): Promise<Track[]> {
  const term = query.trim();
  if (!term) return [];

  const [globalRes, gatewayRes] = await Promise.allSettled([
    searchGlobalResolver(term),
    searchGatewayMusic(term),
  ]);

  const combined: Track[] = [];
  const globalTracks = globalRes.status === 'fulfilled' ? globalRes.value : [];
  const gatewayTracks = gatewayRes.status === 'fulfilled' ? gatewayRes.value : [];

  // Interleave results with Gateway first (direct playable 320kbps streams)
  const maxLen = Math.max(gatewayTracks.length, globalTracks.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < gatewayTracks.length) combined.push(gatewayTracks[i]);
    if (i < globalTracks.length) combined.push(globalTracks[i]);
  }

  if (
    combined.length === 0 &&
    globalRes.status === 'rejected' &&
    gatewayRes.status === 'rejected'
  ) {
    throw new Error('Both music sources are currently unavailable.');
  }

  return combined;
}

function cleanQueryPart(value: string): string {
  return value
    .replace(
      /\s*[\(\[]\s*(feat\.?|ft\.?|with|prod\.?|official|audio|video|explicit|remaster(ed)?).*?[\)\]]/gi,
      ''
    )
    .replace(/\s*-\s*(single|ep|deluxe|bonus).*$/gi, '')
    .trim();
}

async function resolveGatewayTrackUrl(track: Track): Promise<string | null> {
  if (typeof track.streamUrl === 'string' && /^https:\/\//i.test(track.streamUrl.trim())) {
    return track.streamUrl.trim();
  }
  const rawId = track.id.replace(/^gw:/, '');
  const json = await gatewayGet(`/songs/${encodeURIComponent(rawId)}`);
  const data = json?.data;
  const song = Array.isArray(data) ? data[0] : data;
  return pickDownloadUrl(song?.downloadUrl) || null;
}

function scoreCandidate(candidate: Track, wantedTitle: string, wantedArtist: string): number {
  const candTitle = cleanQueryPart(candidate.title).toLowerCase();
  const candArtist = candidate.artist.toLowerCase();
  let score = 0;
  if (wantedTitle && candTitle === wantedTitle) score += 3;
  else if (wantedTitle && candTitle.includes(wantedTitle)) score += 1;
  if (wantedArtist && candArtist.includes(wantedArtist)) score += 2;
  return score;
}

async function fallbackToGateway(track: Track): Promise<string | null> {
  const cleanTitle = cleanQueryPart(track.title);
  const primaryArtist = cleanQueryPart(
    track.artist.split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0] || ''
  );
  const queries = Array.from(
    new Set([`${cleanTitle} ${primaryArtist}`.trim(), cleanTitle].filter(Boolean))
  );

  const wantedTitle = cleanTitle.toLowerCase();
  const wantedArtist = primaryArtist.toLowerCase();
  const triedIds = new Set<string>();

  for (const query of queries) {
    try {
      const candidates = await searchGatewayMusic(query);
      if (isDev) {
        console.warn('[musicGateway] fallback query:', query, 'candidates:', candidates.length);
      }
      if (candidates.length === 0) continue;

      const ranked = [...candidates]
        .sort((a, b) => {
          const aTitle = cleanQueryPart(a.title).toLowerCase() === wantedTitle ? 3 : 0;
          const bTitle = cleanQueryPart(b.title).toLowerCase() === wantedTitle ? 3 : 0;
          const aArtist = wantedArtist && a.artist.toLowerCase().includes(wantedArtist) ? 2 : 0;
          const bArtist = wantedArtist && b.artist.toLowerCase().includes(wantedArtist) ? 2 : 0;
          return (bTitle + bArtist) - (aTitle + aArtist);
        })
        .slice(0, 4);

      for (const candidate of ranked) {
        if (triedIds.has(candidate.id)) continue;
        triedIds.add(candidate.id);
        try {
          const url = await resolveGatewayTrackUrl(candidate);
          if (url) {
            if (isDev) {
              console.warn('[musicGateway] fallback hit:', candidate.id, candidate.title);
            }
            return url;
          }
          if (isDev) {
            console.warn('[musicGateway] fallback candidate had no downloadUrl:', candidate.id);
          }
        } catch (err) {
          if (isDev) {
            console.warn('[musicGateway] candidate resolve failed:', candidate.id, err);
          }
        }
      }
    } catch (err) {
      if (isDev) {
        console.warn('[musicGateway] fallback search failed:', query, err);
      }
    }
  }
  if (isDev) {
    console.warn('[musicGateway] fallback exhausted with no playable URL for:', track.title);
  }
  return null;
}

function extractStreamFromGlobalResponse(json: any): string | null {
  const direct = json?.streamUrl ?? json?.url ?? json?.audioUrl;
  if (isHttpsUrl(direct)) return String(direct).trim();

  const manifestB64 =
    json?.playbackInfo?.manifest ?? json?.track?.manifest ?? json?.manifest;
  if (typeof manifestB64 === 'string' && manifestB64.length > 0) {
    try {
      const decoded =
        typeof atob === 'function'
          ? atob(manifestB64)
          : Buffer.from(manifestB64, 'base64').toString('utf8');
      const baseUrlMatch = decoded.match(/<BaseURL>(https:\/\/[^<]+)<\/BaseURL>/i);
      if (baseUrlMatch?.[1] && isHttpsUrl(baseUrlMatch[1])) {
        return baseUrlMatch[1].trim();
      }
    } catch {
      // Ignore malformed manifest
    }
  }
  return null;
}

export async function resolveStreamUrl(track: Track): Promise<string> {
  const isGlobal =
    track.sourceModuleId === GLOBAL_RESOLVER_MODULE_ID ||
    track.id.startsWith('gl:');
  const rawId = track.id.replace(/^(gw:|gl:)/, '');

  if (isGlobal) {
    try {
      const json = await fetchJsonWithTimeout(
        `${GLOBAL_RESOLVER_BASE}/global/track/?id=${encodeURIComponent(rawId)}&qualities=${encodeURIComponent(GLOBAL_QUALITIES)}`,
        15000
      );
      const resolvedGlobalUrl = extractStreamFromGlobalResponse(json);
      if (resolvedGlobalUrl) {
        return resolvedGlobalUrl;
      }
      if (isDev) {
        console.warn('[musicGateway] Global Resolver returned no streamUrl:', rawId, json);
      }
    } catch (err) {
      if (isDev) {
        console.warn('[musicGateway] Global Resolver request failed:', rawId, err);
      }
    }

    const fallbackUrl = await fallbackToGateway(track);
    if (fallbackUrl) return fallbackUrl;

    throw new Error(
      'No playable stream returned by Global Resolver or Gateway fallback.'
    );
  }
  // ...existing gateway branch...
  const json = await gatewayGet(`/songs/${encodeURIComponent(rawId)}`);
  const data = json?.data;
  const song = Array.isArray(data) ? data[0] : data;
  const url = pickDownloadUrl(song?.downloadUrl);
  if (!url) {
    throw new Error('No playable HTTPS audio stream found for this track.');
  }
  return url;
}

export function sourceLabel(moduleId?: string): string {
  if (moduleId === GLOBAL_RESOLVER_MODULE_ID) return 'GLOBAL';
  if (moduleId === GATEWAY_MODULE_ID) return 'GATEWAY';
  return '';
}