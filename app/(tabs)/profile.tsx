import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Header, Stat, colors } from '../../src/components/ui/EventScoutUI';
import { calculateLevel, XP_PER_LEVEL } from '../../src/domain/utils/levelCalculator';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePoiStore } from '../../src/store/usePoiStore';
export default function ProfileScreen() {
  const { pois, discoveredIds, savedIds, resetUserData } = usePoiStore();
  const { user, logout } = useAuthStore();
  // XP = sum of rewards of discovered POIs; the level rule lives in the domain (calculateLevel).
  const xp = pois
    .filter((p) => discoveredIds.includes(p.id))
    .reduce((sum, p) => sum + p.xpReward, 0);
  const level = calculateLevel(xp);
  const progress = ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100;
  const onLogout = async () => {
    await logout();
    resetUserData();
    router.replace('/login');
  };
  return (
    <Screen>
      <Header eyebrow="Twoje osiągnięcia" title="Profil" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={s.profile}>
          <View style={s.avatar}>
            <Text style={{ fontSize: 34 }}>🧭</Text>
          </View>
          <Text style={s.name}>{user?.login ?? 'Odkrywca'}</Text>
          <Text style={s.subtitle}>Każde miejsce ma swoją historię.</Text>
          <View style={s.levelRow}>
            <Text style={s.level}>POZIOM {level}</Text>
            <Text style={s.xp}>
              {xp} / {level * XP_PER_LEVEL} XP
            </Text>
          </View>
          <View style={s.track}>
            <View style={[s.fill, { width: `${progress}%` as `${number}%` }]} />
          </View>
          <Text style={s.progressText}>{level * XP_PER_LEVEL - xp} XP do kolejnego poziomu</Text>
        </View>
        <View style={s.stats}>
          <Stat value={String(discoveredIds.length)} label="Odkryte miejsca" />
          <Stat value={String(savedIds.length)} label="Zapisane" />
          <Stat value={String(xp)} label="Zdobyte XP" />
        </View>
        <Text style={s.heading}>Twoja aktywność</Text>
        <View style={s.info}>
          <Text style={s.infoTitle}>Wyrusz na kolejną wyprawę</Text>
          <Text style={s.infoBody}>
            Odkrywaj punkty na mapie, zapisuj ciekawe miejsca i zbieraj doświadczenie.
          </Text>
        </View>
        <Pressable style={s.logout} onPress={() => void onLogout()}>
          <Text style={s.logoutText}>Wyloguj się</Text>
        </Pressable>
        <Text style={s.footer}>EVENTSCOUT · ODKRYWAJ WIĘCEJ</Text>
      </ScrollView>
    </Screen>
  );
}
const s = StyleSheet.create({
  profile: { backgroundColor: '#17382F', borderRadius: 24, padding: 22, alignItems: 'center' },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#245744',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 22, fontWeight: '900', color: colors.text, marginTop: 12 },
  subtitle: { fontSize: 12, color: '#B3D0C2', marginTop: 5 },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 25 },
  level: { fontSize: 11, color: colors.green, fontWeight: '900', letterSpacing: 1 },
  xp: { fontSize: 11, color: colors.text, fontWeight: '700' },
  track: {
    height: 8,
    backgroundColor: '#315D4B',
    width: '100%',
    borderRadius: 8,
    marginTop: 9,
    overflow: 'hidden',
  },
  fill: { height: 8, backgroundColor: colors.green, borderRadius: 8 },
  progressText: { alignSelf: 'flex-end', fontSize: 10, color: '#B3D0C2', marginTop: 7 },
  stats: { flexDirection: 'row', gap: 9, marginTop: 14 },
  heading: { fontSize: 17, fontWeight: '900', color: colors.text, marginTop: 27, marginBottom: 12 },
  info: {
    backgroundColor: colors.panel,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 18,
    padding: 17,
  },
  infoTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  infoBody: { fontSize: 12, lineHeight: 19, color: colors.muted, marginTop: 7 },
  logout: {
    marginTop: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: '#FCA5A5', fontSize: 14, fontWeight: '800' },
  footer: {
    fontSize: 9,
    color: colors.muted,
    textAlign: 'center',
    letterSpacing: 2,
    marginVertical: 28,
  },
});
