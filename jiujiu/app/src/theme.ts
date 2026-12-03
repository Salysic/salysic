// 救在身边 · 视觉主题
// 设计方向：温暖的纸感底色 + 深松柏绿主色 + 信号珊瑚红点缀。
// 传达“冷静、可信、随时可用”的急救气质，避免通用蓝色 SaaS 观感。
export const palette = {
  primary: '#0F4C45',
  primaryDeep: '#082C28',
  primarySoft: '#E3EEE9',
  danger: '#D8452F',
  dangerSoft: '#FBEAE5',
  success: '#1E7A55',
  successSoft: '#E5F2EB',
  warning: '#A9701B',
  warningSoft: '#FBF1DF',
  accent: '#E4572E',
  ink: '#0C1F1B',
  text: '#1E332E',
  muted: '#6E7F7A',
  border: '#E4DFD3',
  bg: '#F5F2EA',
  card: '#FFFFFF',
  night: '#0B221E',
  nightSoft: '#163B34',
  line: '#EFEAE0'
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
  lg: 22,
  xl: 28,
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
  card: { shadowColor: '#2A2418', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  float: { shadowColor: '#0B221E', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 10 }
};

// 关怀模式：放大字号、增强对比度
export function careScale(care: boolean) {
  return care ? 1.25 : 1;
}
