import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Banknote,
  CheckCircle2,
  Download,
  Edit3,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Translations } from '../i18n';
import {
  clampNumber,
  clampText,
  formatEtb,
  formatRelativeTime,
  todayIsoDate,
} from '../lib/format';
import {
  FIELD_LIMITS,
  PAYMENT_METHODS,
  type AppLanguage,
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

type FinanceSection = 'overview' | 'record' | 'ledger' | 'balances';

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
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  // Record payment form
  const [payWorkerId, setPayWorkerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('telebirr');
  const [payRef, setPayRef] = useState('');
  const [payPeriod, setPayPeriod] = useState('');
  const [payStatus, setPayStatus] = useState<PaymentStatus>(isAdmin ? 'paid' : 'processing');
  const [payNote, setPayNote] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Edit processing payment modal
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('telebirr');
  const [editRef, setEditRef] = useState('');
  const [editPeriod, setEditPeriod] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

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

    return () => {
      unsubWorkers();
      unsubJobs();
      unsubLogs();
      unsubPayments();
    };
  }, [authReady, canAccessFinance, user]);

  useEffect(() => {
    if (workers.length > 0 && !payWorkerId) setPayWorkerId(workers[0].workerId);
  }, [workers, payWorkerId]);

  useEffect(() => {
    if (!isAdmin && payStatus !== 'processing') setPayStatus('processing');
  }, [isAdmin, payStatus]);

  const totals = useMemo(() => {
    const totalPaid = payments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + p.amountEtb, 0);
    const totalProcessing = payments
      .filter((p) => p.status === 'processing')
      .reduce((sum, p) => sum + p.amountEtb, 0);
    const processingCount = payments.filter((p) => p.status === 'processing').length;
    const totalApprovedLogsEtb = workLogs
      .filter((l) => l.status === 'approved')
      .reduce((sum, l) => sum + l.requestedAmountEtb, 0);
    const totalAgreedJobsEtb = jobs
      .filter((j) => j.status !== 'cancelled')
      .reduce((sum, j) => sum + j.payoutEtb, 0);
    const estimatedRemaining = Math.max(0, totalApprovedLogsEtb - totalPaid);

    const byMethod = PAYMENT_METHODS.map((method) => {
      const sum = payments
        .filter((p) => p.method === method && p.status === 'paid')
        .reduce((acc, p) => acc + p.amountEtb, 0);
      const count = payments.filter((p) => p.method === method).length;
      return { method, sum, count };
    });

    return {
      totalPaid,
      totalProcessing,
      processingCount,
      totalApprovedLogsEtb,
      totalAgreedJobsEtb,
      estimatedRemaining,
      byMethod,
      paymentsCount: payments.length,
    };
  }, [payments, workLogs, jobs]);

  const balances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workers
      .filter((w) => !q || `${w.displayName} ${w.email} ${w.phone}`.toLowerCase().includes(q))
      .map((w) => {
        const approvedLogsEtb = workLogs
          .filter((l) => l.workerId === w.workerId && l.status === 'approved')
          .reduce((sum, l) => sum + l.requestedAmountEtb, 0);
        const agreedJobsEtb = jobs
          .filter((j) => j.workerId === w.workerId && j.status !== 'cancelled')
          .reduce((sum, j) => sum + j.payoutEtb, 0);
        const paidEtb = payments
          .filter((p) => p.workerId === w.workerId && p.status === 'paid')
          .reduce((sum, p) => sum + p.amountEtb, 0);
        const processingEtb = payments
          .filter((p) => p.workerId === w.workerId && p.status === 'processing')
          .reduce((sum, p) => sum + p.amountEtb, 0);
        const balanceEtb = Math.max(0, approvedLogsEtb - paidEtb);
        return {
          worker: w,
          approvedLogsEtb,
          agreedJobsEtb,
          paidEtb,
          processingEtb,
          balanceEtb,
        };
      })
      .sort((a, b) => b.balanceEtb - a.balanceEtb || b.processingEtb - a.processingEtb);
  }, [workers, workLogs, jobs, payments, searchQuery]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (methodFilter !== 'all' && p.method !== methodFilter) return false;
      if (
        q &&
        !`${p.workerName} ${p.periodLabel} ${p.reference} ${p.note}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [payments, statusFilter, methodFilter, searchQuery]);

  function exportLedgerCsv() {
    downloadCsv(
      `kas-finance-ledger-${todayIsoDate()}.csv`,
      ['Worker', 'Amount ETB', 'Method', 'Reference', 'Period', 'Status', 'Note'],
      filteredPayments.map((p) => [
        p.workerName,
        p.amountEtb,
        t.paymentMethods[p.method],
        p.reference,
        p.periodLabel,
        p.status,
        p.note,
      ])
    );
  }

  function exportBalancesCsv() {
    downloadCsv(
      `kas-finance-balances-${todayIsoDate()}.csv`,
      ['Worker', 'Department', 'Approved Logs ETB', 'Agreed Jobs ETB', 'Paid ETB', 'Processing ETB', 'Balance ETB'],
      balances.map((b) => [
        b.worker.displayName,
        t.roles[b.worker.roleLabel],
        b.approvedLogsEtb,
        b.agreedJobsEtb,
        b.paidEtb,
        b.processingEtb,
        b.balanceEtb,
      ])
    );
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const target = workers.find((w) => w.workerId === payWorkerId);
    const amount = clampNumber(Number(payAmount || 0), 0, FIELD_LIMITS.paymentAmountMax);
    if (!target || amount <= 0 || !payPeriod.trim()) return;

    setSavingPay(true);
    setFeedback(null);
    const effectiveStatus: PaymentStatus = isAdmin ? payStatus : 'processing';
    try {
      const ref = doc(collection(db, 'payments'));
      await setDoc(ref, {
        paymentId: ref.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        amountEtb: amount,
        method: payMethod,
        reference: clampText(payRef, FIELD_LIMITS.reference),
        periodLabel: clampText(payPeriod, FIELD_LIMITS.periodLabel),
        note: clampText(payNote, FIELD_LIMITS.adminNote),
        status: effectiveStatus,
        recordedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPayAmount('');
      setPayRef('');
      setPayPeriod('');
      setPayNote('');
      setFeedback(
        isAdmin
          ? lang === 'am'
            ? `ክፍያው ለ${target.displayName} ተመዝግቧል።`
            : `Payment recorded for ${target.displayName}.`
          : lang === 'am'
            ? `ክፍያው ለ${target.displayName} ተዘጋጅቶ ለAdmin ማጽደቂያ ተልኳል።`
            : `Payment for ${target.displayName} submitted for Admin approval.`
      );
      setSection('ledger');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'payments');
    } finally {
      setSavingPay(false);
    }
  }

  function startEditPayment(p: PaymentRecord) {
    setEditingPayment(p);
    setEditAmount(String(p.amountEtb));
    setEditMethod(p.method);
    setEditRef(p.reference);
    setEditPeriod(p.periodLabel);
    setEditNote(p.note);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingPayment) return;
    const amount = clampNumber(Number(editAmount || 0), 0, FIELD_LIMITS.paymentAmountMax);
    if (amount <= 0 || !editPeriod.trim()) return;

    setSavingEdit(true);
    try {
      await updateDoc(doc(db, 'payments', editingPayment.paymentId), {
        amountEtb: amount,
        method: editMethod,
        reference: clampText(editRef, FIELD_LIMITS.reference),
        periodLabel: clampText(editPeriod, FIELD_LIMITS.periodLabel),
        note: clampText(editNote, FIELD_LIMITS.adminNote),
        updatedAt: serverTimestamp(),
      });
      setEditingPayment(null);
      setFeedback(lang === 'am' ? 'የክፍያ መረጃው ተዘምኗል።' : 'Payment record updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${editingPayment.paymentId}`);
    } finally {
      setSavingEdit(false);
    }
  }

  async function markPaymentPaid(paymentId: string) {
    if (!isAdmin) return;
    setBusyId(paymentId);
    try {
      await updateDoc(doc(db, 'payments', paymentId), {
        status: 'paid',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${paymentId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function deletePayment(paymentId: string) {
    if (!isAdmin) return;
    setBusyId(paymentId);
    try {
      await deleteDoc(doc(db, 'payments', paymentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `payments/${paymentId}`);
    } finally {
      setBusyId(null);
    }
  }

  const navButtons: { key: FinanceSection; label: string }[] = [
    { key: 'overview', label: lang === 'am' ? 'አጠቃላይ እይታ' : 'Overview' },
    { key: 'record', label: lang === 'am' ? 'ክፍያ መዝግብ' : 'Record Payment' },
    {
      key: 'ledger',
      label: `${lang === 'am' ? 'የክፍያ መዝገብ' : 'Ledger'} (${totals.paymentsCount})`,
    },
    { key: 'balances', label: lang === 'am' ? 'ቀሪ ሂሳቦች' : 'Balances' },
  ];

  if (!canAccessFinance) return null;

  return (
    <div className="space-y-5">
      {/* Finance Office Hero Header */}
      <section className="bg-[#064E3B] text-white rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75">
              <Banknote className="w-3.5 h-3.5" />
              <span>
                {lang === 'am'
                  ? 'የፋይናንስ ቢሮ — የገንዘብ መቆጣጠሪያ'
                  : 'Finance Office — Money & Payout Control'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {lang === 'am'
                ? 'የክፍያዎች፣ ቀሪ ሂሳቦች እና ወጪዎች ማዕከል'
                : 'Payments, Balances & Disbursement Desk'}
            </h2>
            <p className="text-xs text-white/80 max-w-2xl leading-relaxed">
              {lang === 'am'
                ? 'የገንዘብ መጠን መከታተል እና ክፍያ መመዝገብ የሚችሉት የፋይናንስ ቢሮ እና Admin ብቻ ናቸው። የመጨረሻ ክፍያ ማጽደቂያ («ተከፍሏል») የሚሰጠው በAdmin ብቻ ነው።'
                : 'Restricted exclusively to Finance Office and Admin. Finance staff prepare and edit processing records; final Paid approval is Admin-only.'}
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
        <div className="p-3 rounded-xl bg-[#ECFDF3] border border-[#ABEFC6] text-xs font-medium text-[#067647]">
          {feedback}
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
              <div className="text-xs text-[#667085]">{t.approvedUnpaidEstimate}</div>
              <div className="mt-1.5 text-xl font-bold text-[#101828] tabular-nums">
                {formatEtb(totals.totalApprovedLogsEtb, lang)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'ጠቅላላ የተስማሙ ስራዎች' : 'Active Jobs Value'}
              </div>
              <div className="mt-1.5 text-xl font-bold text-[#101828] tabular-nums">
                {formatEtb(totals.totalAgreedJobsEtb, lang)}
              </div>
            </div>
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
                    .map((p) => (
                      <div
                        key={p.paymentId}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#101828] truncate">
                            {p.workerName}
                          </div>
                          <div className="text-xs text-[#667085]">
                            {p.periodLabel} · {t.paymentMethods[p.method]}
                            {p.reference ? ` · #${p.reference}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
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
                            <button
                              type="button"
                              disabled={busyId === p.paymentId}
                              onClick={() => void markPaymentPaid(p.paymentId)}
                              className="min-h-[34px] px-3 rounded-lg bg-[#0F5132] text-white text-xs font-semibold"
                            >
                              {t.approve}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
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
          <h3 className="text-base font-semibold text-[#101828]">{t.recordNewPayment}</h3>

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
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.paymentReference}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.reference}
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.paymentStatus}
              </label>
              {isAdmin ? (
                <select
                  value={payStatus}
                  onChange={(e) => setPayStatus(e.target.value as PaymentStatus)}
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
              {t.paymentNote}
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.adminNote}
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingPay || workers.length === 0}
            className="w-full min-h-[48px] rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white text-sm font-semibold"
          >
            {savingPay ? t.saving : isAdmin ? t.recordPayment : t.submitForAdminApproval}
          </button>
          {!isAdmin && (
            <p className="text-[11px] text-[#667085] text-center">{t.adminApprovesFinal}</p>
          )}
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
              </select>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium"
              >
                <option value="all">{t.method}: {t.all}</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t.paymentMethods[m]}
                  </option>
                ))}
              </select>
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
              {filteredPayments.map((p) => (
                <div
                  key={p.paymentId}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
                      <span
                        className={`font-semibold ${
                          p.status === 'paid' ? 'text-[#0F5132]' : 'text-[#B45309]'
                        }`}
                      >
                        {t.paymentStatuses[p.status]}
                      </span>
                      <span>· {t.paymentMethods[p.method]}</span>
                      <span>· {p.periodLabel}</span>
                      <span>· {formatRelativeTime(p.createdAt, lang)}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#101828]">{p.workerName}</div>
                    {(p.reference || p.note) && (
                      <div className="text-xs text-[#667085]">
                        {p.reference && <span className="font-mono">#{p.reference}</span>}
                        {p.reference && p.note ? ' · ' : ''}
                        {p.note}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-base font-bold text-[#101828] tabular-nums mr-1">
                      {formatEtb(p.amountEtb, lang)}
                    </span>
                    {(isAdmin || p.status === 'processing') && (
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
                      <button
                        type="button"
                        disabled={busyId === p.paymentId}
                        onClick={() => void markPaymentPaid(p.paymentId)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#0F5132] text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.paymentStatuses.paid}</span>
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={busyId === p.paymentId}
                        onClick={() => void deletePayment(p.paymentId)}
                        aria-label={t.delete}
                        className="min-h-[36px] min-w-[36px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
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
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#101828] truncate">
                    {row.worker.displayName}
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

      {/* Edit Processing Payment Modal */}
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
                {t.paymentReference}
              </label>
              <input
                type="text"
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
    </div>
  );
}
