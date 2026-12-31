import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ConnectorModule } from '../types/zero';
import { shortHash } from '../services/githubConnector';
import { theme } from '../theme';

interface Props {
  module: ConnectorModule;
  isSelected: boolean;
  onSelect: () => void;
}

export function ConnectorCard({ module, isSelected, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const isDisabled = module.availability === 'disabled';

  return (
    <View
      style={[
        styles.card,
        isSelected && styles.cardSelected,
        isDisabled && styles.cardDisabled,
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {module.moduleIdentity}
            </Text>
            <View
              style={[
                styles.badge,
                module.releaseTrack === 'staging'
                  ? styles.badgeAmber
                  : styles.badgeGreen,
              ]}
            >
              <Text style={styles.badgeText}>
                {isDisabled ? 'disabled' : module.releaseTrack}
              </Text>
            </View>
          </View>
          <Text style={styles.purpose}>{module.presentation.purpose}</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.meta}>v{module.version}</Text>
        <Text style={styles.metaDot}>•</Text>
        <Text style={styles.meta}>{module.presentation.language}</Text>
        <Text style={styles.metaDot}>•</Text>
        <Text style={styles.metaHash}>SHA {shortHash(module.sha256)}</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={onSelect}
          style={[
            styles.selectBtn,
            isSelected && styles.selectBtnActive,
          ]}
        >
          <Ionicons
            name={isSelected ? 'checkmark-circle' : 'radio-button-off'}
            size={16}
            color={isSelected ? theme.onAccent : theme.text}
          />
          <Text
            style={[
              styles.selectBtnText,
              isSelected && styles.selectBtnTextActive,
            ]}
          >
            {isSelected ? 'Active Source' : 'Use Source'}
          </Text>
        </Pressable>

        {module.changelog.length > 0 && (
          <Pressable
            onPress={() => setExpanded((v) => !v)}
            style={styles.detailsBtn}
          >
            <Text style={styles.detailsBtnText}>
              {expanded ? 'Hide notes' : `Notes (${module.changelog.length})`}
            </Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={theme.textMuted}
            />
          </Pressable>
        )}
      </View>

      {expanded && (
        <View style={styles.changelog}>
          {module.changelog.slice(0, 6).map((item, idx) => (
            <Text key={idx} style={styles.changelogItem}>
              • {item}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusMd,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 16,
    marginBottom: 12,
  },
  cardSelected: {
    borderColor: theme.accent,
    backgroundColor: theme.surfaceElevated,
  },
  cardDisabled: {
    opacity: 0.72,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleBlock: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  name: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radiusFull,
  },
  badgeAmber: {
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
  },
  badgeGreen: {
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
  },
  badgeText: {
    color: theme.text,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  purpose: {
    color: theme.textMuted,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 10,
    gap: 6,
  },
  meta: {
    color: theme.textSubtle,
    fontSize: 12,
  },
  metaDot: {
    color: theme.textSubtle,
    fontSize: 12,
  },
  metaHash: {
    color: theme.textSubtle,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radiusFull,
    borderWidth: 1,
    borderColor: theme.border,
  },
  selectBtnActive: {
    backgroundColor: theme.accent,
    borderColor: theme.accent,
  },
  selectBtnText: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '600',
  },
  selectBtnTextActive: {
    color: theme.onAccent,
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  detailsBtnText: {
    color: theme.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  changelog: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    gap: 6,
  },
  changelogItem: {
    color: theme.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
});
