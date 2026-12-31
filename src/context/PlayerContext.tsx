import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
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

const STORAGE_KEYS = {
  repoUrl: '@zero/repoUrl',
  activeModuleId: '@zero/activeModuleId',
  likedIds: '@zero/likedIds',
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
  const soundRef = useRef<Audio.Sound | null>(null);

  const [repoUrl, setRepoUrl] = useState(DEFAULT_CONNECTOR_REPO);
  const [catalogue, setCatalogue] = useState<ConnectorCatalogue | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [isLoadingCatalogue, setIsLoadingCatalogue] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [likedIds, setLikedIds] = useState<string[]>([]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const loadCatalogue = useCallback(async (url?: string) => {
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
        err instanceof Error ? err.message : 'Unable to load connector catalogue.'
      );
    } finally {
      setIsLoadingCatalogue(false);
    }
  }, [repoUrl]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: true,
        });
      } catch {
        // Ignore on web or unsupported environments
      }

      const [savedRepo, savedMod, savedLikes] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.repoUrl),
        AsyncStorage.getItem(STORAGE_KEYS.activeModuleId),
        AsyncStorage.getItem(STORAGE_KEYS.likedIds),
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
      await loadCatalogue(savedRepo || DEFAULT_CONNECTOR_REPO);
    })();

    return () => {
      mounted = false;
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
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

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    if (!status.isLoaded) {
      if (status.error) {
        setPlaybackError(status.error);
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying(status.isPlaying);
    setIsBuffering(status.isBuffering);
    setPositionMs(status.positionMillis);
    if (status.durationMillis) {
      setDurationMs(status.durationMillis);
    }
  }, []);

  const playTrack = useCallback(
    async (track: Track, nextQueue?: Track[]) => {
      setPlaybackError(null);
      setCurrentTrack(track);
      if (nextQueue) {
        setQueue(nextQueue);
      } else {
        setQueue((prev) =>
          prev.some((t) => t.id === track.id) ? prev : [track, ...prev]
        );
      }

      if (soundRef.current) {
        await soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }

      if (!track.streamUrl) {
        setIsPlaying(false);
        setPositionMs(0);
        setDurationMs(track.durationMs || 0);
        setPlaybackError(
          'No audio stream URL resolved yet. Connect a module runtime to stream this track.'
        );
        return;
      }

      try {
        setIsBuffering(true);
        const { sound } = await Audio.Sound.createAsync(
          { uri: track.streamUrl },
          { shouldPlay: true },
          onPlaybackStatusUpdate
        );
        soundRef.current = sound;
      } catch (err) {
        setIsBuffering(false);
        setIsPlaying(false);
        setPlaybackError(
          err instanceof Error ? err.message : 'Unable to start audio playback.'
        );
      }
    },
    [onPlaybackStatusUpdate]
  );

  const togglePlayPause = useCallback(async () => {
    if (!soundRef.current) {
      if (currentTrack?.streamUrl) {
        await playTrack(currentTrack);
      }
      return;
    }
    const status = await soundRef.current.getStatusAsync();
    if (!status.isLoaded) return;
    if (status.isPlaying) {
      await soundRef.current.pauseAsync();
    } else {
      await soundRef.current.playAsync();
    }
  }, [currentTrack, playTrack]);

  const seekTo = useCallback(async (ms: number) => {
    const clamped = Math.max(0, Math.min(ms, durationMs || ms));
    setPositionMs(clamped);
    if (soundRef.current) {
      await soundRef.current.setPositionAsync(clamped).catch(() => {});
    }
  }, [durationMs]);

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
