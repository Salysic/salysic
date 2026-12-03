import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'pin' | 'van' | 'book' | 'user' | 'bell' | 'chevron'
  | 'shield' | 'heart' | 'phone' | 'spark' | 'clipboard' | 'pulse'
  | 'contacts' | 'health' | 'training' | 'quiz' | 'assistant' | 'logout';

export function Icon({ name, size = 22, color = '#141821', strokeWidth = 1.8 }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number;
}) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && (
        <>
          <Path d="M3.5 10.4 12 3.6l8.5 6.8V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z" {...p} />
        </>
      )}
      {name === 'pin' && (
        <>
          <Path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" {...p} />
          <Circle cx="12" cy="10" r="2.6" {...p} />
        </>
      )}
      {name === 'van' && (
        <>
          <Path d="M3 16V7a1 1 0 0 1 1-1h10v10" {...p} />
          <Path d="M14 9h4l3 4v3h-2" {...p} />
          <Circle cx="7.5" cy="17.5" r="1.8" {...p} />
          <Circle cx="17" cy="17.5" r="1.8" {...p} />
        </>
      )}
      {name === 'book' && (
        <>
          <Path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" {...p} />
          <Path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" {...p} />
        </>
      )}
      {name === 'user' && (
        <>
          <Circle cx="12" cy="8" r="3.6" {...p} />
          <Path d="M4.5 20.5c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4" {...p} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" {...p} />
          <Path d="M10 20.5a2 2 0 0 0 4 0" {...p} />
        </>
      )}
      {name === 'chevron' && <Path d="m9.5 5.5 6.5 6.5-6.5 6.5" {...p} />}
      {name === 'shield' && (
        <>
          <Path d="M12 3 5 6v5.5c0 4.3 3 7.3 7 9.5 4-2.2 7-5.2 7-9.5V6z" {...p} />
          <Path d="m9 12 2.2 2.2L15.5 10" {...p} />
        </>
      )}
      {name === 'heart' && (
        <Path d="M12 20.5s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 8.2a4.1 4.1 0 0 1 7.5 2.9c0 4.8-7.5 9.4-7.5 9.4z" {...p} />
      )}
      {name === 'phone' && (
        <Path d="M6.5 3.5h3l1.5 4-2 1.4a12 12 0 0 0 5.6 5.6l1.4-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" {...p} />
      )}
      {name === 'spark' && (
        <>
          <Path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9z" {...p} />
        </>
      )}
      {name === 'clipboard' && (
        <>
          <Rect x="5" y="5" width="14" height="16" rx="2.5" {...p} />
          <Path d="M9 5V3.8h6V5" {...p} />
          <Path d="M8.5 11h7M8.5 15h5" {...p} />
        </>
      )}
      {name === 'pulse' && <Path d="M2.5 12h4l2-5 3.2 10 2.2-5h7.6" {...p} />}
      {name === 'contacts' && (
        <>
          <Circle cx="9" cy="8" r="3" {...p} />
          <Path d="M3.5 19.5c1.1-3 3.3-4.5 5.5-4.5s4.4 1.5 5.5 4.5" {...p} />
          <Path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 15c2 .6 3.3 2.1 3.9 4.5" {...p} />
        </>
      )}
      {name === 'health' && (
        <>
          <Path d="M12 20.5s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 8.2a4.1 4.1 0 0 1 7.5 2.9c0 4.8-7.5 9.4-7.5 9.4z" {...p} />
          <Path d="M12 9v5M9.5 11.5h5" {...p} />
        </>
      )}
      {name === 'training' && (
        <>
          <Circle cx="12" cy="9" r="5" {...p} />
          <Path d="m8.5 13.5-1 7 4.5-2.4 4.5 2.4-1-7" {...p} />
        </>
      )}
      {name === 'quiz' && (
        <>
          <Rect x="4" y="4" width="16" height="16" rx="3" {...p} />
          <Path d="M8.5 9.5h7M8.5 13h7M8.5 16.5h4" {...p} />
        </>
      )}
      {name === 'assistant' && (
        <>
          <Path d="M4 5.5h16v10H9l-5 4z" {...p} />
          <Path d="M9 10.5h6M9 13h3.5" {...p} />
        </>
      )}
      {name === 'logout' && (
        <>
          <Path d="M14 4.5H6.5a1.5 1.5 0 0 0-1.5 1.5v12a1.5 1.5 0 0 0 1.5 1.5H14" {...p} />
          <Path d="M16 8.5 19.5 12 16 15.5M9.5 12h10" {...p} />
        </>
      )}
    </Svg>
  );
}

/* 品牌标记：方形深底 + 心电脉冲线 */
export function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x="1" y="1" width="46" height="46" rx="14" fill="#F04438" />
      <Path d="M8 25h7l3.5-8 5.5 16 3.5-8H40" stroke="#FFFFFF" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="38.5" cy="25" r="3" fill="#FFD6D2" />
    </Svg>
  );
}
