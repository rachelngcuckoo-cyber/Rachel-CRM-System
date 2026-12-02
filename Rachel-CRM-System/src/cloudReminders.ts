import { supabase } from './supabase';

export type ReminderKind = 'birthday' | 'service' | 'obligation' | 'contract';

export interface ReminderRecord {
  customerId: string;
  orderId: string | null;
  kind: ReminderKind;
  occurrenceDate: string;
  notifiedAt: string;
}

export type ReminderTarget = Omit<ReminderRecord, 'notifiedAt'>;

async function getUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('Not authenticated');
  return user.id;
}

export function normalizeReminderDate(kind: ReminderKind, value: string): string {
  const date = kind === 'service' && /^\d{4}-\d{2}(?:-\d{2})?$/.test(value)
    ? `${value.slice(0, 7)}-01` : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid reminder date');
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid reminder date');
  }
  return date;
}

function validateTarget(target: ReminderTarget): string {
  if (!target.customerId || (target.kind === 'birthday' ? target.orderId !== null : !target.orderId)) {
    throw new Error('Invalid reminder target');
  }
  return normalizeReminderDate(target.kind, target.occurrenceDate);
}

export async function loadCloudReminders(): Promise<ReminderRecord[]> {
  const userId = await getUserId();
  const records: ReminderRecord[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('reminder_records')
      .select('customer_id,order_id,reminder_type,occurrence_date,notified_at')
      .eq('owner_id', userId).order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    const rows = data ?? [];
    records.push(...rows.map(row => ({
      customerId: row.customer_id,
      orderId: row.order_id,
      kind: row.reminder_type as ReminderKind,
      occurrenceDate: row.occurrence_date,
      notifiedAt: row.notified_at,
    })));
    if (rows.length < pageSize) break;
  }
  return records;
}

export async function markCloudReminder(target: ReminderTarget): Promise<ReminderRecord> {
  const userId = await getUserId();
  const occurrenceDate = validateTarget(target);
  const { data, error } = await supabase.from('reminder_records').insert({
    owner_id: userId,
    customer_id: target.customerId,
    order_id: target.orderId,
    reminder_type: target.kind,
    occurrence_date: occurrenceDate,
  }).select('notified_at').single();
  if (!error && data) return { ...target, occurrenceDate, notifiedAt: data.notified_at };
  if (error?.code !== '23505') throw error ?? new Error('Reminder save not confirmed');
  const query = supabase.from('reminder_records').select('notified_at')
    .eq('owner_id', userId).eq('customer_id', target.customerId)
    .eq('reminder_type', target.kind).eq('occurrence_date', occurrenceDate);
  const existing = await (target.orderId === null ? query.is('order_id', null) : query.eq('order_id', target.orderId)).single();
  if (existing.error || !existing.data) throw existing.error ?? new Error('Reminder not found');
  return { ...target, occurrenceDate, notifiedAt: existing.data.notified_at };
}

export async function restoreCloudReminder(target: ReminderTarget): Promise<void> {
  const userId = await getUserId();
  const occurrenceDate = validateTarget(target);
  const query = supabase.from('reminder_records').delete()
    .eq('owner_id', userId).eq('customer_id', target.customerId)
    .eq('reminder_type', target.kind).eq('occurrence_date', occurrenceDate);
  const { error } = await (target.orderId === null ? query.is('order_id', null) : query.eq('order_id', target.orderId));
  if (error) throw error;
}
