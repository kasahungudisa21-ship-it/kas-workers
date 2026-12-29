import type { PaymentMethod, PaymentRecord, WorkLogRecord, WorkerProfile } from '../types';

export const HIGH_VALUE_THRESHOLD_ETB = 20000;
export const RAPID_REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000;

export type FraudFlagType =
  | 'duplicate_ref'
  | 'overpayment'
  | 'rapid_repeat'
  | 'missing_ref'
  | 'high_value';

export type FraudFlagSeverity = 'critical' | 'warning';

export interface FraudAlert {
  id: string;
  type: FraudFlagType;
  severity: FraudFlagSeverity;
  paymentId?: string;
  workerId: string;
  workerName: string;
  amountEtb: number;
  reference?: string;
  detailAm: string;
  detailEn: string;
}

export interface WorkerBalanceSummary {
  workerId: string;
  approvedLogsEtb: number;
  paidEtb: number;
  processingEtb: number;
  remainingAfterPaidEtb: number;
  remainingAfterProcessingEtb: number;
  overpaidEtb: number;
}

/**
 * Normalizes a receipt/transaction reference into a strict uppercase
 * alphanumeric key so bypasses using spaces, hyphens, or casing (e.g.
 * "FT-1234", "ft 1234", "FT1234") all collide on the exact same Firestore doc ID.
 */
export function normalizeReceiptRefKey(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 3) return '';
  return cleaned.slice(0, 80);
}

/**
 * Returns true when a payment method requires a verifiable receipt/transaction reference.
 */
export function isReferenceRequired(method: PaymentMethod): boolean {
  return method === 'telebirr' || method === 'cbe_birr' || method === 'bank_transfer';
}

/**
 * Computes live reconciliation figures per worker, excluding rejected payments.
 */
export function computeWorkerBalance(
  workerId: string,
  workLogs: WorkLogRecord[],
  payments: PaymentRecord[]
): WorkerBalanceSummary {
  const approvedLogsEtb = workLogs
    .filter((l) => l.workerId === workerId && l.status === 'approved')
    .reduce((sum, l) => sum + l.requestedAmountEtb, 0);

  const paidEtb = payments
    .filter((p) => p.workerId === workerId && p.status === 'paid')
    .reduce((sum, p) => sum + p.amountEtb, 0);

  const processingEtb = payments
    .filter((p) => p.workerId === workerId && p.status === 'processing')
    .reduce((sum, p) => sum + p.amountEtb, 0);

  const committed = paidEtb + processingEtb;

  return {
    workerId,
    approvedLogsEtb,
    paidEtb,
    processingEtb,
    remainingAfterPaidEtb: Math.max(0, approvedLogsEtb - paidEtb),
    remainingAfterProcessingEtb: Math.max(0, approvedLogsEtb - committed),
    overpaidEtb: Math.max(0, committed - approvedLogsEtb),
  };
}

/**
 * Checks whether a reference already belongs to any non-rejected payment
 * (optionally ignoring a specific paymentId when editing).
 */
export function findDuplicatePaymentByRef(
  payments: PaymentRecord[],
  rawRef: string,
  excludePaymentId?: string
): PaymentRecord | null {
  const targetKey = normalizeReceiptRefKey(rawRef);
  if (!targetKey) return null;
  return (
    payments.find(
      (p) =>
        p.paymentId !== excludePaymentId &&
        p.status !== 'rejected' &&
        normalizeReceiptRefKey(p.reference) === targetKey
    ) ?? null
  );
}

/**
 * Scans real Firestore payment, workLog, and worker records for concrete
 * financial anomalies and potential fraud indicators.
 */
export function detectPaymentAnomalies(
  payments: PaymentRecord[],
  workLogs: WorkLogRecord[],
  workers: WorkerProfile[]
): FraudAlert[] {
  const alerts: FraudAlert[] = [];
  const activePayments = payments.filter((p) => p.status !== 'rejected');

  // 1. Duplicate normalized receipt references across active payments
  const byRef = new Map<string, PaymentRecord[]>();
  for (const p of activePayments) {
    const key = normalizeReceiptRefKey(p.reference);
    if (!key) continue;
    const list = byRef.get(key) ?? [];
    list.push(p);
    byRef.set(key, list);
  }
  for (const [refKey, group] of byRef.entries()) {
    if (group.length > 1) {
      for (const p of group) {
        alerts.push({
          id: `dup_${p.paymentId}_${refKey}`,
          type: 'duplicate_ref',
          severity: 'critical',
          paymentId: p.paymentId,
          workerId: p.workerId,
          workerName: p.workerName,
          amountEtb: p.amountEtb,
          reference: p.reference,
          detailAm: `ተመሳሳይ ደረሰኝ ቁጥር (${p.reference}) ${group.length} ጊዜ ተመዝግቧል።`,
          detailEn: `Duplicate receipt ref (${p.reference}) appears ${group.length} times.`,
        });
      }
    }
  }

  // 2. Overpayments per worker (paid + processing > approved work logs)
  const workerIds = new Set<string>([
    ...workers.map((w) => w.workerId),
    ...activePayments.map((p) => p.workerId),
  ]);
  for (const workerId of workerIds) {
    const summary = computeWorkerBalance(workerId, workLogs, payments);
    if (summary.overpaidEtb > 0) {
      const workerName =
        workers.find((w) => w.workerId === workerId)?.displayName ||
        activePayments.find((p) => p.workerId === workerId)?.workerName ||
        workerId;
      alerts.push({
        id: `over_${workerId}`,
        type: 'overpayment',
        severity: 'critical',
        workerId,
        workerName,
        amountEtb: summary.overpaidEtb,
        detailAm: `ከጸደቀው የስራ መጠን በላይ ${summary.overpaidEtb.toLocaleString()} ብር ተመዝግቧል/ተከፍሏል።`,
        detailEn: `Committed payments exceed approved work logs by ${summary.overpaidEtb.toLocaleString()} ETB.`,
      });
    }
  }

  // 3. Missing reference on electronic methods & High-value transactions
  for (const p of activePayments) {
    if (isReferenceRequired(p.method) && normalizeReceiptRefKey(p.reference) === '') {
      alerts.push({
        id: `noref_${p.paymentId}`,
        type: 'missing_ref',
        severity: 'warning',
        paymentId: p.paymentId,
        workerId: p.workerId,
        workerName: p.workerName,
        amountEtb: p.amountEtb,
        detailAm: `የኤሌክትሮኒክ ክፍያ (${p.method}) የደረሰኝ/Transaction ቁጥር የለውም።`,
        detailEn: `Electronic payment (${p.method}) is missing a transaction reference.`,
      });
    }
    if (p.amountEtb >= HIGH_VALUE_THRESHOLD_ETB) {
      alerts.push({
        id: `high_${p.paymentId}`,
        type: 'high_value',
        severity: 'warning',
        paymentId: p.paymentId,
        workerId: p.workerId,
        workerName: p.workerName,
        amountEtb: p.amountEtb,
        reference: p.reference,
        detailAm: `ከፍተኛ የክፍያ መጠን (${p.amountEtb.toLocaleString()} ብር) — ተጨማሪ ማረጋገጫ ያስፈልጋል።`,
        detailEn: `High-value payment (${p.amountEtb.toLocaleString()} ETB) — verify receipt carefully.`,
      });
    }
  }

  // 4. Rapid repeat: same worker & exact same amount within 24 hours
  for (let i = 0; i < activePayments.length; i++) {
    const a = activePayments[i];
    const at = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    if (!at) continue;
    for (let j = i + 1; j < activePayments.length; j++) {
      const b = activePayments[j];
      if (a.workerId !== b.workerId || a.amountEtb !== b.amountEtb) continue;
      const bt = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
      if (!bt) continue;
      if (Math.abs(at - bt) <= RAPID_REPEAT_WINDOW_MS) {
        alerts.push({
          id: `rep_${a.paymentId}_${b.paymentId}`,
          type: 'rapid_repeat',
          severity: 'warning',
          paymentId: a.paymentId,
          workerId: a.workerId,
          workerName: a.workerName,
          amountEtb: a.amountEtb,
          reference: a.reference,
          detailAm: `ለአንድ ሰራተኛ በ24 ሰዓት ውስጥ ተመሳሳይ መጠን (${a.amountEtb.toLocaleString()} ብር) ተደግሞ ተመዝግቧል።`,
          detailEn: `Same worker and exact amount (${a.amountEtb.toLocaleString()} ETB) recorded twice within 24h.`,
        });
      }
    }
  }

  // Sort critical first, then by amount desc
  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.amountEtb - a.amountEtb;
  });
}

/**
 * Generates a simple printable voucher/reference ID suggestion for Cash payments.
 */
export function suggestCashVoucherRef(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CASH-${y}${m}${d}-${rand}`;
}
