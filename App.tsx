import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { PlayerProvider, usePlayer } from './src/context/PlayerContext';
import { ConnectorCard } from './src/components/ConnectorCard';
import { MiniPlayer } from './src/components/MiniPlayer';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { DEFAULT_CONNECTOR_REPO, formatDuration } from './src/services/githubConnector';
import { searchGatewayMusic } from './src/services/musicGateway';
import { TabId, Track } from './src/types/zero';
import { theme } from './src/theme';

function ZeroShell() {
  const {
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
    playTrack,
    clearQueue,
  } = usePlayer();

  const [tab, setTab] = useState<TabId>('home');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(repoUrl || DEFAULT_CONNECTOR_REPO);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleLoadRepo = () => {
    loadCatalogue(urlInput);
  };

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    setSearchError(null);
    setHasSearched(true);
    try {
      const results = await searchGatewayMusic(q);
      setSearchResults(results);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to search right now.'
      );
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const renderHome = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View style={styles.statusDot} />
          <Text style={styles.heroEyebrow}>
            {catalogue ? 'CONNECTED REPOSITORY' : 'CONNECTOR FRAME'}
          </Text>
        </View>
        <Text style={styles.heroTitle}>
          {catalogue ? catalogue.repository : 'Zero Music Player'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {activeModule
            ? `Active: ${activeModule.moduleIdentity} (v${activeModule.version}) — ${activeModule.presentation.purpose}`
            : 'Load a GitHub connector catalogue to activate your sources.'}
        </Text>
        <View style={styles.heroActions}>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => setTab('sources')}
          >
            <Ionicons name="git-branch-outline" size={16} color={theme.bg} />
            <Text style={styles.primaryBtnText}>Manage Sources</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => loadCatalogue(repoUrl)}
          >
            <Ionicons name="refresh" size={16} color={theme.text} />
            <Text style={styles.secondaryBtnText}>Sync</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Up Next</Text>
        {queue.length > 0 && (
          <Pressable onPress={clearQueue}>
            <Text style={styles.sectionAction}>Clear</Text>
          </Pressable>
        )}
      </View>

      {queue.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons
            name="disc-outline"
            size={32}
            color={theme.textSubtle}
          />
          <Text style={styles.emptyTitle}>Your queue is empty</Text>
          <Text style={styles.emptyText}>
            Connect your module runtime to resolve and queue tracks inside Zero.
          </Text>
        </View>
      ) : (
        queue.map((track) => {
          const active = currentTrack?.id === track.id;
          return (
            <Pressable
              key={track.id}
              style={[styles.trackRow, active && styles.trackRowActive]}
              onPress={() => playTrack(track)}
            >
              <View style={styles.trackIcon}>
                <Ionicons
                  name={active ? 'volume-high' : 'musical-note'}
                  size={18}
                  color={active ? theme.accent : theme.textMuted}
                />
              </View>
              <View style={styles.trackMeta}>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {track.artist}
                </Text>
              </View>
              <Text style={styles.trackDuration}>
                {formatDuration(track.durationMs)}
              </Text>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );

  const renderSearch = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>Search</Text>
      <View style={styles.sourceInputRow}>
        <View style={[styles.searchBar, { flex: 1, marginTop: 0, marginBottom: 0 }]}>
          <Ionicons name="search" size={18} color={theme.textSubtle} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search tracks, artists, or albums..."
            placeholderTextColor={theme.textSubtle}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setSearchResults([]);
                setSearchError(null);
                setHasSearched(false);
              }}
            >
              <Ionicons name="close-circle" size={18} color={theme.textSubtle} />
            </Pressable>
          )}
        </View>
        <Pressable
          style={styles.loadBtn}
          onPress={handleSearch}
          disabled={isSearching}
        >
          {isSearching ? (
            <ActivityIndicator size="small" color={theme.bg} />
          ) : (
            <Text style={styles.loadBtnText}>Go</Text>
          )}
        </Pressable>
      </View>

      {searchError && (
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
      ) : searchResults.length > 0 ? (
        searchResults.map((track) => {
          const active = currentTrack?.id === track.id;
          return (
            <Pressable
              key={track.id}
              style={[styles.trackRow, active && styles.trackRowActive]}
              onPress={() => {
                playTrack(track, searchResults);
                setPlayerOpen(true);
              }}
            >
              {track.artworkUrl ? (
                <Image
                  source={{ uri: track.artworkUrl }}
                  style={styles.trackIcon}
                />
              ) : (
                <View style={styles.trackIcon}>
                  <Ionicons
                    name={active ? 'volume-high' : 'musical-note'}
                    size={18}
                    color={active ? theme.accent : theme.textMuted}
                  />
                </View>
              )}
              <View style={styles.trackMeta}>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {track.artist}
                </Text>
              </View>
              <Text style={styles.trackDuration}>
                {formatDuration(track.durationMs)}
              </Text>
            </Pressable>
          );
        })
      ) : (
        <View style={styles.emptyCard}>
          <Ionicons name="radio-outline" size={32} color={theme.textSubtle} />
          <Text style={styles.emptyTitle}>
            {hasSearched ? 'No songs found' : 'Search for music'}
          </Text>
          <Text style={styles.emptyText}>
            {hasSearched
              ? 'Try a different song title or artist name.'
              : `Powered by ${activeModule ? activeModule.moduleIdentity : 'Synthetiq Music Gateway'}. Type a song or artist above and press Go.`}
          </Text>
        </View>
      )}
    </ScrollView>
  );

  const renderLibrary = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>Library</Text>
      <View style={styles.statGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{likedIds.length}</Text>
          <Text style={styles.statLabel}>Liked Tracks</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{queue.length}</Text>
          <Text style={styles.statLabel}>In Queue</Text>
        </View>
      </View>

      <View style={styles.emptyCard}>
        <Ionicons name="heart-outline" size={32} color={theme.textSubtle} />
        <Text style={styles.emptyTitle}>No saved tracks yet</Text>
        <Text style={styles.emptyText}>
          Tracks you like in the player will be saved here locally on web and
          mobile.
        </Text>
      </View>
    </ScrollView>
  );

  const renderSources = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>Sources</Text>
      <Text style={styles.pageSubtitle}>
        Paste any GitHub connector repository URL to fetch its `catalogue.json`.
      </Text>

      <View style={styles.sourceInputRow}>
        <TextInput
          style={styles.sourceInput}
          placeholder="https://github.com/owner/repo"
          placeholderTextColor={theme.textSubtle}
          value={urlInput}
          onChangeText={setUrlInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable
          style={styles.loadBtn}
          onPress={handleLoadRepo}
          disabled={isLoadingCatalogue}
        >
          {isLoadingCatalogue ? (
            <ActivityIndicator size="small" color={theme.bg} />
          ) : (
            <Text style={styles.loadBtnText}>Load</Text>
          )}
        </Pressable>
      </View>

      {catalogueError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color={theme.red} />
          <Text style={styles.errorBannerText}>{catalogueError}</Text>
        </View>
      )}

      {catalogue && (
        <>
          <Text style={styles.sectionTitleSpaced}>
            Installable Modules ({catalogue.modules.length})
          </Text>
          {catalogue.modules.map((mod) => (
            <ConnectorCard
              key={mod.moduleId}
              module={mod}
              isSelected={activeModule?.moduleId === mod.moduleId}
              onSelect={() => selectModule(mod.moduleId)}
            />
          ))}

          {catalogue.disabledModules.length > 0 && (
            <>
              <Text style={styles.sectionTitleSpaced}>
                Disabled / Audit Modules ({catalogue.disabledModules.length})
              </Text>
              {catalogue.disabledModules.map((mod) => (
                <ConnectorCard
                  key={mod.moduleId}
                  module={mod}
                  isSelected={activeModule?.moduleId === mod.moduleId}
                  onSelect={() => selectModule(mod.moduleId)}
                />
              ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.appFrame}>
        {/* Top Header */}
        <View style={styles.topBar}>
          <Text style={styles.brand}>ZERO</Text>
          <Pressable
            onPress={() => setTab('sources')}
            style={styles.sourcePill}
          >
            <View
              style={[
                styles.statusDotSmall,
                {
                  backgroundColor: catalogue ? theme.green : theme.amber,
                },
              ]}
            />
            <Text style={styles.sourcePillText} numberOfLines={1}>
              {activeModule
                ? `v${activeModule.version}`
                : isLoadingCatalogue
                  ? 'Syncing…'
                  : 'No source'}
            </Text>
          </Pressable>
        </View>

        {/* Main View */}
        <View style={styles.main}>
          {tab === 'home' && renderHome()}
          {tab === 'search' && renderSearch()}
          {tab === 'library' && renderLibrary()}
          {tab === 'sources' && renderSources()}
        </View>

        {/* Persistent Mini Player */}
        <MiniPlayer onOpen={() => setPlayerOpen(true)} />

        {/* Bottom Navigation */}
        <View style={styles.tabBar}>
          {(
            [
              { id: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
              { id: 'search', label: 'Search', icon: 'search-outline', activeIcon: 'search' },
              { id: 'library', label: 'Library', icon: 'library-outline', activeIcon: 'library' },
              { id: 'sources', label: 'Sources', icon: 'git-branch-outline', activeIcon: 'git-branch' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                style={styles.tabItem}
                onPress={() => setTab(item.id)}
              >
                <Ionicons
                  name={active ? item.activeIcon : item.icon}
                  size={22}
                  color={active ? theme.accent : theme.textSubtle}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    active && styles.tabLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <NowPlayingModal
        visible={playerOpen}
        onClose={() => setPlayerOpen(false)}
      />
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
  safeArea: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    backgroundColor: theme.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  brand: {
    color: theme.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 4,
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radiusFull,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.green,
  },
  statusDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  sourcePillText: {
    color: theme.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  main: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusLg,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 20,
    marginBottom: 24,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  heroEyebrow: {
    color: theme.textSubtle,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
  },
  heroSubtitle: {
    color: theme.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: theme.radiusFull,
  },
  primaryBtnText: {
    color: theme.bg,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: theme.radiusFull,
  },
  secondaryBtnText: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionTitleSpaced: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 10,
  },
  sectionAction: {
    color: theme.textMuted,
    fontSize: 13,
  },
  pageTitle: {
    color: theme.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 6,
  },
  pageSubtitle: {
    color: theme.textMuted,
    fontSize: 13,
    marginBottom: 16,
    lineHeight: 18,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: theme.radiusMd,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    color: theme.text,
    fontSize: 15,
  },
  sourceInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  sourceInput: {
    flex: 1,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: theme.radiusMd,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.text,
    fontSize: 13,
  },
  loadBtn: {
    backgroundColor: theme.accent,
    borderRadius: theme.radiusMd,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadBtnText: {
    color: theme.bg,
    fontSize: 14,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
    borderRadius: theme.radiusSm,
    padding: 12,
    marginBottom: 12,
  },
  errorBannerText: {
    color: theme.red,
    fontSize: 13,
    flex: 1,
  },
  statGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: theme.radiusMd,
    padding: 16,
  },
  statValue: {
    color: theme.text,
    fontSize: 26,
    fontWeight: '700',
  },
  statLabel: {
    color: theme.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  emptyCard: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: theme.radiusMd,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '600',
  },
  emptyText: {
    color: theme.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 340,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: theme.radiusMd,
    marginBottom: 6,
  },
  trackRowActive: {
    backgroundColor: theme.surfaceElevated,
  },
  trackIcon: {
    width: 38,
    height: 38,
    borderRadius: theme.radiusSm,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackMeta: {
    flex: 1,
  },
  trackTitle: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '600',
  },
  trackArtist: {
    color: theme.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  trackDuration: {
    color: theme.textSubtle,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  tabLabel: {
    color: theme.textSubtle,
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: theme.accent,
  },
});
