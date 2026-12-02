import AsyncStorage from '@react-native-async-storage/async-storage';

import { api, type SyncOperation, type SyncResult } from './client';

const QUEUE_KEY = 'jiujiu.sync.queue';

export type QueueOpType =
  | 'volunteer.task.accepted'
  | 'volunteer.task.completed'
  | 'aed.inspection'
  | 'consent.accepted';

export type QueueOp = {
  id: string;
  type: QueueOpType;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type FlushSummary = {
  sent: number;
  applied: number;
  conflict: number;
  rejected: number;
  remaining: number;
};

export const queueTypeLabels: Record<QueueOpType, string> = {
  'volunteer.task.accepted': '志愿者接单',
  'volunteer.task.completed': '志愿者完成任务',
  'aed.inspection': 'AED 巡检',
  'consent.accepted': '同意协议',
};

type QueueListener = (ops: QueueOp[]) => void;
const listeners = new Set<QueueListener>();

function notify(ops: QueueOp[]): void {
  listeners.forEach((listener) => listener(ops));
}

export function subscribeQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function readQueue(): Promise<QueueOp[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QueueOp =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as QueueOp).id === 'string' &&
        typeof (item as QueueOp).type === 'string',
    );
  } catch {
    return [];
  }
}

async function writeQueue(ops: QueueOp[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(ops));
  notify(ops);
}

export async function getQueue(): Promise<QueueOp[]> {
  return readQueue();
}

export async function getPendingCount(): Promise<number> {
  const ops = await readQueue();
  return ops.length;
}

export async function enqueue(
  type: QueueOpType,
  payload: Record<string, unknown>,
): Promise<QueueOp> {
  const op: QueueOp = {
    id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
  };
  const ops = await readQueue();
  const next = [...ops, op];
  await writeQueue(next);
  return op;
}

export async function flushQueue(): Promise<FlushSummary> {
  const ops = await readQueue();
  if (ops.length === 0) {
    return { sent: 0, applied: 0, conflict: 0, rejected: 0, remaining: 0 };
  }
  const operations: SyncOperation[] = ops.map(({ id, type, payload }) => ({
    id,
    type,
    payload,
  }));
  const { results } = await api.syncBatch(operations);
  const handled = new Set(results.map((r: SyncResult) => r.id));
  const remaining = ops.filter((op) => !handled.has(op.id));
  await writeQueue(remaining);

  const count = (status: SyncResult['status']) =>
    results.filter((r) => r.status === status).length;

  return {
    sent: ops.length,
    applied: count('applied'),
    conflict: count('conflict'),
    rejected: count('rejected'),
    remaining: remaining.length,
  };
}
