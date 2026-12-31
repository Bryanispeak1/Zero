import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ConnectorCatalogue,
  ConnectorModule,
  RepeatMode,
  Track,
} from '../types/zero';
import {
  DEFAULT_CONNECTOR_REPO,
  fetchConnectorCatalogue,
} from '../services/githubConnector';
import { resolveGatewayStreamUrl } from '../services/musicGateway';

const STORAGE_KEYS = {
  repoUrl: '@zero/repoUrl',
  activeModuleId: '@zero/activeModuleId',
  likedIds: '@zero/likedIds',
  recentTracks: '@zero/recentTracks',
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
  currentTrack: Track | null;
  likedIds: string[];
  toggleLike: (trackId: string) => void;
  playTrack: (track: Track, nextQueue?: Track[]) => Promise<void>;
  addTrackToQueue: (track: Track) => void;
  clearQueue: () => void;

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

      const [savedRepo, savedMod, savedLikes, savedRecents] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.repoUrl),
        AsyncStorage.getItem(STORAGE_KEYS.activeModuleId),
        AsyncStorage.getItem(STORAGE_KEYS.likedIds),
        AsyncStorage.getItem(STORAGE_KEYS.recentTracks),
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

  const playTrack = useCallback(
    async (track: Track, nextQueue?: Track[]) => {
      setPlaybackError(null);
      setCurrentTrack(track);
      setRecentTracks((prev) => {
        const next = [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 12);
        AsyncStorage.setItem(STORAGE_KEYS.recentTracks, JSON.stringify(next)).catch(
          () => {}
        );
        return next;
      });
      if (nextQueue) {
        setQueue(nextQueue);
      } else {
        setQueue((prev) =>
          prev.some((t) => t.id === track.id) ? prev : [track, ...prev]
        );
      }

      let streamUrl = track.streamUrl;
      if (!streamUrl) {
        try {
          streamUrl = await resolveGatewayStreamUrl(track.id);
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
    [player]
  );

  const togglePlayPause = useCallback(async () => {
    if (!currentTrack?.streamUrl) return;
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
        currentTrack,
        likedIds,
        toggleLike,
        playTrack,
        addTrackToQueue,
        clearQueue,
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
