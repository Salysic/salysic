// 救在身边 · 视觉主题
// 设计方向：急救红 + 纯白卡片 + 浅灰底，强调“关键时刻一眼可辨”的紧急感与可信度。
export const palette = {
  primary: '#F04438',
  primaryDeep: '#C8231C',
  primarySoft: '#FEE9E7',
  danger: '#E0241D',
  dangerSoft: '#FDE8E6',
  success: '#12B76A',
  successSoft: '#E7F8EF',
  warning: '#F79009',
  warningSoft: '#FEF3E2',
  accent: '#F04438',
  ink: '#141821',
  text: '#1F2430',
  muted: '#7C8494',
  border: '#EDEFF3',
  bg: '#F3F4F7',
  card: '#FFFFFF',
  night: '#0B0E14',
  nightSoft: '#1A1F29',
  line: '#EDEFF3',
  teal: '#0BA5A4',
  blue: '#3B82F6',
  violet: '#7C5CFC'
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999
};

export const font = {
  display: 32,
  title: 24,
  heading: 18,
  body: 15,
  small: 12,
  tiny: 11
};

export const shadow = {
  card: { shadowColor: '#141821', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  float: { shadowColor: '#141821', shadowOpacity: 0.16, shadowRadius: 26, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  sos: { shadowColor: '#E0241D', shadowOpacity: 0.45, shadowRadius: 26, shadowOffset: { width: 0, height: 14 }, elevation: 12 }
};

// 功能图标底色，用于白色卡片内的彩色图标块
export const tints = {
  red: { bg: '#FEE9E7', fg: '#F04438' },
  green: { bg: '#E7F8EF', fg: '#12B76A' },
  blue: { bg: '#E9F0FE', fg: '#3B82F6' },
  amber: { bg: '#FEF3E2', fg: '#F79009' },
  teal: { bg: '#E3F6F5', fg: '#0BA5A4' },
  violet: { bg: '#EFEAFF', fg: '#7C5CFC' }
};

// 关怀模式：放大字号、增强对比度
export function careScale(care: boolean) {
  return care ? 1.25 : 1;
}
