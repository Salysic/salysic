import React from 'react';
import { Image, Text, View } from 'react-native';
import { colors, brand } from '../theme';

const LOGO = require('../assets/images/icon.png');

export function BrandMark({ size = 44, ring = false }: { size?: number; ring?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        ...(ring ? { borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' } : null),
      }}
    >
      <Image source={LOGO} style={{ width: size - (ring ? 5 : 0), height: size - (ring ? 5 : 0) }} resizeMode="contain" />
    </View>
  );
}

export function BrandLockup({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <BrandMark size={compact ? 32 : 42} ring={light} />
      <View>
        <Text
          style={{
            fontSize: compact ? 15 : 18,
            fontWeight: '800',
            color: light ? '#fff' : colors.ink,
            letterSpacing: 1,
          }}
        >
          {brand.name}
        </Text>
        <Text
          style={{
            fontSize: compact ? 8 : 9,
            color: light ? 'rgba(255,255,255,0.72)' : colors.faint,
            letterSpacing: 1.2,
            marginTop: 2,
          }}
        >
          {brand.slogan}
        </Text>
      </View>
    </View>
  );
}
