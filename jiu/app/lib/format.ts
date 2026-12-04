export function relTime(iso?: string | null) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Date.now() - t;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`;
  return new Date(t).toLocaleDateString('zh-CN');
}

export function dateTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function dateOnly(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const INCIDENT_STEPS = ['created', 'alerting', 'dispatched', 'enroute', 'arrived', 'closed'];

export function incidentStep(status: string) {
  const map: Record<string, number> = {
    created: 0, alerting: 1, alerted: 1, dispatched: 2, enroute: 2, accepted: 2, arrived: 3, closed: 4, cancelled: 4
  };
  return map[status] ?? 0;
}

export function statusTone(status: string): 'red' | 'amber' | 'green' | 'teal' | 'gray' {
  if (['created', 'alerting', 'alerted'].includes(status)) return 'red';
  if (['dispatched', 'enroute', 'accepted'].includes(status)) return 'amber';
  if (['arrived'].includes(status)) return 'teal';
  if (['closed'].includes(status)) return 'green';
  return 'gray';
}

export function initials(name?: string) {
  if (!name) return '·';
  return name.slice(0, 1);
}
