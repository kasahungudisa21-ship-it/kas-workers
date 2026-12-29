import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Translations } from '../i18n';
import { AdminOfficeStaffPanel } from './AdminOfficeStaffPanel';
import { checkEmailVerificationProof, EmailVerificationField } from './EmailVerificationField';
import { KasMarketIntegrationPanel } from './KasMarketIntegrationPanel';
import { LocationWorkerDirectory } from './LocationWorkerDirectory';
import { LocationZonePicker } from './LocationZonePicker';
import { formatZoneDisplay } from '../lib/addisAbaba';
import {
  findDuplicatePaymentByRef,
  isReferenceRequired,
  normalizeReceiptRefKey,
} from '../lib/financeSecurity';
import {
  computeDepartmentKpis,
  DEPARTMENT_CONFIGS,
  formatDetailEntries,
} from '../lib/departments';
import {
  clampNumber,
  clampText,
  formatDateOnly,
  formatEtb,
  formatRelativeTime,
  formatTimestamp,
  getInitials,
  todayIsoDate,
} from '../lib/format';
import {
  FIELD_LIMITS,
  JOB_CATEGORIES,
  PAYMENT_METHODS,
  WORK_DEPARTMENTS,
  type AppLanguage,
  type FinanceStaffRecord,
  type JobCategory,
  type JobRecord,
  type ManagerRecord,
  type OfficeNoticeRecord,
  type OfficeStaffRecord,
  type PaymentMethod,
  type PaymentRecord,
  type PaymentStatus,
  type WorkDepartment,
  type WorkLogRecord,
  type WorkerApprovalStatus,
  type WorkerProfile,
  type WorkerRegistrationRecord,
  type WorkerRole,
} from '../types';

interface AdminViewProps {
  t: Translations;
  lang: AppLanguage;
  initialSection?: AdminSubtab | null;
}

type AdminSubtab =
  | 'approvals'
  | 'office_staff'
  | 'workers'
  | 'jobs'
  | 'logs'
  | 'payments'
  | 'integration';

function sortByCreatedDesc<T extends { createdAt: { toMillis?: () => number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const am = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bm = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
}

export function AdminView({ t, lang, initialSection }: AdminViewProps) {
  const { user, worker, isAdmin, authReady } = useAuth();
  const [subtab, setSubtab] = useState<AdminSubtab>(() => initialSection || 'approvals');
  const [deptFilter, setDeptFilter] = useState<'all' | WorkDepartment>('all');
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [registrations, setRegistrations] = useState<WorkerRegistrationRecord[]>([]);
  const [officeNotices, setOfficeNotices] = useState<OfficeNoticeRecord[]>([]);
  const [officeStaffList, setOfficeStaffList] = useState<OfficeStaffRecord[]>([]);
  const [officeStaffIds, setOfficeStaffIds] = useState<Set<string>>(new Set());
  const [managersList, setManagersList] = useState<ManagerRecord[]>([]);
  const [financeStaffList, setFinanceStaffList] = useState<FinanceStaffRecord[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Direct Admin Worker Registration Form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<WorkerRole>('delivery');
  const [regZone, setRegZone] = useState('');
  const [regVerifiedEmail, setRegVerifiedEmail] = useState('');
  const [regProofToken, setRegProofToken] = useState('');
  const [savingReg, setSavingReg] = useState(false);
  const [regNotes, setRegNotes] = useState<Record<string, string>>({});

  // Field Workers search & status filter
  const [workerSearch, setWorkerSearch] = useState('');
  const [workerStatusFilter, setWorkerStatusFilter] = useState<
    'all' | 'online' | 'offline' | 'approved' | 'suspended'
  >('all');

  // Edit Existing Worker modal state
  const [editingWorker, setEditingWorker] = useState<WorkerProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<WorkerRole>('delivery');
  const [editZone, setEditZone] = useState('');
  const [workerViewMode, setWorkerViewMode] = useState<'list' | 'areas'>('list');
  const [editApproval, setEditApproval] = useState<WorkerApprovalStatus>('approved');
  const [savingEdit, setSavingEdit] = useState(false);

  // Assign Job Form state
  const [jobWorkerId, setJobWorkerId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [jobCategory, setJobCategory] = useState<JobCategory>('delivery');
  const [jobLocation, setJobLocation] = useState('');
  const [jobPayout, setJobPayout] = useState('');
  const [jobDueDate, setJobDueDate] = useState(todayIsoDate());
  const [savingJob, setSavingJob] = useState(false);

  // Payment Form state
  const [payWorkerId, setPayWorkerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('telebirr');
  const [payRef, setPayRef] = useState('');
  const [payPeriod, setPayPeriod] = useState('');
  const [payStatus, setPayStatus] = useState<PaymentStatus>('paid');
  const [payNote, setPayNote] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  // Admin review notes draft
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !isAdmin || !user) return;

    const unsubWorkers = onSnapshot(
      query(collection(db, 'workers'), limit(100)),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as WorkerProfile);
        rows.sort((a, b) => Number(b.isOnline) - Number(a.isOnline));
        setWorkers(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'workers')
    );

    const unsubJobs = onSnapshot(
      query(collection(db, 'jobs'), limit(100)),
      (snap) => setJobs(sortByCreatedDesc(snap.docs.map((d) => d.data() as JobRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'jobs')
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'workLogs'), limit(100)),
      (snap) => setWorkLogs(sortByCreatedDesc(snap.docs.map((d) => d.data() as WorkLogRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workLogs')
    );

    const unsubPayments = onSnapshot(
      query(collection(db, 'payments'), limit(100)),
      (snap) => setPayments(sortByCreatedDesc(snap.docs.map((d) => d.data() as PaymentRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'payments')
    );

    const unsubOfficeStaff = onSnapshot(
      query(collection(db, 'officeStaff'), limit(100)),
      (snap) => {
        const list = sortByCreatedDesc(
          snap.docs.map((d) => d.data() as OfficeStaffRecord)
        );
        setOfficeStaffList(list);
        setOfficeStaffIds(new Set(list.map((s) => s.staffId)));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'officeStaff')
    );

    const unsubManagers = onSnapshot(
      query(collection(db, 'managers'), limit(100)),
      (snap) => setManagersList(sortByCreatedDesc(snap.docs.map((d) => d.data() as ManagerRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'managers')
    );

    const unsubFinanceStaff = onSnapshot(
      query(collection(db, 'financeStaff'), limit(100)),
      (snap) =>
        setFinanceStaffList(sortByCreatedDesc(snap.docs.map((d) => d.data() as FinanceStaffRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'financeStaff')
    );

    const unsubRegistrations = onSnapshot(
      query(collection(db, 'workerRegistrations'), limit(150)),
      (snap) =>
        setRegistrations(
          sortByCreatedDesc(snap.docs.map((d) => d.data() as WorkerRegistrationRecord))
        ),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workerRegistrations')
    );

    const unsubNotices = onSnapshot(
      query(collection(db, 'officeNotices'), limit(100)),
      (snap) =>
        setOfficeNotices(sortByCreatedDesc(snap.docs.map((d) => d.data() as OfficeNoticeRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'officeNotices')
    );

    return () => {
      unsubWorkers();
      unsubJobs();
      unsubLogs();
      unsubPayments();
      unsubOfficeStaff();
      unsubManagers();
      unsubFinanceStaff();
      unsubRegistrations();
      unsubNotices();
    };
  }, [authReady, isAdmin, user]);

  useEffect(() => {
    if (workers.length > 0 && !jobWorkerId) setJobWorkerId(workers[0].workerId);
    if (workers.length > 0 && !payWorkerId) setPayWorkerId(workers[0].workerId);
  }, [workers, jobWorkerId, payWorkerId]);

  const onlineCount = useMemo(() => workers.filter((w) => w.isOnline).length, [workers]);
  const pendingRegistrations = useMemo(
    () => registrations.filter((r) => r.approvalStatus === 'pending'),
    [registrations]
  );
  const unapprovedWorkers = useMemo(
    () => workers.filter((w) => w.approvalStatus !== 'approved'),
    [workers]
  );
  const pendingJobs = useMemo(
    () => jobs.filter((j) => j.approvalStatus === 'pending'),
    [jobs]
  );
  const pendingLogs = useMemo(
    () => workLogs.filter((l) => l.status === 'pending'),
    [workLogs]
  );
  const processingPayments = useMemo(
    () => payments.filter((p) => p.status === 'processing'),
    [payments]
  );
  const draftNotices = useMemo(
    () => officeNotices.filter((n) => !n.active),
    [officeNotices]
  );
  const pendingLogsCount = pendingLogs.length;
  const totalPendingCount =
    pendingRegistrations.length +
    unapprovedWorkers.length +
    pendingJobs.length +
    pendingLogs.length +
    processingPayments.length +
    draftNotices.length;
  const totalPaidAll = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + p.amountEtb, 0),
    [payments]
  );

  const departmentStats = useMemo(() => {
    return WORK_DEPARTMENTS.map((dept) => {
      const members = workers.filter((w) => w.roleLabel === dept);
      return {
        dept,
        total: members.length,
        online: members.filter((w) => w.isOnline).length,
      };
    });
  }, [workers]);

  const filteredWorkers = useMemo(() => {
    const q = workerSearch.trim().toLowerCase();
    return workers.filter((w) => {
      if (deptFilter !== 'all' && w.roleLabel !== deptFilter) return false;
      if (workerStatusFilter === 'online' && !w.isOnline) return false;
      if (workerStatusFilter === 'offline' && w.isOnline) return false;
      if (workerStatusFilter === 'approved' && w.approvalStatus !== 'approved') return false;
      if (
        workerStatusFilter === 'suspended' &&
        w.approvalStatus !== 'suspended' &&
        w.approvalStatus !== 'rejected'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.displayName.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        (w.phone || '').toLowerCase().includes(q) ||
        (w.zone || '').toLowerCase().includes(q)
      );
    });
  }, [workers, deptFilter, workerSearch, workerStatusFilter]);

  const filteredJobs = useMemo(
    () => (deptFilter === 'all' ? jobs : jobs.filter((j) => j.category === deptFilter)),
    [jobs, deptFilter]
  );

  const filteredLogs = useMemo(
    () => (deptFilter === 'all' ? workLogs : workLogs.filter((l) => l.category === deptFilter)),
    [workLogs, deptFilter]
  );

  const selectedDeptConfig = deptFilter !== 'all' ? DEPARTMENT_CONFIGS[deptFilter] : null;
  const selectedDeptKpis = useMemo(() => {
    if (deptFilter === 'all') return null;
    const deptPayments = payments.filter((p) =>
      workers.some((w) => w.workerId === p.workerId && w.roleLabel === deptFilter)
    );
    return computeDepartmentKpis(deptFilter, jobs, workLogs, deptPayments, lang);
  }, [deptFilter, jobs, workLogs, payments, workers, lang]);

  if (!isAdmin) return null;

  async function handleAssignJob(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const target = workers.find((w) => w.workerId === jobWorkerId);
    if (!target || !jobTitle.trim()) return;

    setSavingJob(true);
    setFeedback(null);
    try {
      const ref = doc(collection(db, 'jobs'));
      await setDoc(ref, {
        jobId: ref.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        title: clampText(jobTitle, FIELD_LIMITS.title),
        description: clampText(jobDesc, FIELD_LIMITS.description),
        category: jobCategory,
        location: clampText(jobLocation, FIELD_LIMITS.location),
        payoutEtb: clampNumber(Number(jobPayout || 0), 0, FIELD_LIMITS.payoutMax),
        dueDate: clampText(jobDueDate, FIELD_LIMITS.dueDate),
        status: 'assigned',
        approvalStatus: 'approved',
        workerNote: '',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setJobTitle('');
      setJobDesc('');
      setJobLocation('');
      setJobPayout('');
      setFeedback(
        lang === 'am'
          ? `ስራው ለ${target.displayName} ተመድቧል።`
          : `Job assigned to ${target.displayName}.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'jobs');
    } finally {
      setSavingJob(false);
    }
  }

  async function handleCancelJob(jobId: string) {
    setBusyId(jobId);
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleReviewLog(log: WorkLogRecord, nextStatus: 'approved' | 'rejected') {
    setBusyId(log.logId);
    try {
      await updateDoc(doc(db, 'workLogs', log.logId), {
        status: nextStatus,
        adminNote: clampText(reviewNotes[log.logId] ?? log.adminNote ?? '', FIELD_LIMITS.adminNote),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workLogs/${log.logId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const target = workers.find((w) => w.workerId === payWorkerId);
    const amount = clampNumber(Number(payAmount || 0), 0, FIELD_LIMITS.paymentAmountMax);
    const cleanedRef = clampText(payRef.trim(), FIELD_LIMITS.reference);
    const cleanedPeriod = clampText(payPeriod.trim(), FIELD_LIMITS.periodLabel);
    const cleanedNote = clampText(payNote.trim(), FIELD_LIMITS.adminNote);
    if (!target || amount <= 0 || !cleanedPeriod) return;

    if (isReferenceRequired(payMethod) && cleanedRef.length < 3) {
      setFeedback(
        lang === 'am'
          ? 'ለቴሌብር፣ CBE ብር እና ባንክ ማስተላለፍ የደረሰኝ ቁጥር (ቢያንስ 3 ፊደላት) መግባት አለበት።'
          : 'A receipt reference (min 3 characters) is required for electronic payments.'
      );
      return;
    }

    const refKey = normalizeReceiptRefKey(cleanedRef);
    if (isReferenceRequired(payMethod) && !refKey) {
      setFeedback(
        lang === 'am'
          ? 'የደረሰኝ ቁጥሩ ቢያንስ 3 ፊደላት ወይም ቁጥሮች መያዝ አለበት።'
          : 'Receipt reference must contain at least 3 alphanumeric characters.'
      );
      return;
    }

    const adminName = clampText(user.displayName || user.email || 'Admin', FIELD_LIMITS.displayName);

    setSavingPayment(true);
    setFeedback(null);
    try {
      const localDup = refKey ? findDuplicatePaymentByRef(payments, cleanedRef) : null;
      if (localDup) {
        setFeedback(
          lang === 'am'
            ? `ድግግሞሽ ተከለከለ! ይህ የደረሰኝ ቁጥር (${cleanedRef}) ቀድሞ ለ${localDup.workerName} ተጠቅሟል።`
            : `Duplicate blocked! Receipt ref (${cleanedRef}) was already used for ${localDup.workerName}.`
        );
        return;
      }

      if (refKey) {
        const lockSnap = await getDoc(doc(db, 'paymentRefs', refKey));
        if (lockSnap.exists()) {
          setFeedback(
            lang === 'am'
              ? `ድግግሞሽ ተከለከለ! የደረሰኝ ቁጥር (${cleanedRef}) ቀድሞ ተቆልፏል።`
              : `Duplicate blocked! Receipt ref (${cleanedRef}) is already locked.`
          );
          return;
        }
      }

      const effectiveStatus: 'paid' | 'processing' = payStatus === 'paid' ? 'paid' : 'processing';
      const ref = doc(collection(db, 'payments'));
      const auditRef = doc(collection(db, 'financeAuditLogs'));
      const batch = writeBatch(db);

      batch.set(ref, {
        paymentId: ref.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        amountEtb: amount,
        method: payMethod,
        reference: cleanedRef,
        periodLabel: cleanedPeriod,
        note: cleanedNote,
        status: effectiveStatus,
        recordedBy: user.uid,
        recordedByName: adminName,
        approvedBy: effectiveStatus === 'paid' ? user.uid : '',
        approvedByName: effectiveStatus === 'paid' ? adminName : '',
        rejectionReason: '',
        editCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (refKey) {
        batch.set(doc(db, 'paymentRefs', refKey), {
          refKey,
          paymentId: ref.id,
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
        paymentId: ref.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        action: 'payment_created',
        actorId: user.uid,
        actorName: adminName,
        actorRole: 'admin',
        previousAmountEtb: 0,
        newAmountEtb: amount,
        method: payMethod,
        reference: cleanedRef,
        reason: cleanedNote || (lang === 'am' ? 'በAdmin የተመዘገበ ክፍያ' : 'Payment recorded by Admin'),
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      setPayAmount('');
      setPayRef('');
      setPayPeriod('');
      setPayNote('');
      setFeedback(
        lang === 'am'
          ? `ክፍያው ለ${target.displayName} ተመዝግቦ በኦዲት መዝገብ ተቆልፏል።`
          : `Payment recorded for ${target.displayName} and logged to the audit trail.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'payments');
    } finally {
      setSavingPayment(false);
    }
  }

  async function markPaymentPaid(paymentId: string) {
    if (!user) return;
    const target = payments.find((p) => p.paymentId === paymentId);
    if (!target || target.status !== 'processing') return;
    if (isReferenceRequired(target.method) && target.reference.trim().length < 3) {
      setFeedback(
        lang === 'am'
          ? 'የኤሌክትሮኒክ ክፍያው የደረሰኝ ቁጥር ስለሌለው ማጽደቅ አይቻልም። እባክዎ በፋይናንስ ቢሮ መጀመሪያ ያስተካክሉት።'
          : 'Cannot approve an electronic payment without a receipt reference. Edit it in Finance Office first.'
      );
      return;
    }

    const adminName = clampText(user.displayName || user.email || 'Admin', FIELD_LIMITS.displayName);
    setBusyId(paymentId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'payments', paymentId), {
        status: 'paid',
        approvedBy: user.uid,
        approvedByName: adminName,
        updatedAt: serverTimestamp(),
      });
      const auditRef = doc(collection(db, 'financeAuditLogs'));
      batch.set(auditRef, {
        auditId: auditRef.id,
        paymentId: target.paymentId,
        workerId: target.workerId,
        workerName: target.workerName,
        action: 'payment_approved',
        actorId: user.uid,
        actorName: adminName,
        actorRole: 'admin',
        previousAmountEtb: target.amountEtb,
        newAmountEtb: target.amountEtb,
        method: target.method,
        reference: target.reference,
        reason: lang === 'am' ? 'በAdmin ተረጋግጦ ጸድቋል' : 'Verified and approved by Admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${paymentId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleOfficeStaffRole(w: WorkerProfile) {
    if (!user) return;
    setBusyId(w.workerId);
    const ref = doc(db, 'officeStaff', w.workerId);
    const isCurrentlyOffice = officeStaffIds.has(w.workerId);
    try {
      if (isCurrentlyOffice) {
        await deleteDoc(ref);
        setFeedback(
          lang === 'am'
            ? `${w.displayName} ከቢሮ ኃላፊነት ተነስቷል።`
            : `Removed Office access for ${w.displayName}.`
        );
      } else {
        await setDoc(ref, {
          staffId: w.workerId,
          displayName: clampText(w.displayName, FIELD_LIMITS.displayName),
          email: clampText(w.email, FIELD_LIMITS.email),
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
        setFeedback(
          lang === 'am'
            ? `${w.displayName} የቢሮ መቆጣጠሪያ ፈቃድ ተሰጥቶታል።`
            : `Granted Office access to ${w.displayName}.`
        );
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isCurrentlyOffice ? OperationType.DELETE : OperationType.CREATE,
        `officeStaff/${w.workerId}`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleGrantOfficeStaffByUid(
    uid: string,
    name: string,
    email: string
  ): Promise<boolean> {
    if (!user) return false;
    const cleanUid = uid.trim();
    const cleanName = clampText(name.trim(), FIELD_LIMITS.displayName);
    const cleanEmail = clampText(email.trim().toLowerCase(), FIELD_LIMITS.email);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid) || !cleanName) return false;

    setFeedback(null);
    try {
      await setDoc(doc(db, 'officeStaff', cleanUid), {
        staffId: cleanUid,
        displayName: cleanName,
        email: cleanEmail,
        grantedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setFeedback(`${cleanName}: ${t.officeStaffAdded}`);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `officeStaff/${cleanUid}`);
      return false;
    }
  }

  async function handleRevokeOfficeStaff(staff: OfficeStaffRecord) {
    setBusyId(staff.staffId);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'officeStaff', staff.staffId));
      setFeedback(`${staff.displayName}: ${t.officeStaffRevoked}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `officeStaff/${staff.staffId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleGrantManagerByUid(
    uid: string,
    name: string,
    email: string
  ): Promise<boolean> {
    if (!user) return false;
    const cleanUid = uid.trim();
    const cleanName = clampText(name.trim(), FIELD_LIMITS.displayName);
    const cleanEmail = clampText(email.trim().toLowerCase(), FIELD_LIMITS.email);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid) || !cleanName) return false;

    setFeedback(null);
    try {
      await setDoc(doc(db, 'managers', cleanUid), {
        managerId: cleanUid,
        displayName: cleanName,
        email: cleanEmail,
        grantedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setFeedback(`${cleanName}: ${t.managerAdded}`);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `managers/${cleanUid}`);
      return false;
    }
  }

  async function handleRevokeManager(manager: ManagerRecord) {
    setBusyId(manager.managerId);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'managers', manager.managerId));
      setFeedback(`${manager.displayName}: ${t.managerRevoked}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `managers/${manager.managerId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleGrantFinanceByUid(
    uid: string,
    name: string,
    email: string
  ): Promise<boolean> {
    if (!user) return false;
    const cleanUid = uid.trim();
    const cleanName = clampText(name.trim(), FIELD_LIMITS.displayName);
    const cleanEmail = clampText(email.trim().toLowerCase(), FIELD_LIMITS.email);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid) || !cleanName) return false;

    setFeedback(null);
    try {
      await setDoc(doc(db, 'financeStaff', cleanUid), {
        financeId: cleanUid,
        displayName: cleanName,
        email: cleanEmail,
        grantedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setFeedback(`${cleanName}: ${t.financeAdded}`);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `financeStaff/${cleanUid}`);
      return false;
    }
  }

  async function handleRevokeFinance(finance: FinanceStaffRecord) {
    setBusyId(finance.financeId);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'financeStaff', finance.financeId));
      setFeedback(`${finance.displayName}: ${t.financeRevoked}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `financeStaff/${finance.financeId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRegisterWorkerDirect(e: FormEvent) {
    e.preventDefault();
    if (!user || !regName.trim() || !regEmail.trim()) return;
    const normalizedEmail = regEmail.trim().toLowerCase();
    if (regVerifiedEmail !== normalizedEmail || !regProofToken) {
      setFeedback(
        lang === 'am'
          ? 'ምዝገባውን ከማጠናቀቅዎ በፊት እባክዎ ኢሜይሉን በ6 አሃዝ ኮድ ያረጋግጡ።'
          : 'Please verify the email address with the 6-digit code before registering.'
      );
      return;
    }
    setSavingReg(true);
    setFeedback(null);
    try {
      const idToken = await user.getIdToken();
      const proofOk = await checkEmailVerificationProof(idToken, normalizedEmail, regProofToken);
      if (!proofOk) {
        setRegVerifiedEmail('');
        setRegProofToken('');
        setFeedback(
          lang === 'am'
            ? 'የኢሜይል ማረጋገጫ ጊዜው አብቅቷል። እባክዎ አዲስ ኮድ ይላኩና ያረጋግጡ።'
            : 'Email verification expired. Please request a new code and verify again.'
        );
        return;
      }
      const ref = doc(collection(db, 'workerRegistrations'));
      await setDoc(ref, {
        registrationId: ref.id,
        displayName: clampText(regName, FIELD_LIMITS.displayName),
        email: clampText(normalizedEmail, FIELD_LIMITS.email),
        phone: clampText(regPhone, FIELD_LIMITS.phone),
        roleLabel: regRole,
        zone: clampText(regZone, FIELD_LIMITS.zone),
        approvalStatus: 'approved',
        adminNote: '',
        submittedBy: user.uid,
        submittedByName: clampText(
          worker?.displayName || user.displayName || 'Admin',
          FIELD_LIMITS.displayName
        ),
        approvedBy: user.uid,
        emailVerified: true,
        emailVerifiedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegZone('');
      setRegVerifiedEmail('');
      setRegProofToken('');
      setFeedback(
        lang === 'am'
          ? 'ሰራተኛው ተመዝግቦ ጸድቋል። በGoogle ሲገባ አፑ በራሱ ይከፈትለታል።'
          : 'Worker registered and approved. Signing in with that Google email activates access.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'workerRegistrations');
    } finally {
      setSavingReg(false);
    }
  }

  async function handleReviewRegistration(
    reg: WorkerRegistrationRecord,
    nextStatus: 'approved' | 'rejected'
  ) {
    if (!user) return;
    setBusyId(reg.registrationId);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'workerRegistrations', reg.registrationId), {
        approvalStatus: nextStatus,
        adminNote: clampText(regNotes[reg.registrationId] ?? reg.adminNote ?? '', FIELD_LIMITS.adminNote),
        approvedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        nextStatus === 'approved'
          ? lang === 'am'
            ? `${reg.displayName} ጸድቋል።`
            : `Approved registration for ${reg.displayName}.`
          : lang === 'am'
            ? `${reg.displayName} ምዝገባ ተመልሷል።`
            : `Rejected registration for ${reg.displayName}.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workerRegistrations/${reg.registrationId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSetWorkerApproval(w: WorkerProfile, nextStatus: WorkerApprovalStatus) {
    setBusyId(w.workerId);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'workers', w.workerId), {
        approvalStatus: nextStatus,
        ...(nextStatus !== 'approved' ? { isOnline: false } : {}),
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'suspended' && officeStaffIds.has(w.workerId)) {
        await deleteDoc(doc(db, 'officeStaff', w.workerId));
      }
      setFeedback(
        lang === 'am'
          ? `${w.displayName}: ${t.approvalStatuses[nextStatus]}`
          : `${w.displayName}: ${t.approvalStatuses[nextStatus]}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workers/${w.workerId}`);
    } finally {
      setBusyId(null);
    }
  }

  function openEditWorker(w: WorkerProfile) {
    setEditingWorker(w);
    setEditName(w.displayName);
    setEditPhone(w.phone || '');
    setEditRole(w.roleLabel);
    setEditZone(w.zone || '');
    setEditApproval(w.approvalStatus || 'approved');
  }

  async function handleSaveWorkerEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingWorker || !editName.trim()) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'workers', editingWorker.workerId), {
        displayName: clampText(editName, FIELD_LIMITS.displayName),
        phone: clampText(editPhone, FIELD_LIMITS.phone),
        roleLabel: editRole,
        zone: clampText(editZone, FIELD_LIMITS.zone),
        approvalStatus: editApproval,
        ...(editApproval !== 'approved' ? { isOnline: false } : {}),
        updatedAt: serverTimestamp(),
      });
      if (editApproval !== 'approved' && officeStaffIds.has(editingWorker.workerId)) {
        await deleteDoc(doc(db, 'officeStaff', editingWorker.workerId));
      }
      setFeedback(
        lang === 'am'
          ? `የ${editName} መገለጫ ተዘምኗል።`
          : `Updated profile for ${editName}.`
      );
      setEditingWorker(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workers/${editingWorker.workerId}`);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleApproveJob(jobId: string, nextStatus: 'approved' | 'rejected') {
    setBusyId(jobId);
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        approvalStatus: nextStatus,
        ...(nextStatus === 'rejected' ? { status: 'cancelled' } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublishNotice(noticeId: string) {
    setBusyId(noticeId);
    try {
      await updateDoc(doc(db, 'officeNotices', noticeId), {
        active: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `officeNotices/${noticeId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteNotice(noticeId: string) {
    setBusyId(noticeId);
    try {
      await deleteDoc(doc(db, 'officeNotices', noticeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `officeNotices/${noticeId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleNoticeActive(notice: OfficeNoticeRecord) {
    setBusyId(notice.noticeId);
    try {
      await updateDoc(doc(db, 'officeNotices', notice.noticeId), {
        active: !notice.active,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `officeNotices/${notice.noticeId}`);
    } finally {
      setBusyId(null);
    }
  }

  const officePendingCount =
    pendingRegistrations.length +
    pendingJobs.length +
    processingPayments.length +
    draftNotices.length;
  const workerSuspendedCount = workers.filter(
    (w) => w.approvalStatus === 'suspended' || w.approvalStatus === 'rejected'
  ).length;

  const subtabs: { key: AdminSubtab; label: string }[] = [
    {
      key: 'approvals',
      label: `${lang === 'am' ? 'ማጽደቂያ' : 'Approvals'}${totalPendingCount > 0 ? ` (${totalPendingCount})` : ''}`,
    },
    {
      key: 'office_staff',
      label: `${lang === 'am' ? 'የቢሮ ሰራተኞች' : 'Office Staff'} (${officeStaffList.length})`,
    },
    {
      key: 'workers',
      label: `${t.adminSubtabs.workers} (${workers.length})`,
    },
    { key: 'jobs', label: t.adminSubtabs.jobs },
    { key: 'logs', label: `${t.adminSubtabs.logs}${pendingLogsCount > 0 ? ` (${pendingLogsCount})` : ''}` },
    { key: 'payments', label: t.adminSubtabs.payments },
    { key: 'integration', label: t.kasMarketTab },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#101828]">{t.adminPanelTitle}</h2>
          <p className="text-xs text-[#667085] mt-0.5">{t.syncLive}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EAECF0] rounded-xl overflow-x-auto">
          {subtabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSubtab(item.key);
                setFeedback(null);
              }}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subtab === item.key
                  ? 'bg-white text-[#101828] shadow-sm'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Admin Control Mode Cards: Separate Office Staff vs Field Workers */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setSubtab('office_staff');
            setFeedback(null);
          }}
          className={`text-left rounded-2xl border p-4 sm:p-5 transition-colors ${
            subtab === 'office_staff'
              ? 'bg-[#101828] border-[#101828] text-white'
              : 'bg-white border-[#E4E7EC] hover:border-[#98A2B3] text-[#101828]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  subtab === 'office_staff'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#F2F4F7] text-[#101828]'
                }`}
              >
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {lang === 'am' ? 'የቢሮ ሰራተኞች መቆጣጠሪያ' : 'Office Staff Control'}
                </div>
                <div
                  className={`text-xs ${
                    subtab === 'office_staff' ? 'text-white/75' : 'text-[#667085]'
                  }`}
                >
                  {lang === 'am'
                    ? 'ፈቃድ መስጠት፣ ማንሳት እና እንቅስቃሴ መከታተል'
                    : 'Authorize, revoke & audit staff activity'}
                </div>
              </div>
            </div>
            <span className="text-2xl font-bold tabular-nums">{officeStaffList.length}</span>
          </div>
          <div
            className={`mt-3 pt-3 border-t text-xs flex flex-wrap gap-x-4 gap-y-1 tabular-nums ${
              subtab === 'office_staff'
                ? 'border-white/15 text-white/85'
                : 'border-[#F2F4F7] text-[#475467]'
            }`}
          >
            <span>
              {officePendingCount}{' '}
              {lang === 'am' ? 'ማጽደቅ የሚጠብቅ ከቢሮ' : 'pending from office'}
            </span>
            <span>
              {officeNotices.filter((n) => !n.active).length}{' '}
              {lang === 'am' ? 'ረቂቅ መመሪያዎች' : 'draft notices'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubtab('workers');
            setFeedback(null);
          }}
          className={`text-left rounded-2xl border p-4 sm:p-5 transition-colors ${
            subtab === 'workers'
              ? 'bg-[#0F5132] border-[#0F5132] text-white'
              : 'bg-white border-[#E4E7EC] hover:border-[#98A2B3] text-[#101828]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  subtab === 'workers'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#ECFDF3] text-[#0F5132]'
                }`}
              >
                <Users className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {lang === 'am' ? 'የሰራተኞች መቆጣጠሪያ' : 'Field Workers Control'}
                </div>
                <div
                  className={`text-xs ${
                    subtab === 'workers' ? 'text-white/75' : 'text-[#667085]'
                  }`}
                >
                  {lang === 'am'
                    ? 'መዝግብ፣ Online/Offline ተቆጣጠር፣ አግድ/አጽድቅ'
                    : 'Register, monitor status, approve & suspend'}
                </div>
              </div>
            </div>
            <span className="text-2xl font-bold tabular-nums">{workers.length}</span>
          </div>
          <div
            className={`mt-3 pt-3 border-t text-xs flex flex-wrap gap-x-4 gap-y-1 tabular-nums ${
              subtab === 'workers'
                ? 'border-white/15 text-white/85'
                : 'border-[#F2F4F7] text-[#475467]'
            }`}
          >
            <span>
              {onlineCount} {t.online}
            </span>
            <span>
              {workerSuspendedCount}{' '}
              {lang === 'am' ? 'የታገዱ / የተመለሱ' : 'suspended / rejected'}
            </span>
            <span>{formatEtb(totalPaidAll, lang)}</span>
          </div>
        </button>
      </section>

      {/* Admin KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setSubtab('workers');
            setWorkerStatusFilter('online');
          }}
          className="text-left bg-white border border-[#E4E7EC] hover:border-[#0F5132]/40 rounded-2xl p-4 sm:p-5 transition-colors"
        >
          <div className="text-xs text-[#667085]">{t.onlineWorkers}</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[#0F5132] tabular-nums">
            {onlineCount}
          </div>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubtab('office_staff');
          }}
          className="text-left bg-white border border-[#E4E7EC] hover:border-[#101828]/40 rounded-2xl p-4 sm:p-5 transition-colors"
        >
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'የቢሮ ሰራተኞች' : 'Office Staff'}
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[#101828] tabular-nums">
            {officeStaffList.length}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSubtab('approvals')}
          className="text-left bg-white border border-[#E4E7EC] hover:border-[#B45309]/40 rounded-2xl p-4 sm:p-5 transition-colors"
        >
          <div className="text-xs text-[#667085]">{t.pendingApprovals}</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[#B45309] tabular-nums">
            {totalPendingCount}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSubtab('payments')}
          className="text-left bg-white border border-[#E4E7EC] hover:border-[#101828]/40 rounded-2xl p-4 sm:p-5 transition-colors"
        >
          <div className="text-xs text-[#667085]">{t.totalPaidLabel}</div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-[#101828] tabular-nums truncate">
            {formatEtb(totalPaidAll, lang)}
          </div>
        </button>
      </section>

      {feedback && (
        <div className="p-3 rounded-xl bg-[#ECFDF3] border border-[#ABEFC6] text-xs font-medium text-[#067647]">
          {feedback}
        </div>
      )}

      {/* Subtab: Unified Admin Approval Center */}
      {subtab === 'approvals' && (
        <div className="space-y-5">
          {totalPendingCount === 0 && (
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-8 text-center space-y-1">
              <CheckCircle2 className="w-7 h-7 text-[#0F5132] mx-auto" />
              <p className="text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'ሁሉም ጥያቄዎች ጸድቀዋል' : 'All caught up'}
              </p>
              <p className="text-xs text-[#667085]">
                {lang === 'am'
                  ? 'ከቢሮ ወይም ከሰራተኞች የቀረበ ፈቃድ የሚጠብቅ ነገር የለም።'
                  : 'No pending registrations, jobs, logs, payments, or draft notices.'}
              </p>
            </div>
          )}

          {pendingRegistrations.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'የሰራተኛ ምዝገባ ጥያቄዎች' : 'Pending Worker Registrations'}
                </h3>
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  {pendingRegistrations.length}
                </span>
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {pendingRegistrations.map((reg) => (
                  <div key={reg.registrationId} className="p-4 sm:p-5 space-y-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-[#101828] flex items-center gap-1.5 flex-wrap">
                        <span>{reg.displayName}</span>
                        {reg.emailVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F5132]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            {lang === 'am' ? 'የተረጋገጠ ኢሜይል' : 'Email verified'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#667085]">
                        {reg.email} · {t.roles[reg.roleLabel]}
                        {reg.phone ? ` · ${reg.phone}` : ''}
                        {reg.zone ? ` · ${formatZoneDisplay(reg.zone, lang)}` : ''}
                      </div>
                      <div className="text-[11px] text-[#667085]">
                        {lang === 'am' ? 'ያስገባው' : 'Submitted by'}: {reg.submittedByName} ·{' '}
                        {formatRelativeTime(reg.createdAt, lang)}
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.adminNote}
                        value={regNotes[reg.registrationId] ?? ''}
                        onChange={(e) =>
                          setRegNotes((prev) => ({
                            ...prev,
                            [reg.registrationId]: e.target.value,
                          }))
                        }
                        placeholder={t.adminFeedbackOptional}
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === reg.registrationId}
                        onClick={() => void handleReviewRegistration(reg, 'approved')}
                        className="min-h-[42px] px-4 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {t.approve}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === reg.registrationId}
                        onClick={() => void handleReviewRegistration(reg, 'rejected')}
                        className="min-h-[42px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <XCircle className="w-4 h-4" />
                        {t.reject}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {unapprovedWorkers.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'ፈቃድ የሚጠብቁ / የታገዱ ሰራተኞች' : 'Workers Needing Approval'}
                </h3>
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  {unapprovedWorkers.length}
                </span>
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {unapprovedWorkers.map((w) => (
                  <div
                    key={w.workerId}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#101828] truncate">
                        {w.displayName}
                      </div>
                      <div className="text-xs text-[#667085] truncate">
                        {w.email} · {t.roles[w.roleLabel]} ·{' '}
                        {t.approvalStatuses[w.approvalStatus || 'pending']}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === w.workerId}
                        onClick={() => void handleSetWorkerApproval(w, 'approved')}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {t.activateWorker}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === w.workerId}
                        onClick={() => void handleSetWorkerApproval(w, 'suspended')}
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 text-[#B91C1C] text-xs font-semibold whitespace-nowrap"
                      >
                        {t.suspendWorker}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {pendingJobs.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'ከቢሮ የቀረቡ ስራዎች' : 'Pending Job Dispatches'}
                </h3>
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  {pendingJobs.length}
                </span>
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {pendingJobs.map((job) => (
                  <div
                    key={job.jobId}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#101828]">{job.title}</div>
                      <div className="text-xs text-[#667085] tabular-nums">
                        {job.workerName} · {t.categories[job.category]} ·{' '}
                        {formatEtb(job.payoutEtb, lang)}
                        {job.location ? ` · ${formatZoneDisplay(job.location, lang)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === job.jobId}
                        onClick={() => void handleApproveJob(job.jobId, 'approved')}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {t.approve}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === job.jobId}
                        onClick={() => void handleApproveJob(job.jobId, 'rejected')}
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 text-[#B91C1C] text-xs font-semibold whitespace-nowrap"
                      >
                        {t.reject}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {pendingLogs.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'ማጽደቅ የሚጠብቁ የስራ ምዝገባዎች' : 'Pending Work Logs'}
                </h3>
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  {pendingLogs.length}
                </span>
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {pendingLogs.map((log) => (
                  <div key={log.logId} className="p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#101828]">{log.title}</div>
                        <div className="text-xs text-[#667085] tabular-nums">
                          {log.workerName} · {t.categories[log.category]} ·{' '}
                          {formatDateOnly(log.workDate)}
                        </div>
                        {log.adminNote && (
                          <div className="text-xs text-[#344054] mt-1">
                            {lang === 'am' ? 'የቢሮ ማስታወሻ' : 'Office note'}: {log.adminNote}
                          </div>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#101828] tabular-nums shrink-0">
                        {formatEtb(log.requestedAmountEtb, lang)}
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.adminNote}
                        value={reviewNotes[log.logId] ?? log.adminNote ?? ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({
                            ...prev,
                            [log.logId]: e.target.value,
                          }))
                        }
                        placeholder={t.adminFeedbackOptional}
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === log.logId}
                        onClick={() => void handleReviewLog(log, 'approved')}
                        className="min-h-[42px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {t.approve}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === log.logId}
                        onClick={() => void handleReviewLog(log, 'rejected')}
                        className="min-h-[42px] px-4 rounded-xl border border-red-200 bg-red-50 text-[#B91C1C] text-xs font-semibold whitespace-nowrap"
                      >
                        {t.reject}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {processingPayments.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'ማጽደቅ የሚጠብቁ ክፍያዎች' : 'Payments Pending Approval'}
                </h3>
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  {processingPayments.length}
                </span>
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {processingPayments.map((p) => (
                  <div
                    key={p.paymentId}
                    className="p-4 sm:px-5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#101828]">{p.workerName}</div>
                      <div className="text-xs text-[#667085] tabular-nums">
                        {p.periodLabel} · {t.paymentMethods[p.method]} ·{' '}
                        {formatEtb(p.amountEtb, lang)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === p.paymentId}
                      onClick={() => void markPaymentPaid(p.paymentId)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {t.approve} / {t.paymentStatuses.paid}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {draftNotices.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'ረቂቅ የቢሮ መመሪያዎች' : 'Draft Office Notices'}
                </h3>
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  {draftNotices.length}
                </span>
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {draftNotices.map((n) => (
                  <div
                    key={n.noticeId}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs text-[#667085]">
                        {n.department === 'all' ? t.allDepartments : t.roles[n.department]} ·{' '}
                        {n.authorName}
                      </div>
                      <div className="text-sm font-semibold text-[#101828]">{n.title}</div>
                      <p className="text-xs text-[#475467]">{n.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === n.noticeId}
                        onClick={() => void handlePublishNotice(n.noticeId)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {t.publishNotice}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === n.noticeId}
                        onClick={() => void handleDeleteNotice(n.noticeId)}
                        aria-label={t.delete}
                        className="min-h-[40px] min-w-[40px] rounded-xl border border-red-200 text-[#B91C1C] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Subtab: Dedicated Office Staff Control & Activity Monitor */}
      {subtab === 'office_staff' && (
        <AdminOfficeStaffPanel
          t={t}
          lang={lang}
          officeStaffList={officeStaffList}
          managersList={managersList}
          financeStaffList={financeStaffList}
          registrations={registrations}
          jobs={jobs}
          payments={payments}
          officeNotices={officeNotices}
          busyId={busyId}
          onGrantOfficeStaff={handleGrantOfficeStaffByUid}
          onRevokeOfficeStaff={handleRevokeOfficeStaff}
          onGrantManager={handleGrantManagerByUid}
          onRevokeManager={handleRevokeManager}
          onGrantFinance={handleGrantFinanceByUid}
          onRevokeFinance={handleRevokeFinance}
          onReviewRegistration={handleReviewRegistration}
          onApproveJob={handleApproveJob}
          onMarkPaymentPaid={markPaymentPaid}
          onToggleNoticeActive={handleToggleNoticeActive}
          onDeleteNotice={handleDeleteNotice}
        />
      )}

      {/* Subtab: Dedicated Field Workers Control */}
      {subtab === 'workers' && (
        <div className="space-y-4">

          <form
            onSubmit={(e) => void handleRegisterWorkerDirect(e)}
            className="bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0F5132]" />
              <h3 className="text-sm font-semibold text-[#101828]">{t.registerWorkerTitle}</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.displayName}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder={t.fullName}
                className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
              />
              <input
                type="tel"
                maxLength={FIELD_LIMITS.phone}
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder={t.phoneNumber}
                className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
              />
              <select
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as WorkerRole)}
                className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
              >
                {WORK_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {t.roles[dept]}
                  </option>
                ))}
              </select>
              <div className="sm:col-span-2 lg:col-span-3">
                <EmailVerificationField
                  lang={lang}
                  email={regEmail}
                  onEmailChange={setRegEmail}
                  recipientName={regName}
                  verifiedEmail={regVerifiedEmail}
                  proofToken={regProofToken}
                  onVerified={(verified, token) => {
                    setRegVerifiedEmail(verified);
                    setRegProofToken(token);
                  }}
                  onReset={() => {
                    setRegVerifiedEmail('');
                    setRegProofToken('');
                  }}
                  accentClass="bg-[#0F5132] hover:bg-[#0B3E26]"
                  compact
                  placeholder={t.registerWorkerEmail}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <LocationZonePicker
                  lang={lang}
                  compact
                  value={regZone}
                  onChange={setRegZone}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  savingReg ||
                  !regName.trim() ||
                  !regEmail.trim() ||
                  !regProofToken ||
                  regVerifiedEmail !== regEmail.trim().toLowerCase()
                }
                className="min-h-[42px] px-5 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
              >
                {savingReg ? t.saving : t.registerWorkerBtn}
              </button>
            </div>
          </form>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {departmentStats.map((stat) => {
              const cfg = DEPARTMENT_CONFIGS[stat.dept];
              const DeptIcon = cfg.icon;
              const active = deptFilter === stat.dept;
              return (
                <button
                  key={stat.dept}
                  type="button"
                  onClick={() => setDeptFilter(active ? 'all' : stat.dept)}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-white border-[#E4E7EC] hover:border-[#98A2B3] text-[#101828]'
                  }`}
                  style={active ? { backgroundColor: cfg.accentHex } : undefined}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <DeptIcon
                      className="w-4 h-4 shrink-0"
                      style={{ color: active ? '#FFFFFF' : cfg.accentHex }}
                    />
                    <div
                      className={`text-xs font-medium truncate ${
                        active ? 'text-white/90' : 'text-[#475467]'
                      }`}
                    >
                      {t.roles[stat.dept]}
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                    <span className="text-lg font-bold">{stat.total}</span>
                    <span
                      className={`text-[11px] ${
                        active ? 'text-white/80' : 'text-[#0F5132]'
                      }`}
                    >
                      {stat.online} {t.online}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDeptConfig && selectedDeptKpis && (
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${selectedDeptConfig.softBgClass} ${selectedDeptConfig.borderAccentClass}`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className={`text-sm font-bold ${selectedDeptConfig.textAccentClass}`}>
                    {lang === 'am' ? selectedDeptConfig.heroTitleAm : selectedDeptConfig.heroTitleEn}
                  </h3>
                  <p className="text-xs text-[#475467] mt-0.5">
                    {lang === 'am' ? selectedDeptConfig.heroSubtitleAm : selectedDeptConfig.heroSubtitleEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeptFilter('all')}
                  className={`text-xs font-semibold hover:underline whitespace-nowrap ${selectedDeptConfig.textAccentClass}`}
                >
                  {t.allDepartments}
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {selectedDeptKpis.map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-xl border border-black/5 p-3">
                    <div className="text-[11px] text-[#667085]">{kpi.label}</div>
                    <div
                      className="mt-1 text-base font-bold tabular-nums truncate"
                      style={{ color: kpi.accent ? selectedDeptConfig.accentHex : '#101828' }}
                    >
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all', label: `${t.all} (${workers.length})` },
                  { key: 'online', label: `${t.online} (${onlineCount})` },
                  { key: 'offline', label: `${t.offline} (${workers.length - onlineCount})` },
                  {
                    key: 'approved',
                    label: `${t.approvalStatuses.approved} (${workers.filter((w) => w.approvalStatus === 'approved').length})`,
                  },
                  {
                    key: 'suspended',
                    label: `${t.approvalStatuses.suspended} (${workerSuspendedCount})`,
                  },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setWorkerStatusFilter(chip.key)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap tabular-nums ${
                    workerStatusFilter === chip.key
                      ? 'bg-[#0F5132] border-[#0F5132] text-white'
                      : 'bg-white border-[#D0D5DD] text-[#475467] hover:bg-[#F6F7F8]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1 p-1 bg-[#EAECF0] rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setWorkerViewMode('list')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    workerViewMode === 'list'
                      ? 'bg-white text-[#101828] shadow-sm'
                      : 'text-[#475467]'
                  }`}
                >
                  {lang === 'am' ? 'ዝርዝር' : 'List'}
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerViewMode('areas')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    workerViewMode === 'areas'
                      ? 'bg-white text-[#101828] shadow-sm'
                      : 'text-[#475467]'
                  }`}
                >
                  {lang === 'am' ? 'በአካባቢ' : 'Areas'}
                </button>
              </div>
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={workerSearch}
                  onChange={(e) => setWorkerSearch(e.target.value)}
                  placeholder={lang === 'am' ? 'ሰራተኛ ፈልግ (ስም፣ ስልክ፣ ዞን)...' : 'Search name, phone, zone...'}
                  className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {workerViewMode === 'areas' ? (
            <LocationWorkerDirectory
              t={t}
              lang={lang}
              workers={workers}
              deptFilter={deptFilter}
              selectedWorkerId={jobWorkerId}
              accentClass="bg-[#0F5132] hover:bg-[#0B3E26]"
              onSelectWorker={(chosen, canonicalLocation) => {
                setJobWorkerId(chosen.workerId);
                if (WORK_DEPARTMENTS.includes(chosen.roleLabel as WorkDepartment)) {
                  setJobCategory(chosen.roleLabel as JobCategory);
                }
                if (canonicalLocation) setJobLocation(canonicalLocation);
                setSubtab('jobs');
              }}
              onSelectLocationOnly={(canonicalLocation) => {
                setRegZone(canonicalLocation);
              }}
            />
          ) : (
          <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
            {filteredWorkers.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <h3 className="text-base font-semibold text-[#101828]">{t.noWorkersYet}</h3>
                <p className="text-sm text-[#667085]">{t.noWorkersDesc}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7]">
                {filteredWorkers.map((w) => (
                <div
                  key={w.workerId}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#F2F4F7] text-[#344054] text-xs font-semibold flex items-center justify-center shrink-0">
                      {getInitials(w.displayName)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#101828] truncate">
                        {w.displayName}
                      </div>
                      <div className="text-xs text-[#667085] truncate">
                        {t.roles[w.roleLabel]}
                        {w.zone ? ` · ${formatZoneDisplay(w.zone, lang)}` : ''}
                        {w.phone ? ` · ${w.phone}` : ''}
                        {w.email ? ` · ${w.email}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-semibold ${
                        w.approvalStatus === 'approved'
                          ? 'text-[#0F5132]'
                          : w.approvalStatus === 'suspended' || w.approvalStatus === 'rejected'
                            ? 'text-[#B91C1C]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {t.approvalStatuses[w.approvalStatus || 'pending']}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditWorker(w)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#D0D5DD] text-xs font-medium text-[#344054] hover:bg-[#F6F7F8] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {t.edit}
                    </button>
                    {w.approvalStatus !== 'approved' ? (
                      <button
                        type="button"
                        disabled={busyId === w.workerId}
                        onClick={() => void handleSetWorkerApproval(w, 'approved')}
                        className="min-h-[36px] px-3 rounded-lg bg-[#0F5132] text-white text-xs font-medium whitespace-nowrap"
                      >
                        {t.activateWorker}
                      </button>
                    ) : (
                      w.email.toLowerCase() !== user?.email?.toLowerCase() && (
                        <button
                          type="button"
                          disabled={busyId === w.workerId}
                          onClick={() => void handleSetWorkerApproval(w, 'suspended')}
                          className="min-h-[36px] px-2.5 rounded-lg border border-red-200 text-[#B91C1C] text-xs font-medium hover:bg-red-50 whitespace-nowrap"
                        >
                          {t.suspendWorker}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      disabled={busyId === w.workerId}
                      onClick={() => void toggleOfficeStaffRole(w)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        officeStaffIds.has(w.workerId)
                          ? 'bg-[#1E293B] border-[#1E293B] text-white'
                          : 'bg-white border-[#D0D5DD] text-[#344054] hover:bg-[#F6F7F8]'
                      }`}
                    >
                      {officeStaffIds.has(w.workerId)
                        ? lang === 'am'
                          ? 'የቢሮ ኃላፊ (አንሳ)'
                          : 'Office Staff (Revoke)'
                        : lang === 'am'
                          ? 'የቢሮ ኃላፊ አድርግ'
                          : 'Make Office Staff'}
                    </button>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        w.isOnline ? 'text-[#0F5132]' : 'text-[#667085]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          w.isOnline ? 'bg-[#12B76A]' : 'bg-[#98A2B3]'
                        }`}
                        aria-hidden="true"
                      />
                      {w.isOnline ? t.online : t.offline}
                    </span>
                  </div>
                </div>
              ))}
              </div>
            )}
          </section>
          )}
        </div>
      )}

      {/* Subtab: Assign & Manage Jobs */}
      {subtab === 'jobs' && (
        <div className="space-y-6">
          <LocationWorkerDirectory
            t={t}
            lang={lang}
            workers={workers}
            deptFilter={deptFilter}
            selectedWorkerId={jobWorkerId}
            accentClass="bg-[#0F5132] hover:bg-[#0B3E26]"
            onSelectWorker={(chosen, canonicalLocation) => {
              setJobWorkerId(chosen.workerId);
              if (WORK_DEPARTMENTS.includes(chosen.roleLabel as WorkDepartment)) {
                setJobCategory(chosen.roleLabel as JobCategory);
              }
              if (canonicalLocation) setJobLocation(canonicalLocation);
              document
                .getElementById('admin-assign-job-form')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            onSelectLocationOnly={(canonicalLocation) => {
              setJobLocation(canonicalLocation);
              document
                .getElementById('admin-assign-job-form')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            id="admin-assign-job-form"
            onSubmit={(e) => void handleAssignJob(e)}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-base font-semibold text-[#101828]">{t.assignNewJob}</h3>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.selectWorker}
              </label>
              <select
                required
                value={jobWorkerId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setJobWorkerId(nextId);
                  const chosen = workers.find((w) => w.workerId === nextId);
                  if (chosen && WORK_DEPARTMENTS.includes(chosen.roleLabel as WorkDepartment)) {
                    setJobCategory(chosen.roleLabel as JobCategory);
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828]"
              >
                {workers.length === 0 && <option value="">{t.noWorkersYet}</option>}
                {workers.map((w) => (
                  <option key={w.workerId} value={w.workerId}>
                    {w.displayName} — {t.roles[w.roleLabel]} ({w.isOnline ? t.online : t.offline})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.jobTitle}
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.title}
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  {t.departmentFilterLabel}
                </label>
                <select
                  value={jobCategory}
                  onChange={(e) => setJobCategory(e.target.value as JobCategory)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  {JOB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t.categories[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  {t.payoutAmount}
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.payoutMax}
                  step="any"
                  required
                  value={jobPayout}
                  onChange={(e) => setJobPayout(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
            </div>

            <LocationZonePicker
              lang={lang}
              label={
                lang === 'am'
                  ? `${t.location} (ክፍለ ከተማ / ሰፈር)`
                  : `${t.location} (Sub-city / Neighborhood)`
              }
              value={jobLocation}
              onChange={setJobLocation}
            />

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.dueDate}
              </label>
              <input
                type="date"
                value={jobDueDate}
                onChange={(e) => setJobDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.jobDescription}
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.description}
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D5DD] text-sm resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingJob || workers.length === 0}
              className="w-full min-h-[48px] rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingJob ? t.saving : t.assignJob}
            </button>
          </form>

          <section className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#667085] tabular-nums">
                {filteredJobs.length}
              </span>
              <select
                aria-label={t.departmentFilterLabel}
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as 'all' | WorkDepartment)}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium text-[#101828]"
              >
                <option value="all">{t.allDepartments}</option>
                {WORK_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {t.categories[dept]}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
              {filteredJobs.length === 0 ? (
                <div className="p-8 text-sm text-[#667085] text-center">{t.noJobsTitle}</div>
              ) : (
                filteredJobs.map((job) => (
                  <div key={job.jobId} className="p-4 sm:p-5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-[#667085]">
                          <span
                            className={`font-semibold ${
                              job.status === 'completed'
                                ? 'text-[#0F5132]'
                                : job.status === 'cancelled'
                                  ? 'text-[#B91C1C]'
                                  : job.status === 'in_progress'
                                    ? 'text-[#B45309]'
                                    : 'text-[#101828]'
                            }`}
                          >
                            {t.jobStatuses[job.status]}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={`font-semibold ${
                              (job.approvalStatus || 'approved') === 'approved'
                                ? 'text-[#0F5132]'
                                : job.approvalStatus === 'rejected'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#B45309]'
                            }`}
                          >
                            {t.approvalStatuses[job.approvalStatus || 'approved']}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{t.categories[job.category]}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{job.workerName}</span>
                          {job.dueDate ? ` · ${formatDateOnly(job.dueDate)}` : ''}
                        </div>
                        <div className="text-sm font-semibold text-[#101828] mt-0.5">{job.title}</div>
                        {job.workerNote && (
                          <div className="text-xs text-[#475467] mt-1">
                            {t.workerNoteLabel}: {job.workerNote}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="text-sm font-bold text-[#101828] tabular-nums">
                          {formatEtb(job.payoutEtb, lang)}
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          {job.approvalStatus === 'pending' && (
                            <button
                              type="button"
                              disabled={busyId === job.jobId}
                              onClick={() => void handleApproveJob(job.jobId, 'approved')}
                              className="text-xs font-semibold text-[#0F5132] hover:underline whitespace-nowrap"
                            >
                              {t.approve}
                            </button>
                          )}
                          {job.status !== 'completed' && job.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={busyId === job.jobId}
                              onClick={() => void handleCancelJob(job.jobId)}
                              className="text-xs font-medium text-[#B91C1C] hover:underline whitespace-nowrap"
                            >
                              {t.cancelJob}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
          </div>
        </div>
      )}

      {/* Subtab: Review Work Logs */}
      {subtab === 'logs' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#667085] tabular-nums">{filteredLogs.length}</span>
            <select
              aria-label={t.departmentFilterLabel}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'all' | WorkDepartment)}
              className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium text-[#101828]"
            >
              <option value="all">{t.allDepartments}</option>
              {WORK_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {t.categories[dept]}
                </option>
              ))}
            </select>
          </div>
          <div className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-sm text-[#667085] text-center">{t.noLogsTitle}</div>
            ) : (
              filteredLogs.map((log) => (
              <div key={log.logId} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-[#667085]">
                      <span
                        className={`font-semibold ${
                          log.status === 'approved'
                            ? 'text-[#0F5132]'
                            : log.status === 'rejected'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {t.logStatuses[log.status]}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{log.workerName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatDateOnly(log.workDate)}</span>
                    </div>
                    <div className="text-sm sm:text-base font-semibold text-[#101828]">
                      {log.title}
                    </div>
                    <div className="text-xs text-[#667085] tabular-nums">
                      {t.categories[log.category]} · {log.quantity}x · {log.hoursWorked}h
                      {log.location ? ` · ${formatZoneDisplay(log.location, lang)}` : ''}
                    </div>
                    {formatDetailEntries(log.category, log.details, lang).length > 0 && (
                      <div className="text-xs font-medium text-[#344054] bg-[#F6F7F8] rounded-lg px-2.5 py-1.5 inline-block">
                        {formatDetailEntries(log.category, log.details, lang).join(' · ')}
                      </div>
                    )}
                    {log.notes && <p className="text-xs text-[#475467]">{log.notes}</p>}
                  </div>
                  <div className="text-base font-bold text-[#101828] tabular-nums shrink-0">
                    {formatEtb(log.requestedAmountEtb, lang)}
                  </div>
                </div>

                {log.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.adminNote}
                      value={reviewNotes[log.logId] ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({
                          ...prev,
                          [log.logId]: e.target.value,
                        }))
                      }
                      placeholder={t.adminFeedbackOptional}
                      className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === log.logId}
                      onClick={() => void handleReviewLog(log, 'approved')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {t.approve}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === log.logId}
                      onClick={() => void handleReviewLog(log, 'rejected')}
                      className="min-h-[42px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <XCircle className="w-4 h-4" />
                      {t.reject}
                    </button>
                  </div>
                )}
                {log.status !== 'pending' && log.adminNote && (
                  <div className="text-xs text-[#475467]">
                    <span className="font-medium">{t.adminNoteLabel}: </span>
                    {log.adminNote}
                  </div>
                )}
              </div>
            ))
            )}
          </div>
        </section>
      )}

      {/* Subtab: Record & Manage Payments */}
      {subtab === 'payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleRecordPayment(e)}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4"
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
                {workers.length === 0 && <option value="">{t.noWorkersYet}</option>}
                {workers.map((w) => (
                  <option key={w.workerId} value={w.workerId}>
                    {w.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                placeholder={lang === 'am' ? 'ምሳሌ፡ ታህሳስ ሳምንት 4' : 'e.g. Dec Week 4'}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  {t.paymentReference} {isReferenceRequired(payMethod) && <span className="text-[#B91C1C]">*</span>}
                </label>
                <input
                  type="text"
                  required={isReferenceRequired(payMethod)}
                  minLength={isReferenceRequired(payMethod) ? 3 : undefined}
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
                <select
                  value={payStatus}
                  onChange={(e) => setPayStatus(e.target.value as PaymentStatus)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  <option value="paid">{t.paymentStatuses.paid}</option>
                  <option value="processing">{t.paymentStatuses.processing}</option>
                </select>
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
              disabled={savingPayment || workers.length === 0}
              className="w-full min-h-[48px] rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingPayment ? t.saving : t.recordPayment}
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
            {payments.length === 0 ? (
              <div className="p-8 text-sm text-[#667085] text-center">{t.noPaymentsTitle}</div>
            ) : (
              payments.map((payment) => (
                <div key={payment.paymentId} className="p-4 sm:p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-[#667085]">
                      <span
                        className={`font-semibold ${
                          payment.status === 'paid'
                            ? 'text-[#0F5132]'
                            : payment.status === 'rejected'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {t.paymentStatuses[payment.status]}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{payment.workerName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{t.paymentMethods[payment.method]}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#101828]">
                      {payment.periodLabel}
                    </div>
                    <div className="text-xs text-[#667085] tabular-nums">
                      {formatTimestamp(payment.createdAt, lang)}
                      {payment.reference ? ` · ${payment.reference}` : ''}
                    </div>
                    {payment.status === 'rejected' && payment.rejectionReason && (
                      <div className="text-xs font-medium text-[#B91C1C]">
                        {lang === 'am' ? 'ምክንያት፡ ' : 'Reason: '}
                        {payment.rejectionReason}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div
                      className={`text-sm font-bold tabular-nums ${
                        payment.status === 'rejected' ? 'line-through text-[#667085]' : 'text-[#0F5132]'
                      }`}
                    >
                      {formatEtb(payment.amountEtb, lang)}
                    </div>
                    {payment.status === 'processing' && (
                      <button
                        type="button"
                        disabled={busyId === payment.paymentId}
                        onClick={() => void markPaymentPaid(payment.paymentId)}
                        className="text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap"
                      >
                        {t.paymentStatuses.paid}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {subtab === 'integration' && (
        <KasMarketIntegrationPanel t={t} lang={lang} />
      )}

      {editingWorker && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E7EC] max-h-[92vh] overflow-y-auto">
            <div className="px-5 pt-4 pb-3 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
              <h3 className="text-base font-semibold text-[#101828]">{t.editProfile}</h3>
              <button
                type="button"
                onClick={() => setEditingWorker(null)}
                aria-label={t.close}
                className="min-h-[40px] min-w-[40px] rounded-xl text-[#475467] hover:bg-[#F6F7F8] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveWorkerEdit(e)} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.fullName}
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.displayName}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.phoneNumber}
                </label>
                <input
                  type="tel"
                  maxLength={FIELD_LIMITS.phone}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">
                    {t.roleLabel}
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as WorkerRole)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                  >
                    {WORK_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {t.roles[dept]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">
                    {t.paymentStatus}
                  </label>
                  <select
                    value={editApproval}
                    onChange={(e) => setEditApproval(e.target.value as WorkerApprovalStatus)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                  >
                    <option value="approved">{t.approvalStatuses.approved}</option>
                    <option value="pending">{t.approvalStatuses.pending}</option>
                    <option value="suspended">{t.approvalStatuses.suspended}</option>
                    <option value="rejected">{t.approvalStatuses.rejected}</option>
                  </select>
                </div>
              </div>
              <LocationZonePicker
                lang={lang}
                label={
                  lang === 'am'
                    ? `${t.workZone} (ክፍለ ከተማ / ሰፈር)`
                    : `${t.workZone} (Sub-city / Neighborhood)`
                }
                value={editZone}
                onChange={setEditZone}
              />
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingWorker(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E4E7EC] text-sm font-medium text-[#344054]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editName.trim()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingEdit ? t.saving : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
