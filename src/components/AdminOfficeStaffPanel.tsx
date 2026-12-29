import { useMemo, useState, type FormEvent } from 'react';
import {
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  EyeOff,
  Megaphone,
  Search,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { Translations } from '../i18n';
import {
  formatEtb,
  formatRelativeTime,
  getInitials,
} from '../lib/format';
import {
  FIELD_LIMITS,
  type AppLanguage,
  type FinanceStaffRecord,
  type JobRecord,
  type ManagerRecord,
  type OfficeNoticeRecord,
  type OfficeStaffRecord,
  type PaymentRecord,
  type WorkerRegistrationRecord,
} from '../types';

interface AdminOfficeStaffPanelProps {
  t: Translations;
  lang: AppLanguage;
  officeStaffList: OfficeStaffRecord[];
  managersList: ManagerRecord[];
  financeStaffList: FinanceStaffRecord[];
  registrations: WorkerRegistrationRecord[];
  jobs: JobRecord[];
  payments: PaymentRecord[];
  officeNotices: OfficeNoticeRecord[];
  busyId: string | null;
  onGrantOfficeStaff: (uid: string, name: string, email: string) => Promise<boolean>;
  onRevokeOfficeStaff: (staff: OfficeStaffRecord) => Promise<void>;
  onGrantManager: (uid: string, name: string, email: string) => Promise<boolean>;
  onRevokeManager: (manager: ManagerRecord) => Promise<void>;
  onGrantFinance: (uid: string, name: string, email: string) => Promise<boolean>;
  onRevokeFinance: (finance: FinanceStaffRecord) => Promise<void>;
  onReviewRegistration: (
    reg: WorkerRegistrationRecord,
    nextStatus: 'approved' | 'rejected'
  ) => Promise<void>;
  onApproveJob: (jobId: string, nextStatus: 'approved' | 'rejected') => Promise<void>;
  onMarkPaymentPaid: (paymentId: string) => Promise<void>;
  onToggleNoticeActive: (notice: OfficeNoticeRecord) => Promise<void>;
  onDeleteNotice: (noticeId: string) => Promise<void>;
}

interface StaffActivitySummary {
  registrations: WorkerRegistrationRecord[];
  pendingRegistrations: number;
  jobs: JobRecord[];
  pendingJobs: number;
  payments: PaymentRecord[];
  processingPayments: number;
  notices: OfficeNoticeRecord[];
  draftNotices: number;
  totalActions: number;
  totalPending: number;
  latestMillis: number;
}

function getMillis(ts: { toMillis?: () => number } | null | undefined): number {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
}

export function AdminOfficeStaffPanel({
  t,
  lang,
  officeStaffList,
  managersList,
  financeStaffList,
  registrations,
  jobs,
  payments,
  officeNotices,
  busyId,
  onGrantOfficeStaff,
  onRevokeOfficeStaff,
  onGrantManager,
  onRevokeManager,
  onGrantFinance,
  onRevokeFinance,
  onReviewRegistration,
  onApproveJob,
  onMarkPaymentPaid,
  onToggleNoticeActive,
  onDeleteNotice,
}: AdminOfficeStaffPanelProps) {
  const [staffUid, setStaffUid] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [mgrUid, setMgrUid] = useState('');
  const [mgrName, setMgrName] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [savingMgr, setSavingMgr] = useState(false);
  const [mgrError, setMgrError] = useState<string | null>(null);
  const [finUid, setFinUid] = useState('');
  const [finName, setFinName] = useState('');
  const [finEmail, setFinEmail] = useState('');
  const [savingFin, setSavingFin] = useState(false);
  const [finError, setFinError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedStaffId, setExpandedStaffId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [noticeFilter, setNoticeFilter] = useState<'all' | 'draft' | 'published'>('all');

  const activityByStaff = useMemo(() => {
    const map = new Map<string, StaffActivitySummary>();
    for (const staff of officeStaffList) {
      const staffRegs = registrations.filter((r) => r.submittedBy === staff.staffId);
      const staffJobs = jobs.filter((j) => j.createdBy === staff.staffId);
      const staffPayments = payments.filter((p) => p.recordedBy === staff.staffId);
      const staffNotices = officeNotices.filter((n) => n.createdBy === staff.staffId);

      const pendingRegistrations = staffRegs.filter((r) => r.approvalStatus === 'pending').length;
      const pendingJobs = staffJobs.filter((j) => j.approvalStatus === 'pending').length;
      const processingPayments = staffPayments.filter((p) => p.status === 'processing').length;
      const draftNotices = staffNotices.filter((n) => !n.active).length;

      const allTimes = [
        getMillis(staff.createdAt),
        ...staffRegs.map((r) => getMillis(r.createdAt)),
        ...staffJobs.map((j) => getMillis(j.createdAt)),
        ...staffPayments.map((p) => getMillis(p.createdAt)),
        ...staffNotices.map((n) => getMillis(n.createdAt)),
      ];

      map.set(staff.staffId, {
        registrations: staffRegs,
        pendingRegistrations,
        jobs: staffJobs,
        pendingJobs,
        payments: staffPayments,
        processingPayments,
        notices: staffNotices,
        draftNotices,
        totalActions: staffRegs.length + staffJobs.length + staffPayments.length + staffNotices.length,
        totalPending: pendingRegistrations + pendingJobs + processingPayments + draftNotices,
        latestMillis: allTimes.length ? Math.max(...allTimes) : 0,
      });
    }
    return map;
  }, [officeStaffList, registrations, jobs, payments, officeNotices]);

  const officeTotals = useMemo(() => {
    let pendingRegs = 0;
    let pendingJobs = 0;
    let processingPay = 0;
    let draftNotices = 0;
    for (const summary of activityByStaff.values()) {
      pendingRegs += summary.pendingRegistrations;
      pendingJobs += summary.pendingJobs;
      processingPay += summary.processingPayments;
      draftNotices += summary.draftNotices;
    }
    return {
      staffCount: officeStaffList.length,
      pendingRegs,
      pendingJobs,
      processingPay,
      draftNotices,
      totalSubmittedByOffice: Array.from(activityByStaff.values()).reduce(
        (sum, s) => sum + s.totalActions,
        0
      ),
    };
  }, [activityByStaff, officeStaffList.length]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return officeStaffList;
    return officeStaffList.filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.staffId.toLowerCase().includes(q)
    );
  }, [officeStaffList, searchQuery]);

  const filteredNotices = useMemo(() => {
    if (noticeFilter === 'draft') return officeNotices.filter((n) => !n.active);
    if (noticeFilter === 'published') return officeNotices.filter((n) => n.active);
    return officeNotices;
  }, [officeNotices, noticeFilter]);

  async function handleSubmitGrant(e: FormEvent) {
    e.preventDefault();
    const cleanUid = staffUid.trim();
    const cleanName = staffName.trim();
    const cleanEmail = staffEmail.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
      setStaffError(t.invalidUidMsg);
      return;
    }
    if (!cleanName) return;

    setSavingStaff(true);
    setStaffError(null);
    const ok = await onGrantOfficeStaff(cleanUid, cleanName, cleanEmail);
    setSavingStaff(false);
    if (ok) {
      setStaffUid('');
      setStaffName('');
      setStaffEmail('');
    }
  }

  async function handleSubmitGrantManager(e: FormEvent) {
    e.preventDefault();
    const cleanUid = mgrUid.trim();
    const cleanName = mgrName.trim();
    const cleanEmail = mgrEmail.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
      setMgrError(t.invalidUidMsg);
      return;
    }
    if (!cleanName) return;

    setSavingMgr(true);
    setMgrError(null);
    const ok = await onGrantManager(cleanUid, cleanName, cleanEmail);
    setSavingMgr(false);
    if (ok) {
      setMgrUid('');
      setMgrName('');
      setMgrEmail('');
    }
  }

  async function handleSubmitGrantFinance(e: FormEvent) {
    e.preventDefault();
    const cleanUid = finUid.trim();
    const cleanName = finName.trim();
    const cleanEmail = finEmail.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
      setFinError(t.invalidUidMsg);
      return;
    }
    if (!cleanName) return;

    setSavingFin(true);
    setFinError(null);
    const ok = await onGrantFinance(cleanUid, cleanName, cleanEmail);
    setSavingFin(false);
    if (ok) {
      setFinUid('');
      setFinName('');
      setFinEmail('');
    }
  }

  async function handleCopy(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-5">
      {/* Dedicated Office Staff Overview KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'ፈቃድ ያላቸው የቢሮ ሰራተኞች' : 'Authorized Office Staff'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#101828] tabular-nums">
            {officeTotals.staffCount}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'በቢሮ የተመዘገቡ (ጠቅላላ)' : 'Total Office Actions'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0F5132] tabular-nums">
            {officeTotals.totalSubmittedByOffice}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'ከቢሮ የቀረቡ ማጽደቂያዎች' : 'Pending from Office'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#B45309] tabular-nums">
            {officeTotals.pendingRegs + officeTotals.pendingJobs + officeTotals.processingPay}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'ረቂቅ መመሪያዎች' : 'Draft Notices'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1D2939] tabular-nums">
            {officeTotals.draftNotices}
          </div>
        </div>
      </section>

      {/* Authorized Managers (Read-only Supervision + Directives) */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <form
          onSubmit={(e) => void handleSubmitGrantManager(e)}
          className="p-5 space-y-3.5 border-b border-[#E4E7EC]"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F172A]" />
                <h3 className="text-sm font-semibold text-[#101828]">{t.addManagerTitle}</h3>
              </div>
              <span className="text-xs font-semibold text-[#475467] tabular-nums">
                {managersList.length}
              </span>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed">{t.addManagerDesc}</p>
          </div>

          {mgrError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
              {mgrError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={128}
              value={mgrUid}
              onChange={(e) => {
                setMgrUid(e.target.value);
                setMgrError(null);
              }}
              placeholder={t.staffUidLabel}
              className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] font-mono text-xs"
            />
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.displayName}
              value={mgrName}
              onChange={(e) => setMgrName(e.target.value)}
              placeholder={t.fullName}
              className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
            />
            <input
              type="email"
              maxLength={FIELD_LIMITS.email}
              value={mgrEmail}
              onChange={(e) => setMgrEmail(e.target.value)}
              placeholder={t.registerWorkerEmail}
              className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingMgr || !mgrUid.trim() || !mgrName.trim()}
              className="min-h-[42px] px-5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{savingMgr ? t.saving : t.grantManagerAccess}</span>
            </button>
          </div>
        </form>

        {managersList.length === 0 ? (
          <div className="p-5 text-center text-xs text-[#667085]">{t.noManagersYet}</div>
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {managersList.map((mgr) => (
              <div
                key={mgr.managerId}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {getInitials(mgr.displayName)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#101828] truncate">
                      {mgr.displayName}
                    </div>
                    <div className="text-xs text-[#667085] truncate">
                      {mgr.email || '-'} · {formatRelativeTime(mgr.createdAt, lang)}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                      <span className="font-mono truncate max-w-[220px]">{mgr.managerId}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(mgr.managerId)}
                        className="p-1 rounded hover:bg-[#F2F4F7] text-[#475467]"
                        aria-label={t.copyId}
                      >
                        {copiedId === mgr.managerId ? (
                          <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === mgr.managerId}
                  onClick={() => void onRevokeManager(mgr)}
                  className="min-h-[38px] px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  <span>{t.revokeAccess}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Authorized Finance Office Staff (Exclusive Money & Payments Access) */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <form
          onSubmit={(e) => void handleSubmitGrantFinance(e)}
          className="p-5 space-y-3.5 border-b border-[#E4E7EC]"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[#064E3B]" />
                <h3 className="text-sm font-semibold text-[#101828]">{t.addFinanceTitle}</h3>
              </div>
              <span className="text-xs font-semibold text-[#475467] tabular-nums">
                {financeStaffList.length}
              </span>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed">{t.addFinanceDesc}</p>
          </div>

          {finError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
              {finError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={128}
              value={finUid}
              onChange={(e) => {
                setFinUid(e.target.value);
                setFinError(null);
              }}
              placeholder={t.staffUidLabel}
              className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] font-mono text-xs"
            />
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.displayName}
              value={finName}
              onChange={(e) => setFinName(e.target.value)}
              placeholder={t.fullName}
              className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
            />
            <input
              type="email"
              maxLength={FIELD_LIMITS.email}
              value={finEmail}
              onChange={(e) => setFinEmail(e.target.value)}
              placeholder={t.registerWorkerEmail}
              className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingFin || !finUid.trim() || !finName.trim()}
              className="min-h-[42px] px-5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Banknote className="w-4 h-4" />
              <span>{savingFin ? t.saving : t.grantFinanceAccess}</span>
            </button>
          </div>
        </form>

        {financeStaffList.length === 0 ? (
          <div className="p-5 text-center text-xs text-[#667085]">{t.noFinanceStaffYet}</div>
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {financeStaffList.map((fin) => (
              <div
                key={fin.financeId}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#064E3B] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {getInitials(fin.displayName)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#101828] truncate">
                      {fin.displayName}
                    </div>
                    <div className="text-xs text-[#667085] truncate">
                      {fin.email || '-'} · {formatRelativeTime(fin.createdAt, lang)}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                      <span className="font-mono truncate max-w-[220px]">{fin.financeId}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(fin.financeId)}
                        className="p-1 rounded hover:bg-[#F2F4F7] text-[#475467]"
                        aria-label={t.copyId}
                      >
                        {copiedId === fin.financeId ? (
                          <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === fin.financeId}
                  onClick={() => void onRevokeFinance(fin)}
                  className="min-h-[38px] px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  <span>{t.revokeAccess}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Grant Office Staff Access Form */}
      <form
        onSubmit={(e) => void handleSubmitGrant(e)}
        className="bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-3.5"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#0F5132]" />
            <h3 className="text-sm font-semibold text-[#101828]">{t.addOfficeStaffTitle}</h3>
          </div>
          <p className="text-xs text-[#667085] leading-relaxed">{t.addOfficeStaffDesc}</p>
        </div>

        {staffError && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
            {staffError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            maxLength={128}
            value={staffUid}
            onChange={(e) => {
              setStaffUid(e.target.value);
              setStaffError(null);
            }}
            placeholder={t.staffUidLabel}
            className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] font-mono text-xs"
          />
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.displayName}
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder={t.fullName}
            className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
          />
          <input
            type="email"
            maxLength={FIELD_LIMITS.email}
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            placeholder={t.registerWorkerEmail}
            className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingStaff || !staffUid.trim() || !staffName.trim()}
            className="min-h-[42px] px-5 rounded-xl bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{savingStaff ? t.saving : t.grantOfficeAccess}</span>
          </button>
        </div>
      </form>

      {/* Office Staff Directory & Activity Audit */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#101828]">
              {lang === 'am' ? 'የቢሮ ሰራተኞች እና እንቅስቃሴ ቁጥጥር' : 'Office Staff Activity Monitor'}
            </h3>
            <p className="text-xs text-[#667085] mt-0.5">
              {lang === 'am'
                ? 'እያንዳንዱ የቢሮ ሰራተኛ ያቀረበውን ምዝገባ፣ ስራ እና ክፍያ ይከታተሉ።'
                : 'Inspect every registration, job dispatch, payment, and notice submitted per staff member.'}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'am' ? 'በስም፣ ኢሜይል ወይም UID ፈልግ...' : 'Search name, email or UID...'}
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] text-xs"
            />
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#667085]">{t.noDirectOfficeStaff}</div>
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {filteredStaff.map((staff) => {
              const summary = activityByStaff.get(staff.staffId) ?? {
                registrations: [],
                pendingRegistrations: 0,
                jobs: [],
                pendingJobs: 0,
                payments: [],
                processingPayments: 0,
                notices: [],
                draftNotices: 0,
                totalActions: 0,
                totalPending: 0,
                latestMillis: 0,
              };
              const isExpanded = expandedStaffId === staff.staffId;

              return (
                <div key={staff.staffId} className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#101828] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {getInitials(staff.displayName)}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#101828] truncate">
                            {staff.displayName}
                          </span>
                          {summary.totalPending > 0 && (
                            <span className="text-[11px] font-semibold text-[#B45309] tabular-nums">
                              · {summary.totalPending} {lang === 'am' ? 'ማጽደቅ የሚጠብቅ' : 'pending'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#667085] truncate">
                          {staff.email || '-'} ·{' '}
                          {lang === 'am' ? 'ፈቃድ የተሰጠው' : 'Authorized'}{' '}
                          {formatRelativeTime(staff.createdAt, lang)}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                          <span className="font-mono truncate max-w-[220px]">{staff.staffId}</span>
                          <button
                            type="button"
                            onClick={() => void handleCopy(staff.staffId)}
                            className="p-1 rounded hover:bg-[#F2F4F7] text-[#475467]"
                            aria-label={t.copyId}
                          >
                            {copiedId === staff.staffId ? (
                              <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedStaffId(isExpanded ? null : staff.staffId)
                        }
                        className="min-h-[38px] px-3 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                        <span>
                          {lang === 'am'
                            ? `እንቅስቃሴ (${summary.totalActions})`
                            : `Activity (${summary.totalActions})`}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === staff.staffId}
                        onClick={() => void onRevokeOfficeStaff(staff)}
                        className="min-h-[38px] px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>{t.revokeAccess}</span>
                      </button>
                    </div>
                  </div>

                  {/* Per-staff activity summary row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                      <div className="text-[11px] text-[#667085]">
                        {lang === 'am' ? 'ሰራተኛ ምዝገባ' : 'Registrations'}
                      </div>
                      <div className="text-sm font-bold text-[#101828] tabular-nums">
                        {summary.registrations.length}
                        {summary.pendingRegistrations > 0 && (
                          <span className="text-[11px] font-medium text-[#B45309] ml-1.5">
                            ({summary.pendingRegistrations} {lang === 'am' ? 'በመጠበቅ' : 'pending'})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                      <div className="text-[11px] text-[#667085]">
                        {lang === 'am' ? 'የተመደቡ ስራዎች' : 'Jobs Dispatched'}
                      </div>
                      <div className="text-sm font-bold text-[#101828] tabular-nums">
                        {summary.jobs.length}
                        {summary.pendingJobs > 0 && (
                          <span className="text-[11px] font-medium text-[#B45309] ml-1.5">
                            ({summary.pendingJobs} {lang === 'am' ? 'በመጠበቅ' : 'pending'})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                      <div className="text-[11px] text-[#667085]">
                        {lang === 'am' ? 'የክፍያ ጥያቄዎች' : 'Payments Logged'}
                      </div>
                      <div className="text-sm font-bold text-[#101828] tabular-nums">
                        {summary.payments.length}
                        {summary.processingPayments > 0 && (
                          <span className="text-[11px] font-medium text-[#B45309] ml-1.5">
                            ({summary.processingPayments} {lang === 'am' ? 'በሂደት' : 'processing'})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                      <div className="text-[11px] text-[#667085]">
                        {lang === 'am' ? 'መመሪያዎች' : 'Notices'}
                      </div>
                      <div className="text-sm font-bold text-[#101828] tabular-nums">
                        {summary.notices.length}
                        {summary.draftNotices > 0 && (
                          <span className="text-[11px] font-medium text-[#B45309] ml-1.5">
                            ({summary.draftNotices} {lang === 'am' ? 'ረቂቅ' : 'draft'})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded per-staff activity details */}
                  {isExpanded && (
                    <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-4">
                      {summary.totalActions === 0 ? (
                        <p className="text-xs text-[#667085]">
                          {lang === 'am'
                            ? 'ይህ የቢሮ ሰራተኛ እስካሁን ምንም እንቅስቃሴ አላደረገም።'
                            : 'No submissions recorded by this Office Staff member yet.'}
                        </p>
                      ) : (
                        <>
                          {summary.registrations.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="text-xs font-semibold text-[#344054]">
                                {lang === 'am' ? 'የሰራተኛ ምዝገባዎች' : 'Submitted Registrations'}
                              </h4>
                              <div className="space-y-1.5">
                                {summary.registrations.slice(0, 6).map((reg) => (
                                  <div
                                    key={reg.registrationId}
                                    className="bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 text-xs">
                                      <span className="font-semibold text-[#101828]">
                                        {reg.displayName}
                                      </span>
                                      <span className="text-[#667085]">
                                        {' '}
                                        · {t.roles[reg.roleLabel]} · {t.approvalStatuses[reg.approvalStatus]}
                                      </span>
                                    </div>
                                    {reg.approvalStatus === 'pending' && (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          disabled={busyId === reg.registrationId}
                                          onClick={() => void onReviewRegistration(reg, 'approved')}
                                          className="min-h-[32px] px-2.5 rounded-lg bg-[#0F5132] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          {t.approve}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyId === reg.registrationId}
                                          onClick={() => void onReviewRegistration(reg, 'rejected')}
                                          className="min-h-[32px] px-2.5 rounded-lg border border-red-200 text-[#B91C1C] text-[11px] font-semibold inline-flex items-center gap-1"
                                        >
                                          <XCircle className="w-3.5 h-3.5" />
                                          {t.reject}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {summary.jobs.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="text-xs font-semibold text-[#344054]">
                                {lang === 'am' ? 'የላኳቸው ስራዎች' : 'Dispatched Jobs'}
                              </h4>
                              <div className="space-y-1.5">
                                {summary.jobs.slice(0, 6).map((job) => (
                                  <div
                                    key={job.jobId}
                                    className="bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 text-xs">
                                      <span className="font-semibold text-[#101828]">
                                        {job.title}
                                      </span>
                                      <span className="text-[#667085] tabular-nums">
                                        {' '}
                                        · {job.workerName} · {formatEtb(job.payoutEtb, lang)} ·{' '}
                                        {t.approvalStatuses[job.approvalStatus || 'approved']}
                                      </span>
                                    </div>
                                    {job.approvalStatus === 'pending' && (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          disabled={busyId === job.jobId}
                                          onClick={() => void onApproveJob(job.jobId, 'approved')}
                                          className="min-h-[32px] px-2.5 rounded-lg bg-[#0F5132] text-white text-[11px] font-semibold"
                                        >
                                          {t.approve}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyId === job.jobId}
                                          onClick={() => void onApproveJob(job.jobId, 'rejected')}
                                          className="min-h-[32px] px-2.5 rounded-lg border border-red-200 text-[#B91C1C] text-[11px] font-semibold"
                                        >
                                          {t.reject}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {summary.payments.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="text-xs font-semibold text-[#344054]">
                                {lang === 'am' ? 'ያቀረቧቸው ክፍያዎች' : 'Prepared Payments'}
                              </h4>
                              <div className="space-y-1.5">
                                {summary.payments.slice(0, 6).map((p) => (
                                  <div
                                    key={p.paymentId}
                                    className="bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 text-xs">
                                      <span className="font-semibold text-[#101828]">
                                        {p.workerName}
                                      </span>
                                      <span className="text-[#667085] tabular-nums">
                                        {' '}
                                        · {p.periodLabel} · {formatEtb(p.amountEtb, lang)} ·{' '}
                                        {t.paymentStatuses[p.status]}
                                      </span>
                                    </div>
                                    {p.status === 'processing' && (
                                      <button
                                        type="button"
                                        disabled={busyId === p.paymentId}
                                        onClick={() => void onMarkPaymentPaid(p.paymentId)}
                                        className="min-h-[32px] px-2.5 rounded-lg bg-[#0F5132] text-white text-[11px] font-semibold shrink-0"
                                      >
                                        {t.approve} / {t.paymentStatuses.paid}
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Office Notices Control Section */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#0F5132]" />
            <h3 className="text-sm font-semibold text-[#101828]">
              {lang === 'am' ? 'የቢሮ መመሪያዎች መቆጣጠሪያ' : 'Office Notices Control'}
            </h3>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
            {(['all', 'draft', 'published'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setNoticeFilter(key)}
                className={`min-h-[32px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  noticeFilter === key
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {key === 'all'
                  ? t.all
                  : key === 'draft'
                    ? lang === 'am'
                      ? 'ረቂቅ'
                      : 'Draft'
                    : t.publishedNotice}
              </button>
            ))}
          </div>
        </div>

        {filteredNotices.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#667085]">
            {lang === 'am' ? 'ምንም የቢሮ መመሪያ የለም።' : 'No office notices found.'}
          </div>
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {filteredNotices.map((notice) => (
              <div
                key={notice.noticeId}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-[#667085]">
                    <span
                      className={`font-semibold ${
                        notice.active ? 'text-[#0F5132]' : 'text-[#B45309]'
                      }`}
                    >
                      {notice.active ? t.publishedNotice : t.draftNotice}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {notice.department === 'all'
                        ? t.allDepartments
                        : t.roles[notice.department]}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{notice.authorName}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{formatRelativeTime(notice.createdAt, lang)}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#101828]">{notice.title}</div>
                  <p className="text-xs text-[#475467] leading-relaxed">{notice.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === notice.noticeId}
                    onClick={() => void onToggleNoticeActive(notice)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                      notice.active
                        ? 'border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-[#344054]'
                        : 'bg-[#0F5132] hover:bg-[#0B3E26] text-white'
                    }`}
                  >
                    {notice.active && <EyeOff className="w-3.5 h-3.5" />}
                    <span>{notice.active ? t.hideNotice : t.publishNotice}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === notice.noticeId}
                    onClick={() => void onDeleteNotice(notice.noticeId)}
                    aria-label={t.delete}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
