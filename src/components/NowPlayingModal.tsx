import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../services/githubConnector';
import { theme } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function NowPlayingModal({ visible, onClose }: Props) {
  const {
    currentTrack,
    activeModule,
    isPlaying,
    isBuffering,
    positionMs,
    durationMs,
    shuffle,
    repeatMode,
    playbackError,
    likedIds,
    playlists,
    downloads,
    downloadingIds,
    toggleLike,
    togglePlayPause,
    seekTo,
    playNext,
    playPrevious,
    toggleShuffle,
    cycleRepeat,
    downloadTrack,
    removeDownload,
    createPlaylist,
    addTrackToPlaylist,
  } = usePlayer();

  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const progress =
    durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;
  const isLiked = currentTrack ? likedIds.includes(currentTrack.id) : false;
  const isDownloaded = currentTrack
    ? downloads.some((d) => d.id === currentTrack.id)
    : false;
  const isDownloading = currentTrack
    ? downloadingIds.includes(currentTrack.id)
    : false;

  const handleCreateAndAdd = () => {
    if (!currentTrack) return;
    const name = newPlaylistName.trim();
    if (!name) return;
    const created = createPlaylist(name);
    addTrackToPlaylist(created.id, currentTrack);
    setNewPlaylistName('');
    setShowPlaylistPicker(false);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.inner}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={onClose} hitSlop={10} style={styles.headerBtn}>
              <Ionicons name="chevron-down" size={26} color={theme.text} />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text style={styles.headerLabel}>NOW PLAYING</Text>
              <Text style={styles.headerSource} numberOfLines={1}>
                {activeModule
                  ? `${activeModule.moduleIdentity} v${activeModule.version}`
                  : 'Zero Player'}
              </Text>
            </View>
            <View style={styles.headerBtn} />
          </View>

          {/* Artwork */}
          <View style={styles.artworkWrap}>
            {currentTrack?.artworkUrl ? (
              <Image
                source={{ uri: currentTrack.artworkUrl }}
                style={styles.artwork}
              />
            ) : (
              <View style={styles.artwork}>
                <Ionicons
                  name="musical-notes"
                  size={72}
                  color={theme.accent}
                />
              </View>
            )}
          </View>

          {/* Track Meta + Quick Actions */}
          <View style={styles.metaRow}>
            <View style={styles.metaText}>
              <Text style={styles.title} numberOfLines={1}>
                {currentTrack ? currentTrack.title : 'Ready to play'}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {currentTrack
                  ? currentTrack.artist
                  : 'Select a track from Search'}
              </Text>
            </View>
            {currentTrack && (
              <View style={styles.quickActions}>
                <Pressable
                  onPress={() => {
                    if (isDownloading) return;
                    if (isDownloaded) removeDownload(currentTrack.id);
                    else downloadTrack(currentTrack);
                  }}
                  hitSlop={8}
                >
                  {isDownloading ? (
                    <ActivityIndicator size="small" color={theme.accent} />
                  ) : (
                    <Ionicons
                      name={
                        isDownloaded
                          ? 'checkmark-circle'
                          : 'download-outline'
                      }
                      size={23}
                      color={isDownloaded ? theme.green : theme.textMuted}
                    />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => setShowPlaylistPicker((v) => !v)}
                  hitSlop={8}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={24}
                    color={
                      showPlaylistPicker ? theme.accent : theme.textMuted
                    }
                  />
                </Pressable>
                <Pressable
                  onPress={() => toggleLike(currentTrack.id)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={isLiked ? 'heart' : 'heart-outline'}
                    size={24}
                    color={isLiked ? theme.accent : theme.textMuted}
                  />
                </Pressable>
              </View>
            )}
          </View>

          {/* Inline Playlist Picker */}
          {showPlaylistPicker && currentTrack && (
            <View style={styles.pickerBox}>
              <Text style={styles.pickerTitle}>Add to Playlist</Text>
              <View style={styles.pickerCreateRow}>
                <TextInput
                  style={styles.pickerInput}
                  placeholder="New playlist name..."
                  placeholderTextColor={theme.textSubtle}
                  value={newPlaylistName}
                  onChangeText={setNewPlaylistName}
                  onSubmitEditing={handleCreateAndAdd}
                />
                <Pressable
                  style={styles.pickerCreateBtn}
                  onPress={handleCreateAndAdd}
                >
                  <Text style={styles.pickerCreateText}>Create</Text>
                </Pressable>
              </View>
              {playlists.length > 0 && (
                <ScrollView style={{ maxHeight: 120 }}>
                  {playlists.map((pl) => {
                    const alreadyIn = pl.tracks.some(
                      (t) => t.id === currentTrack.id
                    );
                    return (
                      <Pressable
                        key={pl.id}
                        style={styles.pickerItem}
                        onPress={() => {
                          if (!alreadyIn) {
                            addTrackToPlaylist(pl.id, currentTrack);
                          }
                          setShowPlaylistPicker(false);
                        }}
                      >
                        <Text style={styles.pickerItemName} numberOfLines={1}>
                          {pl.name}
                        </Text>
                        <Ionicons
                          name={
                            alreadyIn
                              ? 'checkmark-circle'
                              : 'add-outline'
                          }
                          size={18}
                          color={alreadyIn ? theme.green : theme.textMuted}
                        />
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}

             {playbackError && (
        <View style={styles.errorBox}>
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={theme.amber}
          />
          <Text style={styles.errorText}>{playbackError}</Text>
          <Pressable
            onPress={playNext}
            hitSlop={8}
            style={styles.nextErrorBtn}
          >
            <Text style={styles.nextErrorBtnText}>Next Track</Text>
          </Pressable>
        </View>
      )}

      {/* Artwork */}
      <View style={styles.artworkWrap}>
        <View style={styles.artworkShadow}>
          {currentTrack?.artworkUrl ? (
            <Image
              source={{ uri: currentTrack.artworkUrl }}
              style={styles.artwork}
            />
          ) : (
            <View style={styles.artwork}>
              <Ionicons
                name="musical-notes"
                size={72}
                color={theme.accent}
              />
            </View>
          )}
        </View>
      </View>

          {/* Seek Bar */}
          <View style={styles.seekSection}>
            <Pressable
              style={styles.seekTrack}
              onPress={(e) => {
                if (durationMs <= 0) return;
                const x = e.nativeEvent.locationX;
                const ratio = Math.min(1, Math.max(0, x / 320));
                seekTo(ratio * durationMs);
              }}
            >
              <View
                style={[styles.seekFill, { width: `${progress * 100}%` }]}
              />
              <View
                style={[styles.seekThumb, { left: `${progress * 100}%` }]}
              />
            </Pressable>
            <View style={styles.timeRow}>
              <Text style={styles.time}>{formatDuration(positionMs)}</Text>
              <Text style={styles.time}>{formatDuration(durationMs)}</Text>
            </View>
          </View>

          {/* Transport Controls */}
          <View style={styles.controls}>
            <Pressable onPress={toggleShuffle} hitSlop={10}>
              <Ionicons
                name="shuffle"
                size={22}
                color={shuffle ? theme.accent : theme.textSubtle}
              />
            </Pressable>

            <Pressable onPress={playPrevious} hitSlop={10}>
              <Ionicons
                name="play-skip-back"
                size={30}
                color={theme.text}
              />
            </Pressable>

            <Pressable onPress={togglePlayPause} style={styles.playBtn}>
              <Ionicons
                name={isBuffering ? 'hourglass' : isPlaying ? 'pause' : 'play'}
                size={32}
                color={theme.onAccent}
              />
            </Pressable>

            <Pressable onPress={playNext} hitSlop={10}>
              <Ionicons
                name="play-skip-forward"
                size={30}
                color={theme.text}
              />
            </Pressable>

            <Pressable onPress={cycleRepeat} hitSlop={10}>
              <Ionicons
                name={repeatMode === 'one' ? 'repeat' : 'repeat-outline'}
                size={22}
                color={repeatMode !== 'off' ? theme.accent : theme.textSubtle}
              />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
    justifyContent: 'space-between',
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerLabel: {
    color: theme.textSubtle,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  headerSource: {
    color: theme.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  artworkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  artwork: {
    width: '100%',
    maxWidth: 300,
    aspectRatio: 1,
    borderRadius: theme.radiusLg,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaText: {
    flex: 1,
  },
  quickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  title: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
  },
  artist: {
    color: theme.textMuted,
    fontSize: 15,
    marginTop: 4,
  },
  pickerBox: {
    marginTop: 12,
    backgroundColor: theme.surfaceElevated,
    borderRadius: theme.radiusMd,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 12,
  },
  pickerTitle: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  pickerCreateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  pickerInput: {
    flex: 1,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: theme.radiusSm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    color: theme.text,
    fontSize: 13,
  },
  pickerCreateBtn: {
    backgroundColor: theme.accent,
    borderRadius: theme.radiusSm,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  pickerCreateText: {
    color: theme.onAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  pickerItemName: {
    color: theme.text,
    fontSize: 13,
    flex: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderRadius: theme.radiusSm,
    padding: 10,
    marginTop: 12,
  },
  errorText: {
    color: theme.amber,
    fontSize: 12,
    flex: 1,
  },
  seekSection: {
    marginTop: 20,
  },
  seekTrack: {
    height: 4,
    backgroundColor: theme.border,
    borderRadius: 2,
    justifyContent: 'center',
    position: 'relative',
  },
  seekFill: {
    height: 4,
    backgroundColor: theme.accent,
    borderRadius: 2,
  },
  seekThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.accent,
    marginLeft: -6,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  time: {
    color: theme.textSubtle,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingHorizontal: 8,
  },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  artworkShadow: {
    borderRadius: 24,
    backgroundColor: '#121216',
    shadowColor: '#E50914',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 16,
  },
  artwork: {
    width: 280,
    height: 280,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.28)',
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  nextErrorBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.55)',
  },
  nextErrorBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
