import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { brand, colors } from '@/theme';

const LOGO = require('@/assets/images/icon.png');

export function BrandMark({ size = 44, ring = false }: { size?: number; ring?: boolean }) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size / 2 }, ring && styles.ring]}>
      <Image source={LOGO} style={{ width: size - (ring ? 5 : 0), height: size - (ring ? 5 : 0) }} resizeMode="contain" />
    </View>
  );
}

export function BrandLockup({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <BrandMark size={compact ? 34 : 44} ring={light} />
      <View>
        <Text style={{ fontSize: compact ? 15 : 19, fontWeight: '900', color: light ? '#fff' : colors.ink, letterSpacing: 1 }}>{brand.name}</Text>
        <Text style={{ fontSize: compact ? 8.5 : 9.5, color: light ? 'rgba(255,255,255,0.72)' : colors.faint, letterSpacing: 1.1, marginTop: 2 }}>{brand.slogan}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ring: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' }
});
