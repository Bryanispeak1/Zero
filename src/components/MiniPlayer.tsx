import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { theme } from '../theme';

interface Props {
  onOpen: () => void;
}

export function MiniPlayer({ onOpen }: Props) {
  const {
    currentTrack,
    isPlaying,
    positionMs,
    durationMs,
    togglePlayPause,
    playNext,
  } = usePlayer();

  const progress =
    durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;

  return (
    <Pressable onPress={onOpen} style={styles.container}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.content}>
        {currentTrack?.artworkUrl ? (
          <Image
            source={{ uri: currentTrack.artworkUrl }}
            style={styles.artwork}
          />
        ) : (
          <View style={styles.artwork}>
            <Ionicons name="musical-notes" size={18} color={theme.accent} />
          </View>
        )}

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>
            {currentTrack ? currentTrack.title : 'Nothing playing'}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {currentTrack
              ? currentTrack.artist
              : 'Tap to open Zero player controls'}
          </Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            style={styles.iconBtn}
            hitSlop={8}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={22}
              color={theme.text}
            />
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              playNext();
            }}
            style={styles.iconBtn}
            hitSlop={8}
          >
            <Ionicons name="play-skip-forward" size={20} color={theme.text} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.surfaceElevated,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.borderStrong,
  },
  progressTrack: {
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    width: '100%',
  },
  progressFill: {
    height: 2,
    backgroundColor: theme.accentBright,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  artwork: {
    width: 44,
    height: 44,
    borderRadius: theme.radiusSm,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
  },
  title: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  artist: {
    color: theme.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    padding: 8,
  },
});