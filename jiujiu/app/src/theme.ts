// 救在身边 · 视觉主题
export const palette = {
  primary: '#1677FF',
  primaryDeep: '#0E5FCC',
  primarySoft: '#E6F0FF',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  success: '#30A46C',
  successSoft: '#E8F7EF',
  warning: '#F5A623',
  warningSoft: '#FFF6E5',
  ink: '#0F172A',
  text: '#1F2937',
  muted: '#6B7280',
  border: '#E5E7EB',
  bg: '#F4F6FB',
  card: '#FFFFFF'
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
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999
};

export const font = {
  title: 22,
  heading: 18,
  body: 15,
  small: 12,
  tiny: 11
};

// 关怀模式：放大字号、增强对比度
export function careScale(care: boolean) {
  return care ? 1.25 : 1;
}
