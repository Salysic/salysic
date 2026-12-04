import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { colors, shadow } from '../theme';

const SEGMENTS = 48;

export function SosButton({
  onComplete,
  size = 192,
  title = '急救',
  hint = '长按 2 秒',
  foot = '自动定位 · 通知家人',
}: {
  onComplete: () => void;
  size?: number;
  title?: string;
  hint?: string;
  foot?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startAt = useRef(0);
  const fired = useRef(false);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const stop = (reset = true) => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setHolding(false);
    if (reset) setProgress(0);
  };

  useEffect(() => () => stop(false), []);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0] });

  return (
    <View style={{ width: size + 44, height: size + 44, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          styles.pulse,
          { width: size + 26, height: size + 26, borderRadius: (size + 26) / 2, transform: [{ scale }], opacity },
        ]}
      />
      {Array.from({ length: SEGMENTS }).map((_, i) => {
        const on = progress > i / SEGMENTS;
        return (
          <View
            key={i}
            style={{ position: 'absolute', width: size + 20, height: size + 20, transform: [{ rotate: `${360 / SEGMENTS * i}deg` }] }}
            pointerEvents="none"
          >
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: (size + 20) / 2 - 1.6,
                width: 3.2,
                height: 7,
                borderRadius: 2,
                backgroundColor: on ? '#fff' : 'rgba(255,255,255,0.18)',
              }}
            />
          </View>
        );
      })}
      <Pressable
        onPressIn={() => {
          if (timer.current) return;
          fired.current = false;
          startAt.current = Date.now();
          setHolding(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          timer.current = setInterval(() => {
            const p = Math.min(1, (Date.now() - startAt.current) / 2000);
            setProgress(p);
            if (p >= 1 && !fired.current) {
              fired.current = true;
              stop(false);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              onComplete();
            }
          }, 50);
        }}
        onPressOut={() => {
          if (!fired.current) stop(true);
        }}
        style={({ pressed }: any) => [
          { width: size, height: size, borderRadius: size / 2, transform: [{ scale: pressed || holding ? 0.96 : 1 }] },
          shadow.float,
        ]}
      >
        <LinearGradient
          colors={holding ? ['#D8364A', '#C8102E', '#8C0A20', '#6A0417'] : ['#F2566A', '#D8162F', '#A80D26', '#7E061B']}
          start={{ x: 0.32, y: 0.1 }}
          end={{ x: 0.78, y: 0.95 }}
          style={[styles.inner, { borderRadius: size / 2 }]}
        >
          <View style={styles.gloss} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>{holding ? `${Math.max(0, 2 - 2 * progress).toFixed(1)} 秒后呼救` : hint}</Text>
          <View style={styles.divider} />
          <Text style={styles.foot}>{foot}</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pulse: { position: 'absolute', backgroundColor: 'rgba(255,90,100,0.22)' },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  gloss: {
    position: 'absolute',
    top: 12,
    left: '16%',
    right: '16%',
    height: '34%',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  title: { color: '#fff', fontSize: 42, fontWeight: '800', letterSpacing: 4, textShadowColor: 'rgba(120,10,5,0.35)', textShadowRadius: 10 },
  hint: { color: 'rgba(255,255,255,0.92)', fontSize: 12, letterSpacing: 1, marginTop: 2 },
  divider: { width: 46, height: 1, backgroundColor: 'rgba(255,255,255,0.35)', marginVertical: 8 },
  foot: { color: 'rgba(255,255,255,0.86)', fontSize: 10, letterSpacing: 1.5 },
});
