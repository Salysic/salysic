export const colors = {
  bg: '#0B0E14',
  card: '#141A24',
  cardAlt: '#1B2330',
  border: '#232D3D',
  text: '#F2F5F9',
  muted: '#8A96A8',
  faint: '#5C687A',
  red: '#D2241B',
  redDark: '#8E1710',
  redSoft: '#3A1512',
  green: '#2FB673',
  greenSoft: '#12301F',
  amber: '#E0A33E',
  amberSoft: '#33260D',
  blue: '#3E8FE0',
  blueSoft: '#122A44',
  white: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const fontSize = {
  hero: 34,
  h1: 26,
  h2: 21,
  h3: 17,
  body: 15,
  small: 13,
  tiny: 11,
} as const;

export function careScale(care: boolean): number {
  return care ? 1.3 : 1;
}

export const statusText: Record<string, string> = {
  created: '已呼救',
  dispatched: '已派车',
  enroute: '车辆前往中',
  arrived: '已到达',
  closed: '已结束',
  cancelled: '已取消',
  patrol: '巡逻中',
  idle: '待命',
  dispatching: '已派车',
  charging: '充电中',
  on_scene: '现场处置',
  normal: '正常',
  pending: '待巡检',
  fault: '故障',
  open: '可接单',
  accepted: '已接单',
  checked_in: '已签到',
  completed: '已完成',
};

export const statusTone: Record<string, 'green' | 'amber' | 'red' | 'blue' | 'muted'> = {
  created: 'amber',
  dispatched: 'blue',
  enroute: 'blue',
  arrived: 'green',
  closed: 'muted',
  cancelled: 'muted',
  patrol: 'green',
  idle: 'green',
  dispatching: 'blue',
  charging: 'amber',
  on_scene: 'blue',
  normal: 'green',
  pending: 'amber',
  fault: 'red',
  open: 'green',
  accepted: 'blue',
  checked_in: 'amber',
  completed: 'muted',
};

export function batteryTone(value: number): 'green' | 'amber' | 'red' {
  if (value > 60) return 'green';
  if (value > 40) return 'amber';
  return 'red';
}

export const supplyLabels: Record<string, string> = {
  aed: 'AED',
  oxygen: '氧气',
  bandage: '绷带',
  stretcher: '担架',
  kit: '急救包',
};

export const inspectionLabels: Record<string, string> = {
  device_present: '设备在位',
  battery_ok: '电量正常',
  electrode_ok: '电极片有效',
  access_clear: '取用通道畅通',
};
