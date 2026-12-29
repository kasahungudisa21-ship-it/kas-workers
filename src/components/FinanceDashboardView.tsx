import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Banknote,
  Ban,
  CheckCircle2,
  Download,
  Edit3,
  History,
  Lock,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Translations } from '../i18n';
import {
  HIGH_VALUE_THRESHOLD_ETB,
  computeWorkerBalance,
  detectPaymentAnomalies,
  findDuplicatePaymentByRef,
  isReferenceRequired,
  normalizeReceiptRefKey,
  suggestCashVoucherRef,
  type FraudAlert,
} from '../lib/financeSecurity';
import {
  clampNumber,
  clampText,
  formatEtb,
  formatRelativeTime,
  formatTimestamp,
  todayIsoDate,
} from '../lib/format';
import {
  FIELD_LIMITS,
  PAYMENT_METHODS,
  type AppLanguage,
  type FinanceAuditAction,
  type FinanceAuditLogRecord,
  type JobRecord,
  type PaymentMethod,
  type PaymentRecord,
  type PaymentStatus,
  type WorkLogRecord,
  type WorkerProfile,
} from '../types';

interface FinanceDashboardViewProps {
  t: Translations;
  lang: AppLanguage;
}

type FinanceSection = 'overview' | 'record' | 'ledger' | 'balances' | 'audit';

function sortByCreatedDesc<T extends { createdAt: { toMillis?: () => number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const am = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bm = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (value: string | number) => {
    const s = String(value ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function FinanceDashboardView({ t, lang }: FinanceDashboardViewProps) {
  const { user, isAdmin, canAccessFinance, authReady } = useAuth();
  const [section, setSection] = useState<FinanceSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState<'all' | FinanceAuditAction>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<FinanceAuditLogRecord[]>([]);

  // Record payment form
  const [payWorkerId, setPayWorkerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('telebirr');
  const [payRef, setPayRef] = useState('');
  const [payPeriod, setPayPeriod] = useState('');
  const [payStatus, setPayStatus] = useState<'paid' | 'processing'>(isAdmin ? 'paid' : 'processing');
  const [payNote, setPayNote] = useState('');
  const [savingPay, setSavingPay] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit processing payment modal
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('telebirr');
  const [editRef, setEditRef] = useState('');
  const [editPeriod, setEditPeriod] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Admin approval confirmation modal
  const [approvingPayment, setApprovingPayment] = useState<PaymentRecord | null>(null);
  const [approvalNote, setApprovalNote] = useState('');
  const [approvalError, setApprovalError] = useState<string | null>(null);

  // Admin reject confirmation modal (replaces silent deletion!)
  const [rejectingPayment, setRejectingPayment] = useState<PaymentRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const actorName = clampText(user?.displayName || user?.email || 'Finance Staff', FIELD_LIMITS.displayName);
  const actorRole: 'admin' | 'finance' = isAdmin ? 'admin' : 'finance';

  useEffect(() => {
    if (!authReady || !canAccessFinance || !user) return;

    const unsubWorkers = onSnapshot(
      query(collection(db, 'workers'), limit(150)),
      (snap) => setWorkers(snap.docs.map((d) => d.data() as WorkerProfile)),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workers')
    );
    const unsubJobs = onSnapshot(
      query(collection(db, 'jobs'), limit(150)),
      (snap) => setJobs(sortByCreatedDesc(snap.docs.map((d) => d.data() as JobRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'jobs')
    );
    const unsubLogs = onSnapshot(
      query(collection(db, 'workLogs'), limit(150)),
      (snap) => setWorkLogs(sortByCreatedDesc(snap.docs.map((d) => d.data() as WorkLogRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workLogs')
    );
    const unsubPayments = onSnapshot(
      query(collection(db, 'payments'), limit(200)),
      (snap) => setPayments(sortByCreatedDesc(snap.docs.map((d) => d.data() as PaymentRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'payments')
    );
    const unsubAudit = onSnapshot(
      query(collection(db, 'financeAuditLogs'), limit(200)),
      (snap) => setAuditLogs(sortByCreatedDesc(snap.docs.map((d) => d.data() as FinanceAuditLogRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'financeAuditLogs')
    );

    return () => {
      unsubWorkers();
      unsubJobs();
      unsubLogs();
      unsubPayments();
      unsubAudit();
    };
  }, [authReady, canAccessFinance, user]);

  useEffect(() => {
    if (workers.length > 0 && !payWorkerId) setPayWorkerId(workers[0].workerId);
  }, [workers, payWorkerId]);

  useEffect(() => {
    if (!isAdmin && payStatus !== 'processing') setPayStatus('processing');
  }, [isAdmin, payStatus]);

  const anomalies = useMemo(
    () => detectPaymentAnomalies(payments, workLogs, workers),
    [payments, workLogs, workers]
  );

  const flaggedPaymentIds = useMemo(() => {
    const map = new Map<string, FraudAlert[]>();
    for (const a of anomalies) {
      if (!a.paymentId) continue;
      const list = map.get(a.paymentId) ?? [];
      list.push(a);
      map.set(a.paymentId, list);
    }
    return map;
  }, [anomalies]);

  const criticalAlertCount = useMemo(
    () => anomalies.filter((a) => a.severity === 'critical').length,
    [anomalies]
  );

  const totals = useMemo(() => {
    const totalPaid = payments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + p.amountEtb, 0);
    const totalProcessing = payments
      .filter((p) => p.status === 'processing')
      .reduce((sum, p) => sum + p.amountEtb, 0);
    const totalRejected = payments
      .filter((p) => p.status === 'rejected')
      .reduce((sum, p) => sum + p.amountEtb, 0);
    const processingCount = payments.filter((p) => p.status === 'processing').length;
    const rejectedCount = payments.filter((p) => p.status === 'rejected').length;
    const totalApprovedLogsEtb = workLogs
      .filter((l) => l.status === 'approved')
      .reduce((sum, l) => sum + l.requestedAmountEtb, 0);
    const totalAgreedJobsEtb = jobs
      .filter((j) => j.status !== 'cancelled')
      .reduce((sum, j) => sum + j.payoutEtb, 0);
    const estimatedRemaining = Math.max(0, totalApprovedLogsEtb - totalPaid);
    const overpaymentVariance = workers.reduce(
      (sum, w) => sum + computeWorkerBalance(w.workerId, workLogs, payments).overpaidEtb,
      0
    );

    const byMethod = PAYMENT_METHODS.map((method) => {
      const sum = payments
        .filter((p) => p.method === method && p.status === 'paid')
        .reduce((acc, p) => acc + p.amountEtb, 0);
      const count = payments.filter((p) => p.method === method && p.status !== 'rejected').length;
      return { method, sum, count };
    });

    return {
      totalPaid,
      totalProcessing,
      totalRejected,
      processingCount,
      rejectedCount,
      totalApprovedLogsEtb,
      totalAgreedJobsEtb,
      estimatedRemaining,
      overpaymentVariance,
      byMethod,
      paymentsCount: payments.length,
    };
  }, [payments, workLogs, jobs, workers]);

  const balances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workers
      .filter((w) => !q || `${w.displayName} ${w.email} ${w.phone}`.toLowerCase().includes(q))
      .map((w) => {
        const calc = computeWorkerBalance(w.workerId, workLogs, payments);
        const agreedJobsEtb = jobs
          .filter((j) => j.workerId === w.workerId && j.status !== 'cancelled')
          .reduce((sum, j) => sum + j.payoutEtb, 0);
        return {
          worker: w,
          agreedJobsEtb,
          approvedLogsEtb: calc.approvedLogsEtb,
          paidEtb: calc.paidEtb,
          processingEtb: calc.processingEtb,
          balanceEtb: calc.remainingAfterPaidEtb,
          overpaidEtb: calc.overpaidEtb,
        };
      })
      .sort((a, b) => b.overpaidEtb - a.overpaidEtb || b.balanceEtb - a.balanceEtb || b.processingEtb - a.processingEtb);
  }, [workers, workLogs, jobs, payments, searchQuery]);

  const selectedWorkerBalance = useMemo(() => {
    if (!payWorkerId) return null;
    return computeWorkerBalance(payWorkerId, workLogs, payments);
  }, [payWorkerId, workLogs, payments]);

  const numericPayAmount = Number(payAmount || 0);
  const recordDuplicateMatch = useMemo(
    () => (payRef.trim().length >= 3 ? findDuplicatePaymentByRef(payments, payRef) : null),
    [payments, payRef]
  );
  const recordNeedsJustification = useMemo(() => {
    if (!selectedWorkerBalance || !numericPayAmount || numericPayAmount <= 0) return false;
    return (
      numericPayAmount > selectedWorkerBalance.remainingAfterProcessingEtb ||
      numericPayAmount >= HIGH_VALUE_THRESHOLD_ETB
    );
  }, [selectedWorkerBalance, numericPayAmount]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (methodFilter !== 'all' && p.method !== methodFilter) return false;
      if (flaggedOnly && !flaggedPaymentIds.has(p.paymentId)) return false;
      if (
        q &&
        !`${p.workerName} ${p.periodLabel} ${p.reference} ${p.note} ${p.rejectionReason || ''} ${p.recordedByName || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [payments, statusFilter, methodFilter, flaggedOnly, flaggedPaymentIds, searchQuery]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditActionFilter !== 'all' && entry.action !== auditActionFilter) return false;
      if (
        q &&
        !`${entry.workerName} ${entry.actorName} ${entry.reference} ${entry.reason} ${entry.paymentId}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [auditLogs, auditActionFilter, auditSearch]);

  function actionLabel(action: FinanceAuditAction): string {
    if (lang === 'am') {
      switch (action) {
        case 'payment_created':
          return 'ክፍያ ተመዘገበ';
        case 'payment_edited':
          return 'ክፍያ ተስተካከለ';
        case 'payment_approved':
          return 'ተጸደቀ (ተከፈለ)';
        case 'payment_rejected':
          return 'ውድቅ ተደረገ';
        case 'duplicate_blocked':
          return 'ድግግሞሽ ተከለከለ';
      }
    }
    switch (action) {
      case 'payment_created':
        return 'Created';
      case 'payment_edited':
        return 'Edited';
      case 'payment_approved':
        return 'Approved (Paid)';
      case 'payment_rejected':
        return 'Rejected';
      case 'duplicate_blocked':
        return 'Duplicate Blocked';
    }
  }

  function exportLedgerCsv() {
    downloadCsv(
      `kas-finance-ledger-${todayIsoDate()}.csv`,
      [
        'Payment ID',
        'Worker',
        'Amount ETB',
        'Method',
        'Reference',
        'Period',
        'Status',
        'Recorded By',
        'Approved By',
        'Edit Count',
        'Note / Rejection Reason',
      ],
      filteredPayments.map((p) => [
        p.paymentId,
        p.workerName,
        p.amountEtb,
        t.paymentMethods[p.method],
        p.reference,
        p.periodLabel,
        p.status,
        p.recordedByName || p.recordedBy,
        p.approvedByName || p.approvedBy || '',
        p.editCount ?? 0,
        p.status === 'rejected' ? p.rejectionReason || p.note : p.note,
      ])
    );
  }

  function exportBalancesCsv() {
    downloadCsv(
      `kas-finance-balances-${todayIsoDate()}.csv`,
      [
        'Worker',
        'Department',
        'Approved Logs ETB',
        'Agreed Jobs ETB',
        'Paid ETB',
        'Processing ETB',
        'Balance ETB',
        'Overpaid Variance ETB',
      ],
      balances.map((b) => [
        b.worker.displayName,
        t.roles[b.worker.roleLabel],
        b.approvedLogsEtb,
        b.agreedJobsEtb,
        b.paidEtb,
        b.processingEtb,
        b.balanceEtb,
        b.overpaidEtb,
      ])
    );
  }

  function exportAuditCsv() {
    downloadCsv(
      `kas-finance-audit-${todayIsoDate()}.csv`,
      [
        'Timestamp',
        'Action',
        'Actor',
        'Role',
        'Worker',
        'Payment ID',
        'Previous ETB',
        'New ETB',
        'Method',
        'Reference',
        'Reason',
      ],
      filteredAuditLogs.map((a) => [
        formatTimestamp(a.createdAt, lang),
        actionLabel(a.action),
        a.actorName,
        a.actorRole,
        a.workerName,
        a.paymentId,
        a.previousAmountEtb,
        a.newAmountEtb,
        t.paymentMethods[a.method],
        a.reference,
        a.reason,
      ])
    );
  }

  async function logDuplicateBlocked(
    target: WorkerProfile,
    amount: number,
    method: PaymentMethod,
    refRaw: string,
    detail: string
  ) {
    if (!user) return;
    try {
      const auditRef = doc(collection(db, 'financeAuditLogs'));
      await setDoc(auditRef, {
        auditId: auditRef.id,
        paymentId: '',
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        action: 'duplicate_blocked',
        actorId: user.uid,
        actorName,
        actorRole,
        previousAmountEtb: 0,
        newAmountEtb: clampNumber(amount, 0, FIELD_LIMITS.paymentAmountMax),
        method,
        reference: clampText(refRaw, FIELD_LIMITS.reference),
        reason: clampText(detail, FIELD_LIMITS.reason),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Do not mask the duplicate warning if logging fails
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setFeedback(null);

    const target = workers.find((w) => w.workerId === payWorkerId);
    const amount = clampNumber(Number(payAmount || 0), 0, FIELD_LIMITS.paymentAmountMax);
    const cleanedRef = clampText(payRef.trim(), FIELD_LIMITS.reference);
    const cleanedPeriod = clampText(payPeriod.trim(), FIELD_LIMITS.periodLabel);
    const cleanedNote = clampText(payNote.trim(), FIELD_LIMITS.adminNote);

    if (!target || amount <= 0 || !cleanedPeriod) {
      setFormError(
        lang === 'am'
          ? 'እባክዎ ሰራተኛ፣ ትክክለኛ መጠን እና የክፍያ ወቅት ያስገቡ።'
          : 'Please enter a worker, positive amount, and payment period.'
      );
      return;
    }

    // 1. Electronic payment methods require a verifiable receipt reference (>= 3 chars)
    if (isReferenceRequired(payMethod) && cleanedRef.length < 3) {
      setFormError(
        lang === 'am'
          ? 'ለቴሌብር፣ CBE ብር እና ባንክ ማስተላለፍ የደረሰኝ/Transaction ቁጥር (ቢያንስ 3 ፊደላት) መግባት ግዴታ ነው።'
          : 'A receipt/transaction reference (min 3 characters) is mandatory for electronic payments.'
      );
      return;
    }

    const refKey = normalizeReceiptRefKey(cleanedRef);
    if (isReferenceRequired(payMethod) && !refKey) {
      setFormError(
        lang === 'am'
          ? 'የደረሰኝ ቁጥሩ ቢያንስ 3 ፊደላት ወይም ቁጥሮች መያዝ አለበት።'
          : 'The receipt reference must contain at least 3 alphanumeric characters.'
      );
      return;
    }

    // 2. Overpayment or high-value requires explicit written justification
    if (recordNeedsJustification && cleanedNote.length < 5) {
      setFormError(
        lang === 'am'
          ? 'ክፍያው ከቀሪ ሂሳብ ስለሚበልጥ ወይም ከፍተኛ መጠን ስለሆነ እባክዎ ምክንያት (ቢያንስ 5 ፊደላት) በማስታወሻው ላይ ይጻፉ።'
          : 'Because this exceeds the remaining balance or is high-value, please provide a written justification (min 5 chars) in the note.'
      );
      return;
    }

    setSavingPay(true);
    try {
      // 3. Duplicate receipt check (client list + authoritative server lookup)
      const localDup = refKey ? findDuplicatePaymentByRef(payments, cleanedRef) : null;
      if (localDup) {
        const msg =
          lang === 'am'
            ? `ድግግሞሽ ተከለከለ! ይህ የደረሰኝ ቁጥር (${cleanedRef}) ቀድሞውኑ ለ${localDup.workerName} (${formatEtb(localDup.amountEtb, lang)}) ተጠቅሟል።`
            : `Duplicate blocked! Receipt ref (${cleanedRef}) was already used for ${localDup.workerName} (${formatEtb(localDup.amountEtb, lang)}).`;
        setFormError(msg);
        await logDuplicateBlocked(target, amount, payMethod, cleanedRef, msg);
        return;
      }

      if (refKey) {
        const existingLock = await getDoc(doc(db, 'paymentRefs', refKey));
        if (existingLock.exists()) {
          const msg =
            lang === 'am'
              ? `ድግግሞሽ ተከለከለ! የደረሰኝ ቁጥር (${cleanedRef}) በስርዓቱ ውስጥ ቀድሞ ተቆልፏል።`
              : `Duplicate blocked! Receipt ref (${cleanedRef}) is already permanently locked in the system.`;
          setFormError(msg);
          await logDuplicateBlocked(target, amount, payMethod, cleanedRef, msg);
          return;
        }
      }

      // 4. Atomic batch write: payment + immutable audit log + receipt lock
      const effectiveStatus: PaymentStatus = isAdmin ? payStatus : 'processing';
      const paymentRef = doc(collection(db, 'payments'));
      const auditRef = doc(collection(db, 'financeAuditLogs'));
      const batch = writeBatch(db);

      const paymentPayload: Record<string, unknown> = {
        paymentId: paymentRef.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        amountEtb: amount,
        method: payMethod,
        reference: cleanedRef,
        periodLabel: cleanedPeriod,
        note: cleanedNote,
        status: effectiveStatus,
        recordedBy: user.uid,
        recordedByName: actorName,
        approvedBy: effectiveStatus === 'paid' ? user.uid : '',
        approvedByName: effectiveStatus === 'paid' ? actorName : '',
        rejectionReason: '',
        editCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(paymentRef, paymentPayload);

      if (refKey) {
        batch.set(doc(db, 'paymentRefs', refKey), {
          refKey,
          paymentId: paymentRef.id,
          workerId: target.workerId,
          amountEtb: amount,
          method: payMethod,
          originalReference: cleanedRef,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
      }

      batch.set(auditRef, {
        auditId: auditRef.id,
        paymentId: paymentRef.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        action: 'payment_created',
        actorId: user.uid,
        actorName,
        actorRole,
        previousAmountEtb: 0,
        newAmountEtb: amount,
        method: payMethod,
        reference: cleanedRef,
        reason: cleanedNote || (lang === 'am' ? 'አዲስ ክፍያ ተመዘገበ' : 'New payment recorded'),
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      setPayAmount('');
      setPayRef('');
      setPayPeriod('');
      setPayNote('');
      setFeedback({
        type: 'ok',
        text: isAdmin
          ? lang === 'am'
            ? `ክፍያው ለ${target.displayName} ተመዝግቦ በኦዲት መዝገብ ተቆልፏል።`
            : `Payment recorded for ${target.displayName} and logged to the immutable audit trail.`
          : lang === 'am'
            ? `ክፍያው ለ${target.displayName} ተዘጋጅቶ ለAdmin ማጽደቂያ ተልኳል።`
            : `Payment for ${target.displayName} submitted for Admin approval.`,
      });
      setSection('ledger');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'payments');
    } finally {
      setSavingPay(false);
    }
  }

  function startEditPayment(p: PaymentRecord) {
    if (p.status !== 'processing') return;
    setEditingPayment(p);
    setEditAmount(String(p.amountEtb));
    setEditMethod(p.method);
    setEditRef(p.reference);
    setEditPeriod(p.periodLabel);
    setEditNote(p.note);
    setEditReason('');
    setEditError(null);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingPayment || !user) return;
    setEditError(null);

    const amount = clampNumber(Number(editAmount || 0), 0, FIELD_LIMITS.paymentAmountMax);
    const cleanedRef = clampText(editRef.trim(), FIELD_LIMITS.reference);
    const cleanedPeriod = clampText(editPeriod.trim(), FIELD_LIMITS.periodLabel);
    const cleanedNote = clampText(editNote.trim(), FIELD_LIMITS.adminNote);
    const cleanedReason = clampText(editReason.trim(), FIELD_LIMITS.reason);

    if (amount <= 0 || !cleanedPeriod) {
      setEditError(
        lang === 'am' ? 'ትክክለኛ መጠን እና የክፍያ ወቅት ያስገቡ።' : 'Enter a valid amount and period.'
      );
      return;
    }
    if (isReferenceRequired(editMethod) && cleanedRef.length < 3) {
      setEditError(
        lang === 'am'
          ? 'ለኤሌክትሮኒክ ክፍያ የደረሰኝ ቁጥር (ቢያንስ 3 ፊደላት) ያስፈልጋል።'
          : 'Receipt reference (min 3 characters) is required for electronic payments.'
      );
      return;
    }
    if (cleanedReason.length < 3) {
      setEditError(
        lang === 'am'
          ? 'ለማስተካከያው ግልጽ ምክንያት (ቢያንስ 3 ፊደላት) መጻፍ ግዴታ ነው።'
          : 'A mandatory reason (min 3 characters) is required to edit a payment.'
      );
      return;
    }

    const oldRefKey = normalizeReceiptRefKey(editingPayment.reference);
    const newRefKey = normalizeReceiptRefKey(cleanedRef);
    const refChanged = newRefKey !== '' && newRefKey !== oldRefKey;

    if (isReferenceRequired(editMethod) && !newRefKey) {
      setEditError(
        lang === 'am'
          ? 'የደረሰኝ ቁጥሩ ቢያንስ 3 ፊደላት/ቁጥሮች መያዝ አለበት።'
          : 'Receipt reference must contain at least 3 alphanumeric characters.'
      );
      return;
    }

    setSavingEdit(true);
    try {
      if (refChanged) {
        const localDup = findDuplicatePaymentByRef(payments, cleanedRef, editingPayment.paymentId);
        if (localDup) {
          setEditError(
            lang === 'am'
              ? `ድግግሞሽ ተከለከለ! (${cleanedRef}) ቀድሞ ለ${localDup.workerName} ተጠቅሟል።`
              : `Duplicate blocked! (${cleanedRef}) is already used for ${localDup.workerName}.`
          );
          return;
        }
        const lockSnap = await getDoc(doc(db, 'paymentRefs', newRefKey));
        if (lockSnap.exists()) {
          setEditError(
            lang === 'am'
              ? `ድግግሞሽ ተከለከለ! (${cleanedRef}) ቀድሞ በስርዓቱ ተቆልፏል።`
              : `Duplicate blocked! (${cleanedRef}) is already locked in the system.`
          );
          return;
        }
      }

      const batch = writeBatch(db);
      const nextEditCount = (editingPayment.editCount ?? 0) + 1;
      batch.update(doc(db, 'payments', editingPayment.paymentId), {
        amountEtb: amount,
        method: editMethod,
        reference: cleanedRef,
        periodLabel: cleanedPeriod,
        note: cleanedNote,
        editCount: nextEditCount,
        updatedAt: serverTimestamp(),
      });

      if (refChanged) {
        batch.set(doc(db, 'paymentRefs', newRefKey), {
          refKey: newRefKey,
          paymentId: editingPayment.paymentId,
          workerId: editingPayment.workerId,
          amountEtb: amount,
          method: editMethod,
          originalReference: cleanedRef,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
      }

      const auditRef = doc(collection(db, 'financeAuditLogs'));
      batch.set(auditRef, {
        auditId: auditRef.id,
        paymentId: editingPayment.paymentId,
        workerId: editingPayment.workerId,
        workerName: editingPayment.workerName,
        action: 'payment_edited',
        actorId: user.uid,
        actorName,
        actorRole,
        previousAmountEtb: editingPayment.amountEtb,
        newAmountEtb: amount,
        method: editMethod,
        reference: cleanedRef,
        reason: cleanedReason,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setEditingPayment(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? 'የክፍያ መረጃው ተዘምኖ ለውጡ በኦዲት መዝገብ ተመዝግቧል።'
            : 'Payment updated and change recorded in the audit trail.',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${editingPayment.paymentId}`);
    } finally {
      setSavingEdit(false);
    }
  }

  function openApproveModal(p: PaymentRecord) {
    if (!isAdmin || p.status !== 'processing') return;
    setApprovingPayment(p);
    setApprovalNote('');
    setApprovalError(null);
  }

  async function confirmApprovePayment(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin || !user || !approvingPayment) return;
    setApprovalError(null);

    if (isReferenceRequired(approvingPayment.method) && approvingPayment.reference.trim().length < 3) {
      setApprovalError(
        lang === 'am'
          ? 'የኤሌክትሮኒክ ክፍያው የደረሰኝ ቁጥር ስለሌለው ማጽደቅ አይቻልም። መጀመሪያ ያስተካክሉት ወይም ውድቅ ያድርጉት።'
          : 'Cannot approve an electronic payment without a receipt reference. Edit it first or reject it.'
      );
      return;
    }

    setBusyId(approvingPayment.paymentId);
    try {
      const batch = writeBatch(db);
      const trimmedNote = clampText(
        approvalNote.trim()
          ? [approvingPayment.note, approvalNote.trim()].filter(Boolean).join(' | ')
          : approvingPayment.note,
        FIELD_LIMITS.adminNote
      );

      batch.update(doc(db, 'payments', approvingPayment.paymentId), {
        status: 'paid',
        approvedBy: user.uid,
        approvedByName: actorName,
        note: trimmedNote,
        updatedAt: serverTimestamp(),
      });

      const auditRef = doc(collection(db, 'financeAuditLogs'));
      batch.set(auditRef, {
        auditId: auditRef.id,
        paymentId: approvingPayment.paymentId,
        workerId: approvingPayment.workerId,
        workerName: approvingPayment.workerName,
        action: 'payment_approved',
        actorId: user.uid,
        actorName,
        actorRole: 'admin',
        previousAmountEtb: approvingPayment.amountEtb,
        newAmountEtb: approvingPayment.amountEtb,
        method: approvingPayment.method,
        reference: approvingPayment.reference,
        reason:
          clampText(approvalNote.trim(), FIELD_LIMITS.reason) ||
          (lang === 'am' ? 'በAdmin ተረጋግጦ ጸድቋል' : 'Verified and approved by Admin'),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setApprovingPayment(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `ክፍያው ጸድቆ («ተከፍሏል») ተቆልፏል። ከዚህ በኋላ መቀየርም ሆነ መሰረዝ አይቻልም።`
            : `Payment approved (Paid) and permanently locked. It can no longer be edited or deleted.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${approvingPayment.paymentId}`);
    } finally {
      setBusyId(null);
    }
  }

  function openRejectModal(p: PaymentRecord) {
    if (!isAdmin || p.status !== 'processing') return;
    setRejectingPayment(p);
    setRejectReason('');
    setRejectError(null);
  }

  async function confirmRejectPayment(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin || !user || !rejectingPayment) return;
    setRejectError(null);

    const cleanedReason = clampText(rejectReason.trim(), FIELD_LIMITS.reason);
    if (cleanedReason.length < 3) {
      setRejectError(
        lang === 'am'
          ? 'ውድቅ የሚደረግበትን ምክንያት (ቢያንስ 3 ፊደላት) መጻፍ ግዴታ ነው።'
          : 'A mandatory rejection reason (min 3 characters) is required.'
      );
      return;
    }

    setBusyId(rejectingPayment.paymentId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'payments', rejectingPayment.paymentId), {
        status: 'rejected',
        approvedBy: user.uid,
        approvedByName: actorName,
        rejectionReason: cleanedReason,
        updatedAt: serverTimestamp(),
      });

      const auditRef = doc(collection(db, 'financeAuditLogs'));
      batch.set(auditRef, {
        auditId: auditRef.id,
        paymentId: rejectingPayment.paymentId,
        workerId: rejectingPayment.workerId,
        workerName: rejectingPayment.workerName,
        action: 'payment_rejected',
        actorId: user.uid,
        actorName,
        actorRole: 'admin',
        previousAmountEtb: rejectingPayment.amountEtb,
        newAmountEtb: 0,
        method: rejectingPayment.method,
        reference: rejectingPayment.reference,
        reason: cleanedReason,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setRejectingPayment(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? 'ክፍያው ውድቅ ተደርጎ ከምክንያቱ ጋር በቋሚነት ተመዝግቧል።'
            : 'Payment rejected and permanently preserved with reason in the ledger and audit log.',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${rejectingPayment.paymentId}`);
    } finally {
      setBusyId(null);
    }
  }

  const navButtons: { key: FinanceSection; label: string }[] = [
    {
      key: 'overview',
      label:
        anomalies.length > 0
          ? `${lang === 'am' ? 'አጠቃላይ እይታ' : 'Overview'} (${anomalies.length})`
          : lang === 'am'
            ? 'አጠቃላይ እይታ'
            : 'Overview',
    },
    { key: 'record', label: lang === 'am' ? 'ክፍያ መዝግብ' : 'Record Payment' },
    {
      key: 'ledger',
      label: `${lang === 'am' ? 'የክፍያ መዝገብ' : 'Ledger'} (${totals.paymentsCount})`,
    },
    { key: 'balances', label: lang === 'am' ? 'ቀሪ ሂሳቦች' : 'Balances' },
    {
      key: 'audit',
      label: `${lang === 'am' ? 'ኦዲት መዝገብ' : 'Audit Trail'} (${auditLogs.length})`,
    },
  ];

  if (!canAccessFinance) return null;

  return (
    <div className="space-y-5">
      {/* Finance Office Hero Header */}
      <section className="bg-[#064E3B] text-white rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {lang === 'am'
                  ? 'የፋይናንስ ቢሮ — ጸረ-ማጭበርበር ቁጥጥር እና ኦዲት'
                  : 'Finance Office — Anti-Fraud Control & Audit'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {lang === 'am'
                ? 'የክፍያዎች፣ ቀሪ ሂሳቦች እና ኦዲት ማዕከል'
                : 'Payments, Reconciliation & Audit Desk'}
            </h2>
            <p className="text-xs text-white/80 max-w-2xl leading-relaxed">
              {lang === 'am'
                ? 'የተከፈለ ክፍያ መቀየርም ሆነ መሰረዝ በሰርቨር ህግ ተቆልፏል። የደረሰኝ ቁጥር ድግግሞሽ በራስ-ሰር ይከለከላል፤ እያንዳንዱ እርምጃ በማይሰረዝ ኦዲት መዝገብ ይቀመጣል።'
                : 'Paid records are server-locked against edits or deletion. Duplicate receipt references are blocked atomically, and every action writes to an immutable audit trail.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 text-left md:text-right shrink-0">
            <div>
              <div className="text-[11px] text-white/70">{t.totalReceived}</div>
              <div className="text-lg sm:text-xl font-bold tabular-nums">
                {formatEtb(totals.totalPaid, lang)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/70">{t.processingPayments}</div>
              <div className="text-lg sm:text-xl font-bold tabular-nums">
                {formatEtb(totals.totalProcessing, lang)}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-[11px] text-white/70">
                {lang === 'am' ? 'ቀሪ ሂሳብ ግምት' : 'Est. Remaining'}
              </div>
              <div className="text-lg sm:text-xl font-bold tabular-nums">
                {formatEtb(totals.estimatedRemaining, lang)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/15">
          {navButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => {
                setSection(btn.key);
                setFeedback(null);
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                section === btn.key
                  ? 'bg-white text-[#064E3B]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#ECFDF3] border-[#ABEFC6] text-[#067647]'
              : 'bg-red-50 border-red-200 text-[#B91C1C]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={t.close}
            className="p-1 rounded hover:bg-black/5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Section: Overview */}
      {section === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">{t.totalReceived}</div>
              <div className="mt-1.5 text-xl font-bold text-[#0F5132] tabular-nums">
                {formatEtb(totals.totalPaid, lang)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {t.processingPayments} ({totals.processingCount})
              </div>
              <div className="mt-1.5 text-xl font-bold text-[#B45309] tabular-nums">
                {formatEtb(totals.totalProcessing, lang)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'ውድቅ የተደረጉ' : 'Rejected'} ({totals.rejectedCount})
              </div>
              <div className="mt-1.5 text-xl font-bold text-[#B91C1C] tabular-nums">
                {formatEtb(totals.totalRejected, lang)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'ከመጠን በላይ ልዩነት' : 'Overpayment Variance'}
              </div>
              <div
                className={`mt-1.5 text-xl font-bold tabular-nums ${
                  totals.overpaymentVariance > 0 ? 'text-[#B91C1C]' : 'text-[#0F5132]'
                }`}
              >
                {formatEtb(totals.overpaymentVariance, lang)}
              </div>
            </div>
          </div>

          {/* Anti-Fraud Risk Checks Banner */}
          <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {criticalAlertCount > 0 ? (
                  <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
                ) : anomalies.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#0F5132]" />
                )}
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am'
                    ? `የማጭበርበር እና ስህተት መቆጣጠሪያ (${anomalies.length})`
                    : `Fraud & Risk Checks (${anomalies.length})`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {anomalies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFlaggedOnly(true);
                      setStatusFilter('all');
                      setSection('ledger');
                    }}
                    className="min-h-[34px] px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-semibold"
                  >
                    {lang === 'am' ? 'የተጠቆሙ ክፍያዎችን እይ' : 'Inspect Flagged'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSection('audit')}
                  className="min-h-[34px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-[#101828] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>{lang === 'am' ? 'ኦዲት መዝገብ' : 'Audit Trail'}</span>
                </button>
              </div>
            </div>

            {anomalies.length === 0 ? (
              <div className="p-5 flex items-center gap-2.5 text-xs text-[#067647] bg-[#ECFDF3]/50">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'am'
                    ? 'ምንም የደረሰኝ ድግግሞሽ፣ ከመጠን በላይ ክፍያ ወይም አጠራጣሪ እንቅስቃሴ አልተገኘም።'
                    : 'No duplicate receipts, overpayments, missing references, or rapid-repeat anomalies detected.'}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7]">
                {anomalies.slice(0, 8).map((alert) => (
                  <div
                    key={alert.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <span
                          className={
                            alert.severity === 'critical' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                          }
                        >
                          {alert.severity === 'critical'
                            ? lang === 'am'
                              ? 'ከፍተኛ ማስጠንቀቂያ'
                              : 'CRITICAL'
                            : lang === 'am'
                              ? 'ማረጋገጫ ያስፈልጋል'
                              : 'REVIEW'}
                        </span>
                        <span className="text-[#101828]">· {alert.workerName}</span>
                      </div>
                      <div className="text-xs text-[#475467]">
                        {lang === 'am' ? alert.detailAm : alert.detailEn}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(alert.reference || alert.workerName);
                        setFlaggedOnly(Boolean(alert.paymentId));
                        setSection(alert.type === 'overpayment' ? 'balances' : 'ledger');
                      }}
                      className="min-h-[32px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] shrink-0 self-start sm:self-center"
                    >
                      {lang === 'am' ? 'መርምር' : 'Inspect'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Compact Security Policy Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              {
                icon: Lock,
                title: lang === 'am' ? 'የማይቀየር ክፍያ' : 'Locked Paid Ledger',
                desc:
                  lang === 'am'
                    ? '«ተከፍሏል» ወይም «ውድቅ» ከተባለ በኋላ መቀየርም መሰረዝም አይቻልም።'
                    : 'Paid/rejected entries are immutable; deletion is disabled.',
              },
              {
                icon: Banknote,
                title: lang === 'am' ? 'ድግግሞሽ መከላከያ' : 'Unique Receipt Lock',
                desc:
                  lang === 'am'
                    ? 'አንድ የደረሰኝ ቁጥር ሁለተኛ ጊዜ በፍጹም መጠቀም አይቻልም።'
                    : 'Normalized receipt keys lock server-side against reuse.',
              },
              {
                icon: ShieldCheck,
                title: lang === 'am' ? 'ባለሁለት ማረጋገጫ' : 'Maker-Checker',
                desc:
                  lang === 'am'
                    ? 'ፋይናንስ ያዘጋጃል፤ Admin ብቻ ያጸድቃል ወይም ውድቅ ያደርጋል።'
                    : 'Finance prepares processing; only Admin approves or rejects.',
              },
              {
                icon: History,
                title: lang === 'am' ? 'ቋሚ ኦዲት መዝገብ' : 'Append-Only Audit',
                desc:
                  lang === 'am'
                    ? 'እያንዳንዱ መጠን ለውጥ እና ድርጊት ከምክንያቱ ጋር ይቀመጣል።'
                    : 'Every create, edit diff, approval & rejection is permanent.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-[#F9FAFB] border border-[#E4E7EC] rounded-2xl p-4 space-y-1"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[#064E3B]">
                  <item.icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-[11px] text-[#475467] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Payment Method Breakdown */}
            <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'በክፍያ መንገድ' : 'Disbursements by Method'}
                </h3>
                <button
                  type="button"
                  onClick={exportLedgerCsv}
                  className="min-h-[34px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
              <div className="p-5 space-y-4">
                {totals.byMethod.map((row) => {
                  const pct =
                    totals.totalPaid > 0 ? Math.round((row.sum / totals.totalPaid) * 100) : 0;
                  return (
                    <div key={row.method} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#344054]">
                          {t.paymentMethods[row.method]} ({row.count})
                        </span>
                        <span className="font-bold text-[#101828] tabular-nums">
                          {formatEtb(row.sum, lang)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F2F4F7] overflow-hidden">
                        <div
                          className="h-full bg-[#064E3B] rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-3 border-t border-[#F2F4F7] flex items-center justify-between text-xs">
                  <span className="text-[#667085]">
                    {lang === 'am' ? 'ጠቅላላ የጸደቁ የስራ መዝገቦች' : 'Total Approved Work Logs'}
                  </span>
                  <span className="font-bold text-[#101828] tabular-nums">
                    {formatEtb(totals.totalApprovedLogsEtb, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#667085]">
                    {lang === 'am' ? 'ጠቅላላ የተስማሙ ስራዎች' : 'Active Jobs Value'}
                  </span>
                  <span className="font-semibold text-[#475467] tabular-nums">
                    {formatEtb(totals.totalAgreedJobsEtb, lang)}
                  </span>
                </div>
              </div>
            </section>

            {/* Processing Queue Awaiting Admin */}
            <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {t.processingPayments} ({totals.processingCount})
                </h3>
                <button
                  type="button"
                  onClick={() => setSection('record')}
                  className="min-h-[34px] px-3 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{t.recordPayment}</span>
                </button>
              </div>
              {totals.processingCount === 0 ? (
                <div className="p-8 text-center text-xs text-[#667085]">
                  {lang === 'am' ? 'በሂደት ላይ ያለ ክፍያ የለም።' : 'No pending processing payments.'}
                </div>
              ) : (
                <div className="divide-y divide-[#F2F4F7]">
                  {payments
                    .filter((p) => p.status === 'processing')
                    .slice(0, 8)
                    .map((p) => {
                      const flags = flaggedPaymentIds.get(p.paymentId) ?? [];
                      return (
                        <div
                          key={p.paymentId}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#101828] truncate flex items-center gap-1.5">
                              <span>{p.workerName}</span>
                              {flags.length > 0 && (
                                <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
                              )}
                            </div>
                            <div className="text-xs text-[#667085]">
                              {p.periodLabel} · {t.paymentMethods[p.method]}
                              {p.reference ? ` · #${p.reference}` : ` · (${lang === 'am' ? 'ደረሰኝ የለም' : 'No ref'})`}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span className="text-sm font-bold text-[#B45309] tabular-nums">
                              {formatEtb(p.amountEtb, lang)}
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditPayment(p)}
                              className="min-h-[34px] px-2.5 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#344054]"
                            >
                              {t.edit}
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === p.paymentId}
                                  onClick={() => openApproveModal(p)}
                                  className="min-h-[34px] px-3 rounded-lg bg-[#0F5132] text-white text-xs font-semibold"
                                >
                                  {t.approve}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === p.paymentId}
                                  onClick={() => openRejectModal(p)}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-semibold"
                                >
                                  {t.reject}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Section: Record New Payment */}
      {section === 'record' && (
        <form
          onSubmit={(e) => void handleRecordPayment(e)}
          className="max-w-2xl bg-white border border-[#E4E7EC] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[#101828]">{t.recordNewPayment}</h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#064E3B]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{lang === 'am' ? 'ጸረ-ድግግሞሽ ንቁ' : 'Duplicate Lock Active'}</span>
            </span>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#B91C1C] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1.5">
              {t.selectWorker}
            </label>
            <select
              required
              value={payWorkerId}
              onChange={(e) => setPayWorkerId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
            >
              {workers.map((w) => {
                const bal = balances.find((b) => b.worker.workerId === w.workerId)?.balanceEtb ?? 0;
                return (
                  <option key={w.workerId} value={w.workerId}>
                    {w.displayName} — {t.roles[w.roleLabel]}
                    {bal > 0 ? ` (${formatEtb(bal, lang)})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Live Worker Reconciliation Box */}
          {selectedWorkerBalance && (
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[#667085]">{lang === 'am' ? 'የጸደቀ ስራ' : 'Approved'}</div>
                <div className="font-bold text-[#101828] tabular-nums">
                  {formatEtb(selectedWorkerBalance.approvedLogsEtb, lang)}
                </div>
              </div>
              <div>
                <div className="text-[#667085]">{lang === 'am' ? 'የተከፈለ' : 'Paid'}</div>
                <div className="font-bold text-[#0F5132] tabular-nums">
                  {formatEtb(selectedWorkerBalance.paidEtb, lang)}
                </div>
              </div>
              <div>
                <div className="text-[#667085]">{t.paymentStatuses.processing}</div>
                <div className="font-bold text-[#B45309] tabular-nums">
                  {formatEtb(selectedWorkerBalance.processingEtb, lang)}
                </div>
              </div>
              <div>
                <div className="text-[#667085]">{lang === 'am' ? 'ቀሪ ሊከፈል' : 'Available'}</div>
                <div className="font-bold text-[#064E3B] tabular-nums">
                  {formatEtb(selectedWorkerBalance.remainingAfterProcessingEtb, lang)}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.paymentAmount}
              </label>
              <input
                type="number"
                min={1}
                max={FIELD_LIMITS.paymentAmountMax}
                step="any"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.method}
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t.paymentMethods[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {recordNeedsJustification && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#92400E] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {selectedWorkerBalance && numericPayAmount > selectedWorkerBalance.remainingAfterProcessingEtb
                  ? lang === 'am'
                    ? `ማስጠንቀቂያ፡ ይህ መጠን ከቀሪ ሂሳቡ (${formatEtb(selectedWorkerBalance.remainingAfterProcessingEtb, lang)}) በላይ ነው! ምክንያት በማስታወሻው ላይ መጻፍ ግዴታ ነው።`
                    : `Warning: This exceeds the available balance (${formatEtb(selectedWorkerBalance.remainingAfterProcessingEtb, lang)}). Written justification is required below.`
                  : lang === 'am'
                    ? `ከፍተኛ ክፍያ (${formatEtb(HIGH_VALUE_THRESHOLD_ETB, lang)}+)፡ እባክዎ የክፍያ ምክንያቱን በማስታወሻው ላይ ይጻፉ።`
                    : `High-value payment (${formatEtb(HIGH_VALUE_THRESHOLD_ETB, lang)}+): please include a written justification below.`}
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1.5">
              {t.paymentPeriod}
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.periodLabel}
              value={payPeriod}
              onChange={(e) => setPayPeriod(e.target.value)}
              placeholder={lang === 'am' ? 'ምሳሌ፡ ታህሳስ 2026 - ሳምንት 4' : 'e.g. Dec 2026 - Week 4'}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#344054]">
                  {t.paymentReference}{' '}
                  {isReferenceRequired(payMethod) && <span className="text-[#B91C1C]">*</span>}
                </label>
                {payMethod === 'cash' && (
                  <button
                    type="button"
                    onClick={() => setPayRef(suggestCashVoucherRef())}
                    className="text-[11px] font-semibold text-[#064E3B] hover:underline"
                  >
                    {lang === 'am' ? 'ቫውቸር ቁጥር ፍጠር' : 'Generate Voucher'}
                  </button>
                )}
              </div>
              <input
                type="text"
                required={isReferenceRequired(payMethod)}
                minLength={isReferenceRequired(payMethod) ? 3 : undefined}
                maxLength={FIELD_LIMITS.reference}
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder={
                  payMethod === 'cash' ? 'CASH-20261229-1234' : lang === 'am' ? 'Transaction / ደረሰኝ ቁጥር' : 'Transaction / receipt ID'
                }
                className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-mono ${
                  recordDuplicateMatch ? 'border-[#B91C1C] bg-red-50' : 'border-[#D0D5DD]'
                }`}
              />
              {recordDuplicateMatch && (
                <p className="mt-1 text-[11px] font-medium text-[#B91C1C]">
                  {lang === 'am'
                    ? `ድግግሞሽ! ቀድሞ ለ${recordDuplicateMatch.workerName} (${formatEtb(recordDuplicateMatch.amountEtb, lang)}) ተመዝግቧል።`
                    : `Duplicate! Already used for ${recordDuplicateMatch.workerName} (${formatEtb(recordDuplicateMatch.amountEtb, lang)}).`}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.paymentStatus}
              </label>
              {isAdmin ? (
                <select
                  value={payStatus}
                  onChange={(e) => setPayStatus(e.target.value as 'paid' | 'processing')}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  <option value="paid">{t.paymentStatuses.paid}</option>
                  <option value="processing">{t.paymentStatuses.processing}</option>
                </select>
              ) : (
                <div className="w-full min-h-[44px] px-3 rounded-xl border border-[#E4E7EC] bg-[#F6F7F8] text-sm text-[#475467] flex items-center">
                  {t.paymentStatuses.processing}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1.5">
              {t.paymentNote} {recordNeedsJustification && <span className="text-[#B91C1C]">*</span>}
            </label>
            <input
              type="text"
              required={recordNeedsJustification}
              minLength={recordNeedsJustification ? 5 : undefined}
              maxLength={FIELD_LIMITS.adminNote}
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder={
                recordNeedsJustification
                  ? lang === 'am'
                    ? 'ከቀሪ ሂሳብ በላይ / ከፍተኛ ክፍያ ምክንያት...'
                    : 'Justification for overpayment or high value...'
                  : undefined
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingPay || workers.length === 0 || Boolean(recordDuplicateMatch)}
            className="w-full min-h-[48px] rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white text-sm font-semibold"
          >
            {savingPay ? t.saving : isAdmin ? t.recordPayment : t.submitForAdminApproval}
          </button>
          <p className="text-[11px] text-[#667085] text-center">
            {isAdmin
              ? lang === 'am'
                ? '«ተከፍሏል» ተብሎ የተመዘገበ ክፍያ ወዲያውኑ ይቆለፋል፤ መቀየርም ሆነ መሰረዝ አይቻልም።'
                : 'Payments saved as Paid are immediately locked and cannot be edited or deleted.'
              : t.adminApprovesFinal}
          </p>
        </form>
      )}

      {/* Section: Full Payment Ledger */}
      {section === 'ledger' && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'am' ? 'ስም፣ ማመሳከሪያ ወይም ወቅት...' : 'Search worker, ref, period...'}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentStatus)}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium"
              >
                <option value="all">{t.all}</option>
                <option value="paid">{t.paymentStatuses.paid}</option>
                <option value="processing">{t.paymentStatuses.processing}</option>
                <option value="rejected">{t.paymentStatuses.rejected}</option>
              </select>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium"
              >
                <option value="all">
                  {t.method}: {t.all}
                </option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t.paymentMethods[m]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setFlaggedOnly((prev) => !prev)}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                  flaggedOnly
                    ? 'border-[#B91C1C] bg-red-50 text-[#B91C1C]'
                    : 'border-[#D0D5DD] text-[#344054] hover:bg-[#F6F7F8]'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{lang === 'am' ? 'የተጠቆሙ ብቻ' : 'Flagged Only'}</span>
              </button>
              <button
                type="button"
                onClick={exportLedgerCsv}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">{t.noPaymentsTitle}</div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {filteredPayments.map((p) => {
                const flags = flaggedPaymentIds.get(p.paymentId) ?? [];
                const isLocked = p.status === 'paid' || p.status === 'rejected';
                return (
                  <div
                    key={p.paymentId}
                    className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      p.status === 'rejected' ? 'bg-red-50/30' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
                        <span
                          className={`font-semibold ${
                            p.status === 'paid'
                              ? 'text-[#0F5132]'
                              : p.status === 'rejected'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {t.paymentStatuses[p.status]}
                        </span>
                        <span>· {t.paymentMethods[p.method]}</span>
                        <span>· {p.periodLabel}</span>
                        <span>· {formatRelativeTime(p.createdAt, lang)}</span>
                        {(p.editCount ?? 0) > 0 && (
                          <span className="text-[#B45309] font-medium">
                            · {lang === 'am' ? `${p.editCount}× ተስተካክሏል` : `${p.editCount}× edited`}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[#101828] flex flex-wrap items-center gap-2">
                        <span>{p.workerName}</span>
                        {isLocked && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475467]">
                            <Lock className="w-3 h-3" />
                            {lang === 'am' ? 'የተቆለፈ' : 'Locked'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#667085]">
                        {p.reference ? (
                          <span className="font-mono">#{p.reference}</span>
                        ) : (
                          <span className="text-[#B45309]">
                            {lang === 'am' ? 'ደረሰኝ የለም' : 'No reference'}
                          </span>
                        )}
                        {p.recordedByName && ` · ${lang === 'am' ? 'መዝጋቢ' : 'By'}: ${p.recordedByName}`}
                        {p.approvedByName &&
                          ` · ${
                            p.status === 'rejected'
                              ? lang === 'am'
                                ? 'ውድቅ ያደረገ'
                                : 'Rejected by'
                              : lang === 'am'
                                ? 'ያጸደቀ'
                                : 'Approved by'
                          }: ${p.approvedByName}`}
                      </div>
                      {p.note && <div className="text-xs text-[#475467]">{p.note}</div>}
                      {p.status === 'rejected' && p.rejectionReason && (
                        <div className="text-xs font-medium text-[#B91C1C]">
                          {lang === 'am' ? 'ምክንያት፡ ' : 'Reason: '}
                          {p.rejectionReason}
                        </div>
                      )}
                      {flags.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {flags.map((f) => (
                            <span
                              key={f.id}
                              className={`text-[11px] font-medium inline-flex items-center gap-1 ${
                                f.severity === 'critical' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {lang === 'am' ? f.detailAm : f.detailEn}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className={`text-base font-bold tabular-nums mr-1 ${
                          p.status === 'rejected' ? 'line-through text-[#667085]' : 'text-[#101828]'
                        }`}
                      >
                        {formatEtb(p.amountEtb, lang)}
                      </span>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => startEditPayment(p)}
                          aria-label={t.edit}
                          className="min-h-[36px] min-w-[36px] rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-[#344054] flex items-center justify-center"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isAdmin && p.status === 'processing' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === p.paymentId}
                            onClick={() => openApproveModal(p)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#0F5132] text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.paymentStatuses.paid}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.paymentId}
                            onClick={() => openRejectModal(p)}
                            aria-label={t.reject}
                            className="min-h-[36px] px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>{t.reject}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section: Worker Balances Reconciliation */}
      {section === 'balances' && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'am' ? 'ሰራተኛ ፈልግ...' : 'Search worker...'}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] text-xs"
              />
            </div>
            <button
              type="button"
              onClick={exportBalancesCsv}
              className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-center"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>

          <div className="divide-y divide-[#F2F4F7]">
            {balances.map((row) => (
              <div
                key={row.worker.workerId}
                className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  row.overpaidEtb > 0 ? 'bg-red-50/40' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#101828] truncate flex items-center gap-1.5">
                    <span>{row.worker.displayName}</span>
                    {row.overpaidEtb > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C]">
                        <AlertTriangle className="w-3 h-3" />
                        {lang === 'am'
                          ? `ከመጠን በላይ +${formatEtb(row.overpaidEtb, lang)}`
                          : `Overpaid +${formatEtb(row.overpaidEtb, lang)}`}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#667085] tabular-nums">
                    {t.roles[row.worker.roleLabel]} · {lang === 'am' ? 'የጸደቀ' : 'Approved'}:{' '}
                    {formatEtb(row.approvedLogsEtb, lang)} · {lang === 'am' ? 'የተከፈለ' : 'Paid'}:{' '}
                    {formatEtb(row.paidEtb, lang)}
                    {row.processingEtb > 0
                      ? ` · ${t.paymentStatuses.processing}: ${formatEtb(row.processingEtb, lang)}`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-[11px] text-[#667085]">
                      {lang === 'am' ? 'ቀሪ ሂሳብ' : 'Balance'}
                    </div>
                    <div className="text-sm font-bold text-[#064E3B] tabular-nums">
                      {formatEtb(row.balanceEtb, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPayWorkerId(row.worker.workerId);
                      setPayAmount(row.balanceEtb > 0 ? String(row.balanceEtb) : '');
                      setSection('record');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {t.recordPayment}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section: Immutable Audit Trail */}
      {section === 'audit' && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder={
                  lang === 'am' ? 'ፈጻሚ፣ ሰራተኛ፣ ደረሰኝ ወይም ምክንያት...' : 'Actor, worker, ref, or reason...'
                }
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value as 'all' | FinanceAuditAction)}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium"
              >
                <option value="all">{t.all}</option>
                <option value="payment_created">{actionLabel('payment_created')}</option>
                <option value="payment_edited">{actionLabel('payment_edited')}</option>
                <option value="payment_approved">{actionLabel('payment_approved')}</option>
                <option value="payment_rejected">{actionLabel('payment_rejected')}</option>
                <option value="duplicate_blocked">{actionLabel('duplicate_blocked')}</option>
              </select>
              <button
                type="button"
                onClick={exportAuditCsv}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-[#F9FAFB] border-b border-[#E4E7EC] flex items-center gap-1.5 text-[11px] text-[#475467]">
            <Lock className="w-3.5 h-3.5 text-[#064E3B] shrink-0" />
            <span>
              {lang === 'am'
                ? 'ይህ መዝገብ የማይሰረዝና የማይቀየር ነው (Admin ጨምሮ ማንም ማጥፋት አይችልም)።'
                : 'Append-only immutable record — nobody (including Admin) can edit or delete audit entries.'}
            </span>
          </div>

          {filteredAuditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">
              {lang === 'am' ? 'እስካሁን የተመዘገበ የኦዲት እንቅስቃሴ የለም።' : 'No audit entries recorded yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {filteredAuditLogs.map((entry) => {
                const actionColor =
                  entry.action === 'payment_approved'
                    ? 'text-[#0F5132]'
                    : entry.action === 'payment_rejected' || entry.action === 'duplicate_blocked'
                      ? 'text-[#B91C1C]'
                      : entry.action === 'payment_edited'
                        ? 'text-[#B45309]'
                        : 'text-[#064E3B]';
                return (
                  <div
                    key={entry.auditId}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className={`font-semibold ${actionColor}`}>
                          {actionLabel(entry.action)}
                        </span>
                        <span className="text-[#667085]">
                          · {entry.actorName} ({entry.actorRole === 'admin' ? 'Admin' : 'Finance'})
                        </span>
                        <span className="text-[#667085] tabular-nums">
                          · {formatTimestamp(entry.createdAt, lang)}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-[#101828]">
                        {entry.workerName} · {t.paymentMethods[entry.method]}
                        {entry.reference ? (
                          <span className="font-mono text-xs text-[#475467]"> #{entry.reference}</span>
                        ) : null}
                      </div>
                      {entry.reason && (
                        <div className="text-xs text-[#475467]">{entry.reason}</div>
                      )}
                    </div>

                    <div className="text-left sm:text-right shrink-0 tabular-nums text-xs">
                      {entry.action === 'payment_edited' ? (
                        <div className="font-bold text-[#B45309]">
                          {formatEtb(entry.previousAmountEtb, lang)} →{' '}
                          {formatEtb(entry.newAmountEtb, lang)}
                        </div>
                      ) : entry.action === 'payment_rejected' ? (
                        <div className="font-bold text-[#B91C1C] line-through">
                          {formatEtb(entry.previousAmountEtb, lang)}
                        </div>
                      ) : (
                        <div className="font-bold text-[#101828]">
                          {formatEtb(entry.newAmountEtb, lang)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Edit Processing Payment Modal (Mandatory Reason Logged to Audit) */}
      {editingPayment && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="w-full max-w-md bg-white rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#101828]">
                {t.edit}: {editingPayment.workerName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                aria-label={t.close}
                className="p-1.5 rounded-lg hover:bg-[#F2F4F7]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {editError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                {editError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.paymentAmount}
                </label>
                <input
                  type="number"
                  min={1}
                  max={FIELD_LIMITS.paymentAmountMax}
                  step="any"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.method}
                </label>
                <select
                  value={editMethod}
                  onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {t.paymentMethods[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.paymentPeriod}
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.periodLabel}
                value={editPeriod}
                onChange={(e) => setEditPeriod(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.paymentReference}{' '}
                {isReferenceRequired(editMethod) && <span className="text-[#B91C1C]">*</span>}
              </label>
              <input
                type="text"
                required={isReferenceRequired(editMethod)}
                minLength={isReferenceRequired(editMethod) ? 3 : undefined}
                maxLength={FIELD_LIMITS.reference}
                value={editRef}
                onChange={(e) => setEditRef(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.paymentNote}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.adminNote}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {lang === 'am' ? 'የማስተካከያ ምክንያት (ግዴታ)' : 'Reason for Edit (Required)'}{' '}
                <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={FIELD_LIMITS.reason}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder={lang === 'am' ? 'ለውጡ በኦዲት መዝገብ ይቀመጣል...' : 'Logged permanently in Audit Trail...'}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#D0D5DD] text-xs font-medium"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold"
              >
                {savingEdit ? t.saving : t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Approve Confirmation Modal */}
      {approvingPayment && (() => {
        const bal = computeWorkerBalance(approvingPayment.workerId, workLogs, payments);
        const wouldOverpay = bal.paidEtb + approvingPayment.amountEtb > bal.approvedLogsEtb;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={(e) => void confirmApprovePayment(e)}
              className="w-full max-w-md bg-white rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#101828]">
                  {lang === 'am' ? 'ክፍያ ማጽደቅ እና መቆለፍ' : 'Approve & Lock Payment'}
                </h3>
                <button
                  type="button"
                  onClick={() => setApprovingPayment(null)}
                  aria-label={t.close}
                  className="p-1.5 rounded-lg hover:bg-[#F2F4F7]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {approvalError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                  {approvalError}
                </div>
              )}
              <div className="rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#667085]">{lang === 'am' ? 'ሰራተኛ' : 'Worker'}</span>
                  <span className="font-semibold text-[#101828]">{approvingPayment.workerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">{t.paymentAmount}</span>
                  <span className="font-bold text-[#0F5132] tabular-nums">
                    {formatEtb(approvingPayment.amountEtb, lang)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">{t.method}</span>
                  <span className="text-[#101828]">{t.paymentMethods[approvingPayment.method]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">{t.paymentReference}</span>
                  <span className="font-mono text-[#101828]">
                    {approvingPayment.reference || '—'}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-[#E4E7EC] flex justify-between">
                  <span className="text-[#667085]">
                    {lang === 'am' ? 'የጸደቀ ስራ / የተከፈለ' : 'Approved / Paid'}
                  </span>
                  <span className="tabular-nums text-[#344054]">
                    {formatEtb(bal.approvedLogsEtb, lang)} / {formatEtb(bal.paidEtb, lang)}
                  </span>
                </div>
              </div>
              {wouldOverpay && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#92400E] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {lang === 'am'
                      ? 'ማስጠንቀቂያ፡ ይህ ክፍያ ከጸደቀው የስራ መጠን ይበልጣል። እባክዎ በጥንቃቄ ያረጋግጡ።'
                      : 'Warning: Approving this brings paid total above approved work logs.'}
                  </span>
                </div>
              )}
              <div className="p-2.5 rounded-lg bg-[#ECFDF3] border border-[#ABEFC6] text-[11px] text-[#067647] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === 'am'
                    ? 'ካጸደቁ በኋላ መቀየርም ሆነ መሰረዝ አይቻልም።'
                    : 'Once approved, this record is permanently locked.'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {lang === 'am' ? 'የማጽደቂያ ማስታወሻ (አማራጭ)' : 'Approval Note (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.reason}
                  value={approvalNote}
                  onChange={(e) => setApprovalNote(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setApprovingPayment(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-[#D0D5DD] text-xs font-medium"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busyId === approvingPayment.paymentId}
                  className="min-h-[40px] px-5 rounded-xl bg-[#0F5132] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{lang === 'am' ? 'አጽድቅ እና ቆልፍ' : 'Approve & Lock'}</span>
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Admin Reject Modal (Replaces Silent Deletion) */}
      {rejectingPayment && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void confirmRejectPayment(e)}
            className="w-full max-w-md bg-white rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#B91C1C]">
                {lang === 'am' ? 'ክፍያ ውድቅ ማድረግ' : 'Reject Payment'}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingPayment(null)}
                aria-label={t.close}
                className="p-1.5 rounded-lg hover:bg-[#F2F4F7]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {rejectError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                {rejectError}
              </div>
            )}
            <p className="text-xs text-[#475467]">
              {lang === 'am'
                ? `${rejectingPayment.workerName} — ${formatEtb(rejectingPayment.amountEtb, lang)}። መረጃው አይጠፋም፤ «ውድቅ የተደረገ» ተብሎ ከምክንያቱ ጋር በኦዲት መዝገብ ይቀመጣል።`
                : `${rejectingPayment.workerName} — ${formatEtb(rejectingPayment.amountEtb, lang)}. Records are never deleted; this will be locked as Rejected with your reason.`}
            </p>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {lang === 'am' ? 'ውድቅ የሚደረግበት ምክንያት (ግዴታ)' : 'Rejection Reason (Required)'}{' '}
                <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={FIELD_LIMITS.reason}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={
                  lang === 'am'
                    ? 'ምሳሌ፡ የደረሰኝ ቁጥር አልተገኘም / ስህተት መጠን'
                    : 'e.g. Receipt not found / incorrect amount'
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRejectingPayment(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#D0D5DD] text-xs font-medium"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={busyId === rejectingPayment.paymentId}
                className="min-h-[40px] px-5 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{lang === 'am' ? 'ውድቅ አድርግ' : 'Reject Payment'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
