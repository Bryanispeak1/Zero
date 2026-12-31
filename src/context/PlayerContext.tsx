import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Platform } from 'react-native';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ConnectorCatalogue,
  ConnectorModule,
  DownloadedTrack,
  Playlist,
  RepeatMode,
  Track,
} from '../types/zero';
import {
  DEFAULT_CONNECTOR_REPO,
  fetchConnectorCatalogue,
} from '../services/githubConnector';
import { resolveStreamUrl } from '../services/musicGateway';

const STORAGE_KEYS = {
  repoUrl: '@zero/repoUrl',
  activeModuleId: '@zero/activeModuleId',
  likedIds: '@zero/likedIds',
  recentTracks: '@zero/recentTracks',
  playlists: '@zero/playlists',
  downloads: '@zero/downloads',
};

interface PlayerContextValue {
  // Connector / catalogue state
  repoUrl: string;
  catalogue: ConnectorCatalogue | null;
  activeModule: ConnectorModule | null;
  isLoadingCatalogue: boolean;
  catalogueError: string | null;
  loadCatalogue: (url?: string) => Promise<void>;
  selectModule: (moduleId: string) => void;

  // Library & queue
  queue: Track[];
  recentTracks: Track[];
  playlists: Playlist[];
  downloads: DownloadedTrack[];
  downloadingIds: string[];
  currentTrack: Track | null;
  likedIds: string[];
  toggleLike: (trackId: string) => void;
  playTrack: (track: Track, nextQueue?: Track[]) => Promise<void>;
  addTrackToQueue: (track: Track) => void;
  clearQueue: () => void;
  clearRecentTracks: () => void;

  // Playlists
  createPlaylist: (name: string) => Playlist;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;

  // Downloads
  downloadTrack: (track: Track) => Promise<void>;
  removeDownload: (trackId: string) => Promise<void>;

  // Playback controls
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackError: string | null;
  togglePlayPause: () => Promise<void>;
  seekTo: (ms: number) => Promise<void>;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);

  const [repoUrl, setRepoUrl] = useState(DEFAULT_CONNECTOR_REPO);
  const [catalogue, setCatalogue] = useState<ConnectorCatalogue | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [isLoadingCatalogue, setIsLoadingCatalogue] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [downloads, setDownloads] = useState<DownloadedTrack[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<string[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [likedIds, setLikedIds] = useState<string[]>([]);

  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const isPlaying = status?.playing ?? false;
  const isBuffering = status?.isBuffering ?? false;
  const positionMs = Math.round((status?.currentTime ?? 0) * 1000);
  const durationMs =
    status?.duration && status.duration > 0
      ? Math.round(status.duration * 1000)
      : (currentTrack?.durationMs ?? 0);

  const loadCatalogue = useCallback(
    async (url?: string) => {
      const targetUrl = (url ?? repoUrl).trim() || DEFAULT_CONNECTOR_REPO;
      setIsLoadingCatalogue(true);
      setCatalogueError(null);
      try {
        const data = await fetchConnectorCatalogue(targetUrl);
        setRepoUrl(data.sourceUrl);
        setCatalogue(data);
        await AsyncStorage.setItem(STORAGE_KEYS.repoUrl, data.sourceUrl);
        setActiveModuleId((prev) => {
          const allMods = [...data.modules, ...data.disabledModules];
          if (prev && allMods.some((m) => m.moduleId === prev)) return prev;
          return data.modules[0]?.moduleId ?? null;
        });
      } catch (err) {
        setCatalogueError(
          err instanceof Error
            ? err.message
            : 'Unable to load connector catalogue.'
        );
      } finally {
        setIsLoadingCatalogue(false);
      }
    },
    [repoUrl]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'duckOthers',
        });
      } catch {
        // Ignore on web or unsupported environments
      }

      const [
        savedRepo,
        savedMod,
        savedLikes,
        savedRecents,
        savedPlaylists,
        savedDownloads,
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.repoUrl),
        AsyncStorage.getItem(STORAGE_KEYS.activeModuleId),
        AsyncStorage.getItem(STORAGE_KEYS.likedIds),
        AsyncStorage.getItem(STORAGE_KEYS.recentTracks),
        AsyncStorage.getItem(STORAGE_KEYS.playlists),
        AsyncStorage.getItem(STORAGE_KEYS.downloads),
      ]);

      if (!mounted) return;
      if (savedMod) setActiveModuleId(savedMod);
      if (savedLikes) {
        try {
          setLikedIds(JSON.parse(savedLikes));
        } catch {
          // ignore invalid JSON
        }
      }
      if (savedRecents) {
        try {
          const parsed = JSON.parse(savedRecents);
          if (Array.isArray(parsed)) setRecentTracks(parsed);
        } catch {
          // ignore invalid JSON
        }
      }
      if (savedPlaylists) {
        try {
          const parsed = JSON.parse(savedPlaylists);
          if (Array.isArray(parsed)) setPlaylists(parsed);
        } catch {
          // ignore invalid JSON
        }
      }
      if (savedDownloads) {
        try {
          const parsed = JSON.parse(savedDownloads);
          if (Array.isArray(parsed)) setDownloads(parsed);
        } catch {
          // ignore invalid JSON
        }
      }
      await loadCatalogue(savedRepo || DEFAULT_CONNECTOR_REPO);
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectModule = useCallback((moduleId: string) => {
    setActiveModuleId(moduleId);
    AsyncStorage.setItem(STORAGE_KEYS.activeModuleId, moduleId).catch(() => {});
  }, []);

  const toggleLike = useCallback((trackId: string) => {
    setLikedIds((prev) => {
      const next = prev.includes(trackId)
        ? prev.filter((id) => id !== trackId)
        : [...prev, trackId];
      AsyncStorage.setItem(STORAGE_KEYS.likedIds, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const clearRecentTracks = useCallback(() => {
    setRecentTracks([]);
    AsyncStorage.removeItem(STORAGE_KEYS.recentTracks).catch(() => {});
  }, []);

  const createPlaylist = useCallback((name: string): Playlist => {
    const clean = name.trim() || 'Untitled Playlist';
    const created: Playlist = {
      id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      tracks: [],
      createdAt: new Date().toISOString(),
    };
    setPlaylists((prev) => {
      const next = [created, ...prev];
      AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
    return created;
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId);
      AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    setPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some((t) => t.id === track.id)) return p;
        return { ...p, tracks: [...p.tracks, track] };
      });
      AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) => {
        const next = prev.map((p) => {
          if (p.id !== playlistId) return p;
          return { ...p, tracks: p.tracks.filter((t) => t.id !== trackId) };
        });
        AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next)).catch(
          () => {}
        );
        return next;
      });
    },
    []
  );

  const downloadTrack = useCallback(
    async (track: Track) => {
      if (downloadingIds.includes(track.id)) return;
      if (downloads.some((d) => d.id === track.id)) return;

      setPlaybackError(null);
      setDownloadingIds((prev) => [...prev, track.id]);
      try {
        let streamUrl = track.streamUrl;
        if (!streamUrl) {
          streamUrl = await resolveStreamUrl(track);
        }

        if (Platform.OS === 'web') {
          const link = document.createElement('a');
          link.href = streamUrl;
          link.download = `${sanitizeFilename(track.title)}.mp4`;
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          return;
        }

        const dir = `${(FileSystem as any).documentDirectory}zero-downloads/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
        const destUri = `${dir}${sanitizeFilename(track.id)}.mp4`;
        const result = await FileSystem.downloadAsync(streamUrl, destUri);

        const saved: DownloadedTrack = {
          ...track,
          streamUrl,
          localUri: result.uri,
          downloadedAt: new Date().toISOString(),
        };
        setDownloads((prev) => {
          const next = [saved, ...prev.filter((d) => d.id !== track.id)];
          AsyncStorage.setItem(
            STORAGE_KEYS.downloads,
            JSON.stringify(next)
          ).catch(() => {});
          return next;
        });
      } catch (err) {
        setPlaybackError(
          err instanceof Error ? err.message : 'Unable to download track.'
        );
      } finally {
        setDownloadingIds((prev) => prev.filter((id) => id !== track.id));
      }
    },
    [downloadingIds, downloads]
  );

  const removeDownload = useCallback(async (trackId: string) => {
    setDownloads((prev) => {
      const target = prev.find((d) => d.id === trackId);
      if (target && Platform.OS !== 'web') {
        FileSystem.deleteAsync(target.localUri, { idempotent: true }).catch(
          () => {}
        );
      }
      const next = prev.filter((d) => d.id !== trackId);
      AsyncStorage.setItem(STORAGE_KEYS.downloads, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const playTrack = useCallback(
    async (track: Track, nextQueue?: Track[]) => {
      setPlaybackError(null);
      setCurrentTrack(track);
      setRecentTracks((prev) => {
        const next = [track, ...prev.filter((t) => t.id !== track.id)].slice(
          0,
          12
        );
        AsyncStorage.setItem(
          STORAGE_KEYS.recentTracks,
          JSON.stringify(next)
        ).catch(() => {});
        return next;
      });
      if (nextQueue) {
        setQueue(nextQueue);
      } else {
        setQueue((prev) =>
          prev.some((t) => t.id === track.id) ? prev : [track, ...prev]
        );
      }

      // Prefer offline downloaded file if available
      const offline = downloads.find((d) => d.id === track.id);
      let streamUrl = offline?.localUri || track.streamUrl;

      if (!streamUrl) {
        try {
          streamUrl = await resolveStreamUrl(track);
          const resolvedTrack: Track = { ...track, streamUrl };
          setCurrentTrack(resolvedTrack);
          setQueue((prev) =>
            prev.map((t) => (t.id === track.id ? resolvedTrack : t))
          );
        } catch (err) {
          try {
            player.pause();
          } catch {
            // ignore
          }
          setPlaybackError(
            err instanceof Error
              ? err.message
              : 'Could not resolve a playable stream for this track.'
          );
          return;
        }
      }

      try {
        player.replace({ uri: streamUrl });
        player.play();
      } catch (err) {
        setPlaybackError(
          err instanceof Error ? err.message : 'Unable to start audio playback.'
        );
      }
    },
    [downloads, player]
  );

  const togglePlayPause = useCallback(async () => {
    if (!currentTrack) return;
    try {
      if (isPlaying) {
        player.pause();
      } else {
        player.play();
      }
    } catch (err) {
      setPlaybackError(
        err instanceof Error ? err.message : 'Playback control error.'
      );
    }
  }, [currentTrack, isPlaying, player]);

  const seekTo = useCallback(
    async (ms: number) => {
      const clampedMs = Math.max(0, Math.min(ms, durationMs || ms));
      try {
        await player.seekTo(clampedMs / 1000);
      } catch {
        // ignore
      }
    },
    [durationMs, player]
  );

  const playNext = useCallback(async () => {
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      const others = queue.filter((t) => t.id !== currentTrack?.id);
      const pick = others[Math.floor(Math.random() * others.length)];
      await playTrack(pick);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = (idx + 1) % queue.length;
    await playTrack(queue[nextIdx]);
  }, [queue, shuffle, currentTrack, playTrack]);

  const playPrevious = useCallback(async () => {
    if (positionMs > 3000) {
      await seekTo(0);
      return;
    }
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    await playTrack(queue[prevIdx]);
  }, [positionMs, seekTo, queue, currentTrack, playTrack]);

  const addTrackToQueue = useCallback((track: Track) => {
    setQueue((prev) =>
      prev.some((t) => t.id === track.id) ? prev : [...prev, track]
    );
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () =>
      setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')),
    []
  );

  const activeModule =
    catalogue?.modules.find((m) => m.moduleId === activeModuleId) ??
    catalogue?.disabledModules.find((m) => m.moduleId === activeModuleId) ??
    catalogue?.modules[0] ??
    null;

  return (
    <PlayerContext.Provider
      value={{
        repoUrl,
        catalogue,
        activeModule,
        isLoadingCatalogue,
        catalogueError,
        loadCatalogue,
        selectModule,
        queue,
        recentTracks,
        playlists,
        downloads,
        downloadingIds,
        currentTrack,
        likedIds,
        toggleLike,
        playTrack,
        addTrackToQueue,
        clearQueue,
        clearRecentTracks,
        createPlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        downloadTrack,
        removeDownload,
        isPlaying,
        isBuffering,
        positionMs,
        durationMs,
        shuffle,
        repeatMode,
        playbackError,
        togglePlayPause,
        seekTo,
        playNext,
        playPrevious,
        toggleShuffle,
        cycleRepeat,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
