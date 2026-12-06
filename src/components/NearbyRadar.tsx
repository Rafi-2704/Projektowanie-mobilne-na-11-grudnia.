import React, { useEffect, useRef } from 'react';

import {
  Animated,
  StyleSheet,
  View,
} from 'react-native';

export default function NearbyRadar() {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.5,
          duration: 1000,
          useNativeDriver: true,
        }),

        Animated.timing(scale, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [scale]);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.radar,
          {
            transform: [{ scale }],
            opacity: scale.interpolate({
              inputRange: [1, 1.5],
              outputRange: [0.8, 0.1],
            }),
          },
        ]}
      />

      <View style={styles.center} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },

  radar: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#22C55E',
  },

  center: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#16A34A',
  },
});