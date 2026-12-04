import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadow } from '@/theme';

const SEGMENTS = 36;

export function SosButton({ onComplete, size = 196, label = '长按 2 秒呼救', sub = '紧急呼救' }: {
  onComplete: () => void; size?: number; label?: string; sub?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const timer = useRef<any>(null);
  const startedAt = useRef(0);
  const fired = useRef(false);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true })
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const stop = (reset = true) => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setHolding(false);
    if (reset) setProgress(0);
  };

  const start = () => {
    if (timer.current) return;
    fired.current = false;
    startedAt.current = Date.now();
    setHolding(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    timer.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - startedAt.current) / 2000);
      setProgress(p);
      if (p >= 1 && !fired.current) {
        fired.current = true;
        stop(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
        onComplete();
      }
    }, 50);
  };

  useEffect(() => () => stop(false), []);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.34, 0] });

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: size + 56, height: size + 56 }}>
      <Animated.View style={[styles.pulse, {
        width: size + 30, height: size + 30, borderRadius: (size + 30) / 2,
        transform: [{ scale: ringScale }], opacity: ringOpacity
      }]} />
      <View style={[styles.pulse2, { width: size + 12, height: size + 12, borderRadius: (size + 12) / 2 }]} />
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {Array.from({ length: SEGMENTS }).map((_, i) => {
          const on = progress > i / SEGMENTS;
          return (
            <View
              key={i}
              style={{
                position: 'absolute', width: size, height: size,
                transform: [{ rotate: `${(360 / SEGMENTS) * i}deg` }]
              }}
              pointerEvents="none"
            >
              <View style={{
                position: 'absolute', top: 2, left: size / 2 - 1.9, width: 3.8, height: 10, borderRadius: 2,
                backgroundColor: on ? colors.primary : 'rgba(200,16,46,0.14)'
              }} />
            </View>
          );
        })}
        <Pressable
          onPressIn={start}
          onPressOut={() => { if (!fired.current) stop(true); }}
          style={({ pressed }) => [{ width: size - 38, height: size - 38, borderRadius: (size - 38) / 2, transform: [{ scale: pressed ? 0.955 : 1 }] }]}
        >
          <LinearGradient
            colors={holding ? ['#A80D26', '#7E061B'] : ['#E11B36', '#B00C29']}
            start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }}
            style={[styles.inner, { borderRadius: (size - 38) / 2 }]}
          >
            <Ionicons name="call" size={30} color="#fff" />
            <Text style={styles.sub}>{sub}</Text>
            <Text style={styles.label}>{holding ? `${Math.max(0, 2 - progress * 2).toFixed(1)} 秒` : label}</Text>
            <View style={styles.holdTrack}>
              <View style={[styles.holdFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pulse: { position: 'absolute', backgroundColor: 'rgba(200,16,46,0.16)' },
  pulse2: { position: 'absolute', backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(200,16,46,0.10)', ...shadow.card },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center', ...shadow.float },
  sub: { color: 'rgba(255,255,255,0.86)', fontSize: 12, fontWeight: '700', marginTop: 8, letterSpacing: 2 },
  label: { color: '#fff', fontSize: 14.5, fontWeight: '900', marginTop: 4, letterSpacing: 0.4 },
  holdTrack: { width: 76, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.24)', overflow: 'hidden', marginTop: 10 },
  holdFill: { height: 4, borderRadius: 2, backgroundColor: '#fff' }
});
