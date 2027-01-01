import React, { ReactNode, useState } from 'react';
import {
  ActivityIndicator, Image, Pressable, SafeAreaView, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { PlayerProvider, usePlayer } from './src/context/PlayerContext';
import { ConnectorCard } from './src/components/ConnectorCard';
import { MiniPlayer } from './src/components/MiniPlayer';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { DEFAULT_CONNECTOR_REPO, formatDuration } from './src/services/githubConnector';
import { GATEWAY_MODULE_ID, searchAllSources, sourceLabel } from './src/services/musicGateway';
import { TabId, Track } from './src/types/zero';
import { theme } from './src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ---------- Shared components ---------- */

function EmptyState({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={styles.emptyCard}>
      <Ionicons name={icon} size={28} color={theme.accent} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

function Artwork({ track, size = 46, active }: { track?: Track | null; size?: number; active?: boolean }) {
  const style = [styles.artwork, { width: size, height: size }];
  if (track?.artworkUrl) return <Image source={{ uri: track.artworkUrl }} style={style} />;
  return (
    <View style={style}>
      <Ionicons name={active ? 'volume-high' : 'musical-note'} size={size * 0.4}
        color={active ? theme.accent : theme.textMuted} />
    </View>
  );
}

function TrackRow({ track, active, subtitle, onPress, right }: {
  track: Track; active?: boolean; subtitle?: string;
  onPress: () => void; right?: ReactNode;
}) {
  return (
    <Pressable style={[styles.trackRow, active && styles.trackRowActive]} onPress={onPress}>
      <Artwork track={track} active={active} />
      <View style={styles.trackMeta}>
        <Text style={[styles.trackTitle, active && { color: theme.accentBright }]} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.trackArtist} numberOfLines={1}>{subtitle ?? track.artist}</Text>
      </View>
      {right ?? <Text style={styles.trackDuration}>{formatDuration(track.durationMs)}</Text>}
    </Pressable>
  );
}

function SectionHeader({ title, actionLabel, onAction }: {
  title: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!actionLabel && (
        <Pressable onPress={onAction}><Text style={styles.sectionAction}>{actionLabel}</Text></Pressable>
      )}
    </View>
  );
}

/* ---------- App shell ---------- */

function ZeroShell() {
  const player = usePlayer();
  const {
    repoUrl, catalogue, activeModule, isLoadingCatalogue, catalogueError,
    loadCatalogue, selectModule, queue, recentTracks, playlists, downloads,
    currentTrack, likedIds, isPlaying, togglePlayPause, playTrack,
    clearQueue, clearRecentTracks, createPlaylist, deletePlaylist,
    removeTrackFromPlaylist, removeDownload,
  } = player;

  const [tab, setTab] = useState<TabId>('home');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(repoUrl || DEFAULT_CONNECTOR_REPO);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'gateway'>('gateway');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(null);

  const visibleResults = sourceFilter === 'gateway'
    ? searchResults.filter(t => t.sourceModuleId === GATEWAY_MODULE_ID)
    : searchResults;

  const playAndOpen = (track: Track, list?: Track[]) => {
    playTrack(track, list);
    setPlayerOpen(true);
  };

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q || isSearching) return;
    setIsSearching(true); setSearchError(null); setHasSearched(true);
    try {
      setSearchResults(await searchAllSources(q));
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to search right now.');
      setSearchResults([]);
    } finally { setIsSearching(false); }
  };

  const clearSearch = () => {
    setSearchQuery(''); setSearchResults([]); setSearchError(null); setHasSearched(false);
  };

  const handleCreatePlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    const created = createPlaylist(name);
    setNewPlaylistName('');
    setExpandedPlaylistId(created.id);
  };

  /* ----- Home ----- */
  const renderHome = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.heroCard}>
        <View style={styles.nowPlayingRow}>
          <Pressable onPress={() => currentTrack ? setPlayerOpen(true) : setTab('search')}>
            <Artwork track={currentTrack} size={108} active={isPlaying} />
          </Pressable>
          <View style={styles.heroInfo}>
            <View style={styles.heroHeader}>
              <View style={styles.statusDot} />
              <Text style={styles.heroEyebrow}>
                {currentTrack ? (isPlaying ? 'NOW PLAYING' : 'PAUSED') : 'READY TO LISTEN'}
              </Text>
            </View>
            <Text style={styles.heroTitle} numberOfLines={1}>
              {currentTrack?.title ?? 'Discover Music'}
            </Text>
            <Text style={styles.heroSubtitle} numberOfLines={2}>
              {currentTrack?.artist ?? 'Search any song or artist to start streaming in Zero.'}
            </Text>
            <View style={styles.heroActions}>
              {currentTrack ? (
                <Pressable style={styles.primaryBtn} onPress={togglePlayPause}>
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={16} color={theme.onAccent} />
                  <Text style={styles.primaryBtnText}>{isPlaying ? 'Pause' : 'Resume'}</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.primaryBtn} onPress={() => setTab('search')}>
                  <Ionicons name="search" size={16} color={theme.onAccent} />
                  <Text style={styles.primaryBtnText}>Search Music</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>

      <SectionHeader title="Recently Played"
        actionLabel={recentTracks.length ? 'Clear' : undefined} onAction={clearRecentTracks} />
      {recentTracks.length === 0 ? (
        <EmptyState icon="time-outline" title="No recent tracks yet"
          text="Songs you play will appear here so you can scroll and replay them anytime." />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentStrip}>
          {recentTracks.map((track, i) => (
            <Pressable key={`${track.id}-${i}`}
              style={[styles.recentCard, currentTrack?.id === track.id && styles.recentCardActive]}
              onPress={() => playAndOpen(track, recentTracks)}>
              <Artwork track={track} size={118} />
              <Text style={styles.recentTitle} numberOfLines={1}>{track.title}</Text>
              <Text style={styles.recentArtist} numberOfLines={1}>{track.artist}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={{ marginTop: 24 }}>
        <SectionHeader title="Up Next"
          actionLabel={queue.length ? 'Clear' : undefined} onAction={clearQueue} />
      </View>
      {queue.length === 0 ? (
        <EmptyState icon="disc-outline" title="Your queue is empty"
          text="Play a song from Search to build your queue." />
      ) : queue.map((track, i) => (
        <TrackRow key={`${track.id}-${i}`} track={track}
          active={currentTrack?.id === track.id} onPress={() => playTrack(track)} />
      ))}
    </ScrollView>
  );

  /* ----- Search ----- */
  const renderSearch = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>Search</Text>
      <View style={styles.inputRow}>
        <View style={[styles.searchBar, styles.flex]}>
          <Ionicons name="search" size={18} color={theme.textSubtle} />
          <TextInput style={styles.searchInput} placeholder="Search tracks, artists, or albums..."
            placeholderTextColor={theme.textSubtle} value={searchQuery}
            onChangeText={setSearchQuery} onSubmitEditing={handleSearch} returnKeyType="search" />
          {!!searchQuery && (
            <Pressable onPress={clearSearch}>
              <Ionicons name="close-circle" size={18} color={theme.textSubtle} />
            </Pressable>
          )}
        </View>
        <Pressable style={styles.loadBtn} onPress={handleSearch} disabled={isSearching}>
          {isSearching
            ? <ActivityIndicator size="small" color={theme.onAccent} />
            : <Text style={styles.loadBtnText}>Go</Text>}
        </Pressable>
      </View>

      <View style={styles.chipRow}>
        {(['gateway', 'all'] as const).map(mode => {
          const selected = sourceFilter === mode;
          return (
            <Pressable key={mode} onPress={() => setSourceFilter(mode)}
              style={[styles.sourcePill, selected && styles.chipSelected]}>
              <Text style={[styles.sourcePillText, selected && { color: theme.accentBright }]}>
                {mode === 'gateway' ? 'Gateway' : 'All'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!!searchError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color={theme.red} />
          <Text style={styles.errorBannerText}>{searchError}</Text>
        </View>
      )}

      {isSearching ? (
        <View style={styles.emptyCard}>
          <ActivityIndicator size="small" color={theme.accent} />
          <Text style={styles.emptyText}>Searching gateway mirrors…</Text>
        </View>
      ) : visibleResults.length > 0 ? (
        visibleResults.map((track, i) => {
          const label = sourceLabel(track.sourceModuleId);
          return (
            <TrackRow key={`${track.id}-${i}`} track={track}
              active={currentTrack?.id === track.id}
              subtitle={label ? `${track.artist} • ${label}` : track.artist}
              onPress={() => playAndOpen(track, visibleResults)} />
          );
        })
      ) : (
        <EmptyState icon="radio-outline"
          title={hasSearched ? (searchResults.length ? 'No Gateway matches' : 'No songs found') : 'Search for music'}
          text={hasSearched
            ? (searchResults.length ? 'Switch to All to include Global Resolver results.'
              : 'Try a different song title or artist name.')
            : `Powered by ${activeModule?.moduleIdentity ?? 'Synthetiq Music Gateway'}. Type a song or artist above and press Go.`} />
      )}
    </ScrollView>
  );

  /* ----- Library ----- */
  const renderLibrary = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>Library</Text>
      <View style={styles.statGrid}>
        {[
          { value: likedIds.length, label: 'Liked' },
          { value: downloads.length, label: 'Downloads' },
          { value: playlists.length, label: 'Playlists' },
        ].map(s => (
          <View key={s.label} style={styles.statCard}>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitleSpaced}>Playlists</Text>
      <View style={styles.inputRow}>
        <TextInput style={[styles.sourceInput, styles.flex]} placeholder="New playlist name..."
          placeholderTextColor={theme.textSubtle} value={newPlaylistName}
          onChangeText={setNewPlaylistName} onSubmitEditing={handleCreatePlaylist} />
        <Pressable style={styles.loadBtn} onPress={handleCreatePlaylist}>
          <Text style={styles.loadBtnText}>Create</Text>
        </Pressable>
      </View>

      {playlists.length === 0 ? (
        <EmptyState icon="albums-outline" title="No playlists yet"
          text="Create a playlist above, then tap + in the player to add songs." />
      ) : playlists.map(pl => {
        const isOpen = expandedPlaylistId === pl.id;
        return (
          <View key={pl.id} style={styles.playlistCard}>
            <Pressable style={styles.playlistHeader}
              onPress={() => setExpandedPlaylistId(isOpen ? null : pl.id)}>
              <View style={styles.playlistIcon}>
                <Ionicons name="musical-notes" size={20} color={theme.accent} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.trackTitle} numberOfLines={1}>{pl.name}</Text>
                <Text style={styles.trackArtist}>
                  {pl.tracks.length} {pl.tracks.length === 1 ? 'track' : 'tracks'}
                </Text>
              </View>
              {pl.tracks.length > 0 && (
                <Pressable hitSlop={8} style={styles.smallIconBtn}
                  onPress={() => playAndOpen(pl.tracks[0], pl.tracks)}>
                  <Ionicons name="play" size={18} color={theme.accent} />
                </Pressable>
              )}
              <Pressable hitSlop={8} style={styles.smallIconBtn} onPress={() => deletePlaylist(pl.id)}>
                <Ionicons name="trash-outline" size={17} color={theme.textSubtle} />
              </Pressable>
            </Pressable>

            {isOpen && (
              <View style={styles.playlistBody}>
                {pl.tracks.length === 0 ? (
                  <Text style={styles.emptyText}>
                    No songs yet. Open a song in the player and tap + to add it here.
                  </Text>
                ) : pl.tracks.map((track, i) => (
                  <View key={`${track.id}-${i}`} style={styles.playlistTrackRow}>
                    <Pressable style={styles.flex} onPress={() => playAndOpen(track, pl.tracks)}>
                      <Text style={[styles.trackTitle, { fontSize: 13 }]} numberOfLines={1}>
                        {track.title} — {track.artist}
                      </Text>
                    </Pressable>
                    <Pressable hitSlop={8} onPress={() => removeTrackFromPlaylist(pl.id, track.id)}>
                      <Ionicons name="close-circle-outline" size={18} color={theme.textSubtle} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })}

      <Text style={styles.sectionTitleSpaced}>Downloads</Text>
      {downloads.length === 0 ? (
        <EmptyState icon="download-outline" title="No downloads yet"
          text="Tap the download icon inside the player to save songs for offline listening." />
      ) : downloads.map((track, i) => (
        <TrackRow key={`${track.id}-${i}`} track={track}
          active={currentTrack?.id === track.id}
          subtitle={`${track.artist} • Offline`}
          onPress={() => playAndOpen(track, downloads)}
          right={
            <Pressable hitSlop={8} onPress={() => removeDownload(track.id)}>
              <Ionicons name="trash-outline" size={18} color={theme.textSubtle} />
            </Pressable>
          } />
      ))}
    </ScrollView>
  );

  /* ----- Sources ----- */
  const renderSources = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>Sources</Text>
      <Text style={styles.pageSubtitle}>
        Paste any GitHub connector repository URL to fetch its catalogue.json.
      </Text>

      <View style={styles.connectedCard}>
        <View style={styles.heroHeader}>
          <View style={[styles.statusDot, { backgroundColor: catalogue ? theme.green : theme.amber }]} />
          <Text style={styles.heroEyebrow}>
            {catalogue ? 'CONNECTED REPOSITORY' : 'NO REPOSITORY LOADED'}
          </Text>
        </View>
        <Text style={styles.connectedTitle}>{catalogue?.repository ?? 'Zero Music Player'}</Text>
        <Text style={styles.heroSubtitle}>
          {activeModule
            ? `Active: ${activeModule.moduleIdentity} (v${activeModule.version}) — ${activeModule.presentation.purpose}`
            : 'Load a GitHub connector catalogue to activate your sources.'}
        </Text>
        <View style={styles.heroActions}>
          <Pressable style={styles.secondaryBtn} onPress={() => loadCatalogue(repoUrl)}>
            <Ionicons name="refresh" size={16} color={theme.text} />
            <Text style={styles.secondaryBtnText}>Sync</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.inputRow}>
        <TextInput style={[styles.sourceInput, styles.flex]}
          placeholder="https://github.com/owner/repo" placeholderTextColor={theme.textSubtle}
          value={urlInput} onChangeText={setUrlInput} autoCapitalize="none" autoCorrect={false} />
        <Pressable style={styles.loadBtn} onPress={() => loadCatalogue(urlInput)} disabled={isLoadingCatalogue}>
          {isLoadingCatalogue
            ? <ActivityIndicator size="small" color={theme.onAccent} />
            : <Text style={styles.loadBtnText}>Load</Text>}
        </Pressable>
      </View>

      {!!catalogueError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color={theme.red} />
          <Text style={styles.errorBannerText}>{catalogueError}</Text>
        </View>
      )}

      {!!catalogue && (
        <>
          <Text style={styles.sectionTitleSpaced}>Installable Modules ({catalogue.modules.length})</Text>
          {catalogue.modules.map(mod => (
            <ConnectorCard key={mod.moduleId} module={mod}
              isSelected={activeModule?.moduleId === mod.moduleId}
              onSelect={() => selectModule(mod.moduleId)} />
          ))}
          {catalogue.disabledModules.length > 0 && (
            <>
              <Text style={styles.sectionTitleSpaced}>
                Disabled / Audit Modules ({catalogue.disabledModules.length})
              </Text>
              {catalogue.disabledModules.map(mod => (
                <ConnectorCard key={mod.moduleId} module={mod}
                  isSelected={activeModule?.moduleId === mod.moduleId}
                  onSelect={() => selectModule(mod.moduleId)} />
              ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );

  const tabs = [
    { id: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
    { id: 'search', label: 'Search', icon: 'search-outline', activeIcon: 'search' },
    { id: 'library', label: 'Library', icon: 'library-outline', activeIcon: 'library' },
    { id: 'sources', label: 'Sources', icon: 'git-branch-outline', activeIcon: 'git-branch' },
  ] as const;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.appFrame}>
        <View style={styles.topBar}>
          <Text style={styles.brand}>ZERO</Text>
          <Pressable onPress={() => setTab('sources')} style={styles.sourcePill}>
            <View style={[styles.statusDotSmall,
              { backgroundColor: catalogue ? theme.green : theme.amber }]} />
            <Text style={styles.sourcePillText} numberOfLines={1}>
              {activeModule ? `v${activeModule.version}` : isLoadingCatalogue ? 'Syncing…' : 'No source'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.flex}>
          {tab === 'home' && renderHome()}
          {tab === 'search' && renderSearch()}
          {tab === 'library' && renderLibrary()}
          {tab === 'sources' && renderSources()}
        </View>

        <MiniPlayer onOpen={() => setPlayerOpen(true)} />

        <View style={styles.tabBarWrap}>
          <View style={styles.tabBar}>
            {tabs.map(item => {
              const active = tab === item.id;
              return (
                <Pressable key={item.id} onPress={() => setTab(item.id)}
                  style={[styles.tabItem, active && styles.tabItemActive]}>
                  <Ionicons name={active ? item.activeIcon : item.icon} size={20}
                    color={active ? theme.accentBright : theme.textSubtle} />
                  <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <NowPlayingModal visible={playerOpen} onClose={() => setPlayerOpen(false)} />
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <ZeroShell />
    </PlayerProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: theme.bg },
  appFrame: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', backgroundColor: theme.bg },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border,
  },
  brand: { color: theme.accent, fontSize: 21, fontWeight: '900', letterSpacing: 6 },
  sourcePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.surfaceGlass,
    borderWidth: 1, borderColor: theme.border, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: theme.radiusFull,
  },
  chipSelected: { borderColor: theme.accent, backgroundColor: theme.surfaceElevated },
  chipRow: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 12 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.accentBright },
  statusDotSmall: { width: 6, height: 6, borderRadius: 3 },
  sourcePillText: { color: theme.textMuted, fontSize: 12, fontWeight: '600' },
  scrollContent: { padding: 20, paddingBottom: 80 },
  heroCard: {
    backgroundColor: theme.surfaceElevated, borderRadius: theme.radiusLg, borderWidth: 1,
    borderColor: theme.borderStrong, padding: 18, marginBottom: 28,
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35, shadowRadius: 20, elevation: 8,
  },
  connectedCard: {
    backgroundColor: theme.surface, borderRadius: theme.radiusLg, borderWidth: 1,
    borderColor: theme.border, padding: 18, marginBottom: 16,
  },
  connectedTitle: { color: theme.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  nowPlayingRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  artwork: {
    borderRadius: theme.radiusMd, backgroundColor: theme.surface, borderWidth: 1,
    borderColor: theme.border, alignItems: 'center', justifyContent: 'center',
  },
  heroInfo: { flex: 1 },
  heroHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  heroEyebrow: { color: theme.accentBright, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  heroTitle: { color: theme.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.4 },
  heroSubtitle: { color: theme.textMuted, fontSize: 14, lineHeight: 19, marginTop: 2 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.accent,
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: theme.radiusFull,
  },
  primaryBtnText: { color: theme.onAccent, fontSize: 13, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.surfaceGlass,
    borderWidth: 1, borderColor: theme.borderStrong, paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: theme.radiusFull,
  },
  secondaryBtnText: { color: theme.text, fontSize: 13, fontWeight: '600' },
  recentStrip: { gap: 14, paddingRight: 8 },
  recentCard: {
    width: 140, backgroundColor: theme.surface, borderRadius: theme.radiusMd,
    borderWidth: 1, borderColor: theme.border, padding: 10, gap: 2,
  },
  recentCardActive: { borderColor: theme.accentBorder, backgroundColor: theme.surfaceElevated },
  recentTitle: { color: theme.text, fontSize: 14, fontWeight: '700', marginTop: 8 },
  recentArtist: { color: theme.textMuted, fontSize: 12 },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14,
  },
  sectionTitle: { color: theme.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  sectionTitleSpaced: {
    color: theme.text, fontSize: 17, fontWeight: '700', marginTop: 24, marginBottom: 12,
  },
  sectionAction: { color: theme.textSubtle, fontSize: 13, fontWeight: '600' },
  pageTitle: { color: theme.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, marginBottom: 8 },
  pageSubtitle: { color: theme.textMuted, fontSize: 14, marginBottom: 18, lineHeight: 20 },
  inputRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surfaceElevated,
    borderWidth: 1, borderColor: theme.border, borderRadius: theme.radiusFull,
    paddingHorizontal: 16, paddingVertical: 12,
  },
  searchInput: { flex: 1, color: theme.text, fontSize: 15 },
  sourceInput: {
    backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.border,
    borderRadius: theme.radiusFull, paddingHorizontal: 16, paddingVertical: 12,
    color: theme.text, fontSize: 14,
  },
  loadBtn: {
    backgroundColor: theme.accent, borderRadius: theme.radiusFull, paddingHorizontal: 22,
    justifyContent: 'center', alignItems: 'center',
  },
  loadBtnText: { color: theme.onAccent, fontSize: 14, fontWeight: '700' },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(244, 63, 94, 0.12)', borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.25)', borderRadius: theme.radiusMd,
    padding: 12, marginBottom: 14,
  },
  errorBannerText: { color: theme.red, fontSize: 13, flex: 1 },
  statGrid: { flexDirection: 'row', gap: 12, marginTop: 10, marginBottom: 8 },
  statCard: {
    flex: 1, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: theme.radiusMd, padding: 16,
  },
  statValue: { color: theme.text, fontSize: 28, fontWeight: '800' },
  statLabel: { color: theme.textMuted, fontSize: 12, fontWeight: '500', marginTop: 4 },
  emptyCard: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: theme.radiusLg, padding: 32, alignItems: 'center', gap: 8,
  },
  emptyTitle: { color: theme.text, fontSize: 16, fontWeight: '700' },
  emptyText: {
    color: theme.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19, maxWidth: 320,
  },
  trackRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10,
    paddingHorizontal: 10, borderRadius: theme.radiusMd, marginBottom: 4,
  },
  trackRowActive: { backgroundColor: theme.surfaceElevated },
  trackMeta: { flex: 1 },
  trackTitle: { color: theme.text, fontSize: 15, fontWeight: '600' },
  trackArtist: { color: theme.textMuted, fontSize: 13, marginTop: 2 },
  trackDuration: { color: theme.textSubtle, fontSize: 12, fontVariant: ['tabular-nums'] },
  tabBarWrap: { paddingHorizontal: 14, paddingTop: 2, paddingBottom: 10 },
  tabBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderWidth: 1, borderColor: theme.borderStrong, borderRadius: 24, padding: 5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45, shadowRadius: 20, elevation: 12,
  },
  tabItem: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 19,
  },
  tabItemActive: { backgroundColor: theme.accentSoft, borderWidth: 1, borderColor: theme.accentBorder },
  tabLabel: { color: theme.textSubtle, fontSize: 11, fontWeight: '600' },
  tabLabelActive: { color: theme.text, fontWeight: '700' },
  playlistCard: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: theme.radiusMd, marginBottom: 10, overflow: 'hidden',
  },
  playlistHeader: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  playlistIcon: {
    width: 44, height: 44, borderRadius: theme.radiusSm, backgroundColor: theme.surfaceElevated,
    alignItems: 'center', justifyContent: 'center',
  },
  playlistBody: {
    paddingHorizontal: 14, paddingBottom: 12, paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, gap: 8,
  },
  playlistTrackRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 10, paddingVertical: 6,
  },
  smallIconBtn: { padding: 6 },
});