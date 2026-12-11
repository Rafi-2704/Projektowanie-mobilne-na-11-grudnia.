import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { POI, POICategory } from '../../domain/entities/POI';
import { HIDDEN_POI_NAME, REVEAL_RADIUS_METERS } from '../../domain/utils/fogOfWar';

export const colors = {
  bg: '#07111F',
  panel: '#101F31',
  panel2: '#172A40',
  text: '#F4F7FB',
  muted: '#91A3B8',
  green: '#8BE0B0',
  line: '#26394D',
  orange: '#FFB86B',
};
const CATEGORY_LABELS: Record<POICategory, string> = {
  MONUMENT: 'Zabytek',
  HISTORICAL: 'Historia',
  VIEWPOINT: 'Widok',
  NATURE: 'Natura',
  TOURISM: 'Atrakcja',
};

export function categoryLabel(category: POICategory): string {
  return CATEGORY_LABELS[category];
}

/** Screen container that keeps content below the system status bar. */
export function Screen({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.screen, { paddingTop: insets.top + 14 }]}>{children}</View>;
}
export function Header({
  eyebrow,
  title,
  right,
}: {
  eyebrow?: string;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View>
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>}
        <Text style={styles.title}>{title}</Text>
      </View>
      {right}
    </View>
  );
}
export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}
export const POICard = memo(function POICard({
  poi,
  saved,
  discovered,
  revealed,
  distanceLabel,
  onPress,
  onSave,
}: {
  poi: POI;
  saved: boolean;
  discovered: boolean;
  /** false = covered by the fog of war: name and description stay hidden. */
  revealed: boolean;
  distanceLabel: string | null;
  onPress: () => void;
  onSave: () => void;
}) {
  const status = discovered
    ? '✓ Odkryte'
    : `• ${distanceLabel ? `${distanceLabel} · ` : ''}czeka na odkrycie`;
  return (
    <Pressable onPress={onPress} style={styles.poiCard}>
      <View style={styles.poiIcon}>
        <Text style={{ fontSize: 25 }}>
          {!revealed
            ? '🌫️'
            : poi.category === 'NATURE'
              ? '🌿'
              : poi.category === 'VIEWPOINT'
                ? '🌅'
                : '🏛️'}
        </Text>
      </View>
      <View style={styles.poiInfo}>
        <Text style={styles.category}>
          {categoryLabel(poi.category)} · {poi.xpReward} XP
        </Text>
        <Text style={styles.poiName} numberOfLines={2}>
          {revealed ? poi.name : HIDDEN_POI_NAME}
        </Text>
        <Text style={styles.poiDesc} numberOfLines={2}>
          {revealed
            ? poi.description
            : `Podejdź na ${REVEAL_RADIUS_METERS} m, aby odkryć szczegóły.`}
        </Text>
        <Text style={[styles.status, discovered && styles.statusDone]}>{status}</Text>
      </View>
      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          onSave();
        }}
        hitSlop={10}
        style={styles.save}
      >
        <Text style={{ fontSize: 22, color: saved ? colors.green : colors.muted }}>
          {saved ? '♥' : '♡'}
        </Text>
      </Pressable>
    </Pressable>
  );
});
export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    color: colors.green,
    marginBottom: 7,
  },
  title: { fontSize: 29, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 30,
    backgroundColor: colors.panel2,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipActive: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  chipTextActive: { color: '#092016' },
  poiCard: {
    flexDirection: 'row',
    backgroundColor: colors.panel,
    borderRadius: 18,
    padding: 13,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'flex-start',
  },
  poiIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: colors.panel2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  poiInfo: { flex: 1 },
  category: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.green,
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  poiName: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 5 },
  poiDesc: { fontSize: 12, lineHeight: 17, color: colors.muted },
  status: { fontSize: 10, color: colors.orange, marginTop: 8, fontWeight: '700' },
  statusDone: { color: colors.green },
  save: { paddingHorizontal: 5, paddingTop: 2 },
  stat: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.line,
  },
  statValue: { fontSize: 23, fontWeight: '900', color: colors.green },
  statLabel: { fontSize: 11, color: colors.muted, marginTop: 4 },
});
