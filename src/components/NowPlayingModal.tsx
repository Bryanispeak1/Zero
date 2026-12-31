import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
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
    toggleLike,
    togglePlayPause,
    seekTo,
    playNext,
    playPrevious,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();

  const progress =
    durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;
  const isLiked = currentTrack ? likedIds.includes(currentTrack.id) : false;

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

          {/* Track Meta */}
          <View style={styles.metaRow}>
            <View style={styles.metaText}>
              <Text style={styles.title} numberOfLines={1}>
                {currentTrack ? currentTrack.title : 'Ready to play'}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {currentTrack
                  ? currentTrack.artist
                  : 'Select a track or connect a source runtime'}
              </Text>
            </View>
            {currentTrack && (
              <Pressable
                onPress={() => toggleLike(currentTrack.id)}
                hitSlop={10}
              >
                <Ionicons
                  name={isLiked ? 'heart' : 'heart-outline'}
                  size={24}
                  color={isLiked ? theme.accent : theme.textMuted}
                />
              </Pressable>
            )}
          </View>

          {playbackError && (
            <View style={styles.errorBox}>
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={theme.amber}
              />
              <Text style={styles.errorText}>{playbackError}</Text>
            </View>
          )}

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
    marginVertical: 20,
  },
  artwork: {
    width: '100%',
    maxWidth: 320,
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
});
