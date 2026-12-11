import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

type Props = { distance?: number | null; targetName?: string | null };

/** Radar pulse is native-driver animated; ring intensity/scale reflects nearest POI distance. */
export default function NearbyRadar({ distance = null, targetName = null }: Props) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.55] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0.02] });
  const nearby = distance !== null && distance <= 25;
  return (
    <View
      style={styles.wrap}
      accessibilityLabel={
        distance == null
          ? 'Radar oczekuje na lokalizację'
          : `Najbliższy punkt ${Math.round(distance)} metrów`
      }
    >
      <View style={styles.radar}>
        <Animated.View
          style={[
            styles.ring,
            { transform: [{ scale }], opacity, borderColor: nearby ? '#FACC15' : '#22C55E' },
          ]}
        />
        <View style={[styles.center, nearby && styles.centerNearby]} />
      </View>
      <Text style={styles.distance}>
        {distance == null
          ? 'GPS'
          : distance < 1000
            ? `${Math.round(distance)} m`
            : `${(distance / 1000).toFixed(1)} km`}
      </Text>
      <Text numberOfLines={1} style={styles.target}>
        {targetName ?? 'Szukam POI…'}
      </Text>
      {nearby ? <Text style={styles.unlock}>W ZASIĘGU ODKRYCIA</Text> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { width: 124, alignItems: 'center', justifyContent: 'center' },
  radar: { width: 92, height: 92, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    backgroundColor: '#22C55E22',
  },
  center: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#22C55E',
    borderWidth: 3,
    borderColor: '#D1FAE5',
  },
  centerNearby: { backgroundColor: '#FACC15', borderColor: '#FEF3C7' },
  distance: { color: '#F4FFF8', fontWeight: '900', fontSize: 13, marginTop: 4 },
  target: { color: '#B3D0C2', fontSize: 9, marginTop: 3, maxWidth: 116 },
  unlock: { color: '#FDE68A', fontSize: 8, fontWeight: '900', marginTop: 3, letterSpacing: 0.5 },
});
