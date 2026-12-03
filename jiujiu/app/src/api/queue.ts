// 救在身边 · 离线操作队列
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, SyncResult } from './client';

const KEY = '@jiujiu/outbox';

export interface OutboxOp {
  id: string;
  type: string;
  payload: any;
  createdAt: number;
}

export async function loadOutbox(): Promise<OutboxOp[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as OutboxOp[]) : [];
  } catch {
    return [];
  }
}

export async function saveOutbox(ops: OutboxOp[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(ops));
}

export async function enqueueOp(type: string, payload: any): Promise<OutboxOp> {
  const ops = await loadOutbox();
  const op: OutboxOp = { id: 'op_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, payload, createdAt: Date.now() };
  ops.push(op);
  await saveOutbox(ops);
  return op;
}

export async function removeOp(id: string) {
  const ops = await loadOutbox();
  await saveOutbox(ops.filter((o) => o.id !== id));
}

export async function clearOutbox() {
  await saveOutbox([]);
}

export interface FlushReport { results: SyncResult[]; applied: number; failed: number; }

export async function flushOutbox(): Promise<FlushReport> {
  const ops = await loadOutbox();
  if (!ops.length) return { results: [], applied: 0, failed: 0 };
  try {
    const { results } = await api.syncBatch(ops.map((o) => ({ id: o.id, type: o.type, payload: o.payload })));
    const appliedIds = new Set(results.filter((r) => r.status === 'applied').map((r) => r.id));
    const remaining = ops.filter((o) => !appliedIds.has(o.id));
    await saveOutbox(remaining);
    return { results, applied: appliedIds.size, failed: remaining.length };
  } catch (e) {
    return { results: [], applied: 0, failed: ops.length };
  }
}
