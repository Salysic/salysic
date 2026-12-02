// 救在身边 · 时间/状态格式化工具

const STATUS_LABEL: Record<string, string> = {
  created: '待派车',
  dispatched: '已派车',
  enroute: '前往中',
  arrived: '已到达',
  closed: '已关闭',
  cancelled: '已取消',
  patrol: '巡逻中',
  dispatching: '执行任务',
  charging: '充电中',
  on_scene: '现场处置',
  online: '在线',
  offline: '离线',
  rejected: '已驳回',
  normal: '正常',
  pending: '待巡检',
  fault: '故障',
  open: '招募中',
  accepted: '已接单',
  checked_in: '已到场',
  completed: '已完成'
};

export function statusLabel(s?: string | null): string {
  if (!s) return '-';
  return STATUS_LABEL[s] || s;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso).getTime();
  if (isNaN(d)) return iso;
  const diff = Date.now() - d;
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  const day = Math.floor(hr / 24);
  return `${day} 天前`;
}

export function durationMinutes(from?: string | null, to?: string | null): number {
  if (!from || !to) return 0;
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (isNaN(a) || isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 60000));
}
