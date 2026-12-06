export function relTime(value?: string | number | null) {
  if (!value) return '';
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return '';
  const diff = Date.now() - time;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
  return new Date(time).toLocaleDateString('zh-CN');
}

export function dateTime(value?: string | number | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '—';
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export function dateOnly(value?: string | number | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '—';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function incidentStep(status?: string) {
  const map: Record<string, number> = {
    created: 0,
    alerting: 1,
    alerted: 1,
    dispatched: 2,
    enroute: 2,
    accepted: 2,
    arrived: 3,
    closed: 4,
    cancelled: 4,
  };
  return map[status || ''] ?? 0;
}

export function statusTone(status?: string): 'red' | 'amber' | 'teal' | 'green' | 'gray' {
  if (['created', 'alerting', 'alerted'].includes(status || '')) return 'red';
  if (['dispatched', 'enroute', 'accepted'].includes(status || '')) return 'amber';
  if (status === 'arrived') return 'teal';
  if (status === 'closed') return 'green';
  return 'gray';
}

export function initials(name?: string) {
  return name ? name.slice(0, 1) : '·';
}
