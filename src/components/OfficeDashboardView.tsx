import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Megaphone,
  Phone,
  Search,
  Trash2,
  UserPlus,
  XCircle,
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
  computeDepartmentKpis,
  DEPARTMENT_CONFIGS,
  formatDetailEntries,
  resolveDepartment,
} from '../lib/departments';
import {
  clampNumber,
  clampText,
  formatDateOnly,
  formatEtb,
  formatRelativeTime,
  getInitials,
  todayIsoDate,
} from '../lib/format';
import {
  FIELD_LIMITS,
  JOB_CATEGORIES,
  PAYMENT_METHODS,
  WORK_DEPARTMENTS,
  type AppLanguage,
  type JobCategory,
  type JobRecord,
  type OfficeNoticeRecord,
  type PaymentMethod,
  type PaymentRecord,
  type PaymentStatus,
  type WorkDepartment,
  type WorkLogRecord,
  type WorkerProfile,
  type WorkerRegistrationRecord,
  type WorkerRole,
} from '../types';

interface OfficeDashboardViewProps {
  t: Translations;
  lang: AppLanguage;
}

type OfficeSection = 'command' | 'dispatch' | 'review' | 'roster' | 'payouts' | 'notices';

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

export function OfficeDashboardView({ t, lang }: OfficeDashboardViewProps) {
  const { user, worker, isAdmin, canAccessOffice, authReady } = useAuth();
  const [section, setSection] = useState<OfficeSection>('command');
  const [deptFilter, setDeptFilter] = useState<'all' | WorkDepartment>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [registrations, setRegistrations] = useState<WorkerRegistrationRecord[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notices, setNotices] = useState<OfficeNoticeRecord[]>([]);

  // Dispatch form
  const [jobWorkerId, setJobWorkerId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobCategory, setJobCategory] = useState<JobCategory>('delivery');
  const [jobLocation, setJobLocation] = useState('');
  const [jobPayout, setJobPayout] = useState('');
  const [jobDueDate, setJobDueDate] = useState(todayIsoDate());
  const [jobDesc, setJobDesc] = useState('');
  const [savingJob, setSavingJob] = useState(false);

  // Review note drafts + Office work log submission
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [logWorkerId, setLogWorkerId] = useState('');
  const [logTitle, setLogTitle] = useState('');
  const [logCategory, setLogCategory] = useState<JobCategory>('delivery');
  const [logAmount, setLogAmount] = useState('');
  const [logQty, setLogQty] = useState('1');
  const [logHours, setLogHours] = useState('1');
  const [logLocation, setLogLocation] = useState('');
  const [logDate, setLogDate] = useState(todayIsoDate());
  const [logNotes, setLogNotes] = useState('');
  const [savingLog, setSavingLog] = useState(false);

  // Worker registration form (submitted for Admin approval when !isAdmin)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<WorkerRole>('delivery');
  const [regZone, setRegZone] = useState('');
  const [savingReg, setSavingReg] = useState(false);

  // Payout form
  const [payWorkerId, setPayWorkerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('telebirr');
  const [payRef, setPayRef] = useState('');
  const [payPeriod, setPayPeriod] = useState('');
  const [payStatus, setPayStatus] = useState<PaymentStatus>(isAdmin ? 'paid' : 'processing');
  const [payNote, setPayNote] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Notice form
  const [noticeDept, setNoticeDept] = useState<'all' | WorkDepartment>('all');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [savingNotice, setSavingNotice] = useState(false);

  useEffect(() => {
    if (!authReady || !canAccessOffice || !user) return;

    const unsubWorkers = onSnapshot(
      query(collection(db, 'workers'), limit(150)),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as WorkerProfile);
        rows.sort((a, b) => Number(b.isOnline) - Number(a.isOnline));
        setWorkers(rows);
      },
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
      query(collection(db, 'payments'), limit(150)),
      (snap) => setPayments(sortByCreatedDesc(snap.docs.map((d) => d.data() as PaymentRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'payments')
    );

    const unsubNotices = onSnapshot(
      query(collection(db, 'officeNotices'), limit(50)),
      (snap) => setNotices(sortByCreatedDesc(snap.docs.map((d) => d.data() as OfficeNoticeRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'officeNotices')
    );

    const unsubRegistrations = onSnapshot(
      query(collection(db, 'workerRegistrations'), limit(150)),
      (snap) =>
        setRegistrations(
          sortByCreatedDesc(snap.docs.map((d) => d.data() as WorkerRegistrationRecord))
        ),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workerRegistrations')
    );

    return () => {
      unsubWorkers();
      unsubJobs();
      unsubLogs();
      unsubPayments();
      unsubNotices();
      unsubRegistrations();
    };
  }, [authReady, canAccessOffice, user]);

  useEffect(() => {
    if (workers.length > 0 && !jobWorkerId) setJobWorkerId(workers[0].workerId);
    if (workers.length > 0 && !payWorkerId) setPayWorkerId(workers[0].workerId);
    if (workers.length > 0 && !logWorkerId) setLogWorkerId(workers[0].workerId);
  }, [workers, jobWorkerId, payWorkerId, logWorkerId]);

  useEffect(() => {
    if (!isAdmin && payStatus !== 'processing') {
      setPayStatus('processing');
    }
  }, [isAdmin, payStatus]);

  const q = searchQuery.trim().toLowerCase();

  const onlineWorkersCount = useMemo(() => workers.filter((w) => w.isOnline).length, [workers]);
  const openJobsCount = useMemo(
    () => jobs.filter((j) => j.status === 'assigned' || j.status === 'in_progress').length,
    [jobs]
  );
  const pendingLogsCount = useMemo(
    () => workLogs.filter((l) => l.status === 'pending').length,
    [workLogs]
  );

  const commandMatrix = useMemo(() => {
    return WORK_DEPARTMENTS.map((dept) => {
      const deptWorkers = workers.filter((w) => w.roleLabel === dept);
      const deptJobs = jobs.filter((j) => resolveDepartment(j.category) === dept);
      const deptLogs = workLogs.filter((l) => resolveDepartment(l.category) === dept);
      const deptPayments = payments.filter((p) =>
        deptWorkers.some((w) => w.workerId === p.workerId)
      );
      const kpis = computeDepartmentKpis(dept, jobs, workLogs, deptPayments, lang);
      return {
        dept,
        totalWorkers: deptWorkers.length,
        onlineWorkers: deptWorkers.filter((w) => w.isOnline).length,
        openJobs: deptJobs.filter((j) => j.status === 'assigned' || j.status === 'in_progress').length,
        pendingLogs: deptLogs.filter((l) => l.status === 'pending').length,
        highlightMetric: kpis[1] || kpis[0],
      };
    });
  }, [workers, jobs, workLogs, payments, lang]);

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (deptFilter !== 'all' && w.roleLabel !== deptFilter) return false;
      if (availabilityFilter === 'online' && !w.isOnline) return false;
      if (availabilityFilter === 'offline' && w.isOnline) return false;
      if (
        q &&
        !`${w.displayName} ${w.phone} ${w.zone} ${w.email}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workers, deptFilter, availabilityFilter, q]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (deptFilter !== 'all' && resolveDepartment(j.category) !== deptFilter) return false;
      if (
        q &&
        !`${j.title} ${j.workerName} ${j.location}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, deptFilter, q]);

  const filteredLogs = useMemo(() => {
    return workLogs.filter((l) => {
      if (deptFilter !== 'all' && resolveDepartment(l.category) !== deptFilter) return false;
      if (
        q &&
        !`${l.title} ${l.workerName} ${l.location}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workLogs, deptFilter, q]);

  const reconciliationRows = useMemo(() => {
    return workers
      .filter((w) => deptFilter === 'all' || w.roleLabel === deptFilter)
      .map((w) => {
        const approvedLogsEtb = workLogs
          .filter((l) => l.workerId === w.workerId && l.status === 'approved')
          .reduce((sum, l) => sum + l.requestedAmountEtb, 0);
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
          paidEtb,
          processingEtb,
          balanceEtb,
        };
      })
      .sort((a, b) => b.balanceEtb - a.balanceEtb);
  }, [workers, workLogs, payments, deptFilter]);

  if (!canAccessOffice) return null;

  async function handleDispatchJob(e: FormEvent) {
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
        approvalStatus: isAdmin ? 'approved' : 'pending',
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
        isAdmin
          ? lang === 'am'
            ? `ስራው ለ${target.displayName} ተመድቧል።`
            : `Dispatched to ${target.displayName}.`
          : lang === 'am'
            ? `ስራው ለ${target.displayName} ተዘጋጅቶ ለAdmin ፈቃድ ተልኳል።`
            : `Job for ${target.displayName} submitted for Admin approval.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'jobs');
    } finally {
      setSavingJob(false);
    }
  }

  async function handleJobStatusOverride(jobId: string, status: 'completed' | 'cancelled') {
    if (!isAdmin) return;
    setBusyId(jobId);
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        status,
        ...(status === 'completed' ? { completedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveVerificationNote(log: WorkLogRecord) {
    setBusyId(log.logId);
    try {
      await updateDoc(doc(db, 'workLogs', log.logId), {
        adminNote: clampText(reviewNotes[log.logId] ?? log.adminNote ?? '', FIELD_LIMITS.adminNote),
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        lang === 'am' ? 'የቢሮ ማረጋገጫ ማስታወሻ ተቀምጧል።' : 'Verification note saved for Admin review.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workLogs/${log.logId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleReviewLog(log: WorkLogRecord, nextStatus: 'approved' | 'rejected') {
    if (!isAdmin) return;
    setBusyId(log.logId);
    try {
      await updateDoc(doc(db, 'workLogs', log.logId), {
        status: nextStatus,
        adminNote: clampText(reviewNotes[log.logId] ?? log.adminNote ?? '', FIELD_LIMITS.adminNote),
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        nextStatus === 'approved'
          ? lang === 'am'
            ? 'የስራ ምዝገባው ጸድቋል።'
            : 'Work log approved.'
          : lang === 'am'
            ? 'የስራ ምዝገባው ተመልሷል።'
            : 'Work log returned.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workLogs/${log.logId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleOfficeCreateWorkLog(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const target = workers.find((w) => w.workerId === logWorkerId);
    if (!target || !logTitle.trim()) return;
    setSavingLog(true);
    setFeedback(null);
    try {
      const ref = doc(collection(db, 'workLogs'));
      await setDoc(ref, {
        logId: ref.id,
        workerId: target.workerId,
        workerName: clampText(target.displayName, FIELD_LIMITS.workerName),
        jobId: '',
        title: clampText(logTitle, FIELD_LIMITS.title),
        category: logCategory,
        quantity: clampNumber(Number(logQty || 1), 1, FIELD_LIMITS.quantityMax),
        hoursWorked: clampNumber(Number(logHours || 0), 0, FIELD_LIMITS.hoursMax),
        requestedAmountEtb: clampNumber(Number(logAmount || 0), 0, FIELD_LIMITS.requestedAmountMax),
        location: clampText(logLocation, FIELD_LIMITS.location),
        notes: clampText(logNotes, FIELD_LIMITS.notes),
        workDate: logDate || todayIsoDate(),
        status: 'pending',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLogTitle('');
      setLogAmount('');
      setLogQty('1');
      setLogHours('1');
      setLogLocation('');
      setLogNotes('');
      setFeedback(
        lang === 'am'
          ? `የስራ ምዝገባው ለ${target.displayName} ቀርቦ የAdmin ፈቃድ ይጠብቃል።`
          : `Work log submitted for ${target.displayName} and awaiting Admin approval.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'workLogs');
    } finally {
      setSavingLog(false);
    }
  }

  async function handleSubmitRegistration(e: FormEvent) {
    e.preventDefault();
    if (!user || !regName.trim() || !regEmail.trim()) return;
    setSavingReg(true);
    setFeedback(null);
    try {
      const ref = doc(collection(db, 'workerRegistrations'));
      await setDoc(ref, {
        registrationId: ref.id,
        displayName: clampText(regName, FIELD_LIMITS.displayName),
        email: clampText(regEmail.trim().toLowerCase(), FIELD_LIMITS.email),
        phone: clampText(regPhone, FIELD_LIMITS.phone),
        roleLabel: regRole,
        zone: clampText(regZone, FIELD_LIMITS.zone),
        approvalStatus: isAdmin ? 'approved' : 'pending',
        adminNote: '',
        submittedBy: user.uid,
        submittedByName: clampText(
          worker?.displayName || user.displayName || (isAdmin ? 'Admin' : 'Office Staff'),
          FIELD_LIMITS.displayName
        ),
        approvedBy: isAdmin ? user.uid : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegZone('');
      setFeedback(
        isAdmin
          ? lang === 'am'
            ? 'ሰራተኛው ተመዝግቦ ጸድቋል።'
            : 'Worker registered and approved.'
          : lang === 'am'
            ? 'የሰራተኛ መገለጫው ለAdmin ፈቃድ ተልኳል።'
            : 'Worker registration sent for Admin approval.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'workerRegistrations');
    } finally {
      setSavingReg(false);
    }
  }

  async function handleReassignWorkerDept(w: WorkerProfile, nextRole: WorkerRole) {
    if (!isAdmin || w.roleLabel === nextRole) return;
    setBusyId(w.workerId);
    try {
      await updateDoc(doc(db, 'workers', w.workerId), {
        roleLabel: nextRole,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        lang === 'am'
          ? `${w.displayName} ወደ ${t.roles[nextRole]} ተዛውሯል።`
          : `${w.displayName} moved to ${t.roles[nextRole]}.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workers/${w.workerId}`);
    } finally {
      setBusyId(null);
    }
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
            : `Payment for ${target.displayName} sent for Admin approval.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'payments');
    } finally {
      setSavingPay(false);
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

  async function handlePostNotice(e: FormEvent) {
    e.preventDefault();
    if (!user || !noticeTitle.trim() || !noticeMsg.trim()) return;
    setSavingNotice(true);
    setFeedback(null);
    try {
      const ref = doc(collection(db, 'officeNotices'));
      await setDoc(ref, {
        noticeId: ref.id,
        department: noticeDept,
        title: clampText(noticeTitle, 100),
        message: clampText(noticeMsg, 400),
        authorName: clampText(worker?.displayName || user.displayName || 'Office Desk', 80),
        createdBy: user.uid,
        active: isAdmin ? true : false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNoticeTitle('');
      setNoticeMsg('');
      setFeedback(
        isAdmin
          ? lang === 'am'
            ? 'የቢሮ መመሪያው ለሰራተኞች ተልኳል።'
            : 'Office notice published.'
          : lang === 'am'
            ? 'መመሪያው ረቂቅ ሆኖ ለAdmin ፈቃድ ተልኳል።'
            : 'Notice saved as draft and sent for Admin approval.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'officeNotices');
    } finally {
      setSavingNotice(false);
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

  function exportRosterCsv() {
    downloadCsv(
      `kas-workers-roster-${todayIsoDate()}.csv`,
      ['Name', 'Department', 'Status', 'Phone', 'Zone', 'Email'],
      filteredWorkers.map((w) => [
        w.displayName,
        t.roles[w.roleLabel],
        w.isOnline ? 'Online' : 'Offline',
        w.phone,
        w.zone,
        w.email,
      ])
    );
  }

  function exportLogsCsv() {
    downloadCsv(
      `kas-work-logs-${todayIsoDate()}.csv`,
      ['Date', 'Worker', 'Department', 'Title', 'Quantity', 'Hours', 'Requested ETB', 'Status', 'Details'],
      filteredLogs.map((l) => [
        l.workDate,
        l.workerName,
        t.categories[l.category],
        l.title,
        l.quantity,
        l.hoursWorked,
        l.requestedAmountEtb,
        l.status,
        formatDetailEntries(l.category, l.details, 'en').join(' | '),
      ])
    );
  }

  function exportPayoutCsv() {
    downloadCsv(
      `kas-payout-summary-${todayIsoDate()}.csv`,
      ['Worker', 'Department', 'Approved Logs ETB', 'Paid ETB', 'Processing ETB', 'Balance ETB'],
      reconciliationRows.map((r) => [
        r.worker.displayName,
        t.roles[r.worker.roleLabel],
        r.approvedLogsEtb,
        r.paidEtb,
        r.processingEtb,
        r.balanceEtb,
      ])
    );
  }

  const navButtons: { key: OfficeSection; label: string }[] = [
    { key: 'command', label: lang === 'am' ? 'መቆጣጠሪያ' : 'Command' },
    { key: 'dispatch', label: lang === 'am' ? 'ስራ መላኪያ' : 'Dispatch' },
    {
      key: 'review',
      label: `${lang === 'am' ? 'ማረጋገጫ' : 'Review'}${pendingLogsCount > 0 ? ` (${pendingLogsCount})` : ''}`,
    },
    { key: 'roster', label: lang === 'am' ? 'ሰራተኞች' : 'Roster' },
    { key: 'payouts', label: lang === 'am' ? 'ክፍያ ማመሳከሪያ' : 'Payouts' },
    { key: 'notices', label: lang === 'am' ? 'መመሪያዎች' : 'Notices' },
  ];

  const activeAccent = deptFilter === 'all' ? '#1E293B' : DEPARTMENT_CONFIGS[deptFilter].accentHex;

  return (
    <div className="space-y-6">
      {/* Dedicated Office Header */}
      <section
        className="rounded-2xl p-5 sm:p-6 text-white flex flex-col gap-5"
        style={{ backgroundColor: activeAccent }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-white/75">
              {lang === 'am' ? 'Kas Market — የቢሮ ስራ መቆጣጠሪያ' : 'Kas Market — Office Control Desk'}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {deptFilter === 'all'
                ? lang === 'am'
                  ? 'ሁሉም 8 የስራ ዘርፎች በአንድ መቆጣጠሪያ'
                  : 'All 8 Departments Supervision Desk'
                : t.roles[deptFilter]}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 text-left md:text-right shrink-0">
            <div>
              <div className="text-[11px] text-white/75">Online</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">
                {onlineWorkersCount}/{workers.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/75">{lang === 'am' ? 'ንቁ ስራዎች' : 'Open Jobs'}</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{openJobsCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-white/75">{lang === 'am' ? 'ግምገማ' : 'Pending'}</div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{pendingLogsCount}</div>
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
                  ? 'bg-white text-[#101828]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* Shared Department & Search Toolbar */}
      {section !== 'command' && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'am' ? 'ስም፣ ስልክ፣ ቦታ ወይም ስራ ፈልግ...' : 'Search name, phone, location, job...'}
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-[#D0D5DD] bg-white text-sm"
            />
          </div>

          <select
            aria-label={t.departmentFilterLabel}
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as 'all' | WorkDepartment)}
            className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium text-[#101828]"
          >
            <option value="all">{t.allDepartments}</option>
            {WORK_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {t.roles[dept]}
              </option>
            ))}
          </select>

          {section === 'roster' && (
            <button
              type="button"
              onClick={exportRosterCsv}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
          )}
          {section === 'review' && (
            <button
              type="button"
              onClick={exportLogsCsv}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
          )}
          {section === 'payouts' && (
            <button
              type="button"
              onClick={exportPayoutCsv}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div className="p-3 rounded-xl bg-[#ECFDF3] border border-[#ABEFC6] text-xs font-medium text-[#067647]">
          {feedback}
        </div>
      )}

      {/* 1. Command Grid across all 8 departments */}
      {section === 'command' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {commandMatrix.map((row) => {
              const cfg = DEPARTMENT_CONFIGS[row.dept];
              const DeptIcon = cfg.icon;
              return (
                <article
                  key={row.dept}
                  className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${cfg.softBgClass} ${cfg.borderAccentClass}`}>
                    <div className={`flex items-center gap-2 min-w-0 font-semibold text-xs ${cfg.textAccentClass}`}>
                      <DeptIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t.roles[row.dept]}</span>
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums text-[#0F5132] shrink-0">
                      {row.onlineWorkers}/{row.totalWorkers} On
                    </span>
                  </div>

                  <div className="p-4 flex-1 space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <div className="text-[#667085]">{lang === 'am' ? 'ንቁ ስራ' : 'Open'}</div>
                        <div className="text-lg font-bold text-[#101828] tabular-nums">{row.openJobs}</div>
                      </div>
                      <div>
                        <div className="text-[#667085]">{lang === 'am' ? 'ግምገማ' : 'Review'}</div>
                        <div className="text-lg font-bold text-[#B45309] tabular-nums">{row.pendingLogs}</div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#F2F4F7]">
                      <div className="text-[11px] text-[#667085]">{row.highlightMetric.label}</div>
                      <div className="text-sm font-bold tabular-nums" style={{ color: cfg.accentHex }}>
                        {row.highlightMetric.value}
                      </div>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDeptFilter(row.dept);
                          setJobCategory(row.dept);
                          setSection('dispatch');
                        }}
                        className="flex-1 min-h-[38px] px-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap"
                        style={{ backgroundColor: cfg.accentHex }}
                      >
                        {lang === 'am' ? 'ስራ ላክ' : 'Dispatch'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeptFilter(row.dept);
                          setSection('review');
                        }}
                        className="flex-1 min-h-[38px] px-2 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] whitespace-nowrap"
                      >
                        {lang === 'am' ? 'አረጋግጥ' : 'Review'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Dispatch Desk */}
      {section === 'dispatch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleDispatchJob(e)}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-base font-semibold text-[#101828]">
              {lang === 'am' ? 'አዲስ ስራ መላኪያ (Dispatch)' : 'Dispatch New Job'}
            </h3>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.selectWorker}
              </label>
              <select
                required
                value={jobWorkerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setJobWorkerId(id);
                  const chosen = workers.find((w) => w.workerId === id);
                  if (chosen && WORK_DEPARTMENTS.includes(chosen.roleLabel as WorkDepartment)) {
                    setJobCategory(chosen.roleLabel as JobCategory);
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
              >
                {workers.length === 0 && <option value="">{t.noWorkersYet}</option>}
                {workers.map((w) => (
                  <option key={w.workerId} value={w.workerId}>
                    {w.isOnline ? '● ' : '○ '}
                    {w.displayName} — {t.roles[w.roleLabel]}
                  </option>
                ))}
              </select>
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
                  {t.location}
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.location}
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm"
                />
              </div>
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
              className="w-full min-h-[48px] rounded-xl bg-[#1E293B] hover:bg-[#0F172A] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingJob ? t.saving : isAdmin ? t.assignJob : t.submitForAdminApproval}
            </button>
            {!isAdmin && (
              <p className="text-[11px] text-[#667085] text-center">{t.adminApprovesFinal}</p>
            )}
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
            {filteredJobs.length === 0 ? (
              <div className="p-8 text-sm text-[#667085] text-center">{t.noJobsTitle}</div>
            ) : (
              filteredJobs.map((job) => {
                const cfg = DEPARTMENT_CONFIGS[resolveDepartment(job.category)];
                const approval = job.approvalStatus || 'approved';
                return (
                  <div key={job.jobId} className="p-4 sm:p-5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-[#667085]">
                          <span className={`font-semibold ${cfg.textAccentClass}`}>
                            {t.categories[job.category]}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-[#101828]">
                            {t.jobStatuses[job.status]}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={`font-semibold ${
                              approval === 'approved'
                                ? 'text-[#0F5132]'
                                : approval === 'rejected'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#B45309]'
                            }`}
                          >
                            {t.approvalStatuses[approval]}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{job.workerName}</span>
                          {job.dueDate ? ` · ${formatDateOnly(job.dueDate)}` : ''}
                        </div>
                        <div className="text-sm font-semibold text-[#101828] mt-0.5">{job.title}</div>
                        {job.location && (
                          <div className="text-xs text-[#667085] mt-0.5">{job.location}</div>
                        )}
                        {job.workerNote && (
                          <div className="text-xs text-[#344054] mt-1">
                            {t.workerNoteLabel}: {job.workerNote}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 space-y-1.5">
                        <div className="text-sm font-bold text-[#101828] tabular-nums">
                          {formatEtb(job.payoutEtb, lang)}
                        </div>
                        {isAdmin && job.status !== 'completed' && job.status !== 'cancelled' && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={busyId === job.jobId}
                              onClick={() => void handleJobStatusOverride(job.jobId, 'completed')}
                              className="text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap"
                            >
                              {lang === 'am' ? 'ጨርስ' : 'Done'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === job.jobId}
                              onClick={() => void handleJobStatusOverride(job.jobId, 'cancelled')}
                              className="text-xs font-medium text-[#B91C1C] hover:underline whitespace-nowrap"
                            >
                              {t.cancelJob}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* 3. Work Log Verification Desk */}
      {section === 'review' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleOfficeCreateWorkLog(e)}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-3.5"
          >
            <div>
              <h3 className="text-base font-semibold text-[#101828]">
                {lang === 'am' ? 'ለሰራተኛ ስራ መዝግብ' : 'Submit Work Log for Worker'}
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">{t.adminApprovesFinal}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.selectWorker}
              </label>
              <select
                required
                value={logWorkerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setLogWorkerId(id);
                  const chosen = workers.find((w) => w.workerId === id);
                  if (chosen && WORK_DEPARTMENTS.includes(chosen.roleLabel as WorkDepartment)) {
                    setLogCategory(chosen.roleLabel as JobCategory);
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
              >
                {workers.length === 0 && <option value="">{t.noWorkersYet}</option>}
                {workers.map((w) => (
                  <option key={w.workerId} value={w.workerId}>
                    {w.displayName} — {t.roles[w.roleLabel]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.departmentFilterLabel}
                </label>
                <select
                  value={logCategory}
                  onChange={(e) => setLogCategory(e.target.value as JobCategory)}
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
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.workDate}
                </label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">{t.taskTitle}</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.title}
                value={logTitle}
                onChange={(e) => setLogTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.quantity}
                </label>
                <input
                  type="number"
                  min={1}
                  max={FIELD_LIMITS.quantityMax}
                  value={logQty}
                  onChange={(e) => setLogQty(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.hoursWorked}
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.hoursMax}
                  step="any"
                  value={logHours}
                  onChange={(e) => setLogHours(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">ETB</label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.requestedAmountMax}
                  step="any"
                  value={logAmount}
                  onChange={(e) => setLogAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">{t.location}</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.location}
                value={logLocation}
                onChange={(e) => setLogLocation(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">{t.notes}</label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.notes}
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D0D5DD] text-sm resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingLog || workers.length === 0 || !logTitle.trim()}
              className="w-full min-h-[46px] rounded-xl bg-[#1E293B] hover:bg-[#0F172A] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingLog ? t.submitting : t.submitForAdminApproval}
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-sm text-[#667085] text-center">{t.noLogsTitle}</div>
            ) : (
              filteredLogs.map((log) => {
                const cfg = DEPARTMENT_CONFIGS[resolveDepartment(log.category)];
                const details = formatDetailEntries(log.category, log.details, lang);
                return (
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
                          <span className={`font-medium ${cfg.textAccentClass}`}>
                            {t.categories[log.category]}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{log.workerName}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">{formatDateOnly(log.workDate)}</span>
                        </div>
                        <div className="text-sm sm:text-base font-semibold text-[#101828]">
                          {log.title}
                        </div>
                        <div className="text-xs text-[#667085] tabular-nums">
                          {log.quantity}x · {log.hoursWorked}h
                          {log.location ? ` · ${log.location}` : ''}
                        </div>
                        {details.length > 0 && (
                          <div className={`text-xs rounded-lg px-2.5 py-1.5 inline-block border ${cfg.softBgClass} ${cfg.borderAccentClass} text-[#344054]`}>
                            {details.join(' · ')}
                          </div>
                        )}
                        {log.notes && <p className="text-xs text-[#475467]">{log.notes}</p>}
                      </div>

                      <div className="text-base font-bold text-[#101828] tabular-nums shrink-0">
                        {formatEtb(log.requestedAmountEtb, lang)}
                      </div>
                    </div>

                    {log.status === 'pending' ? (
                      <div className="space-y-1.5 pt-1">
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
                            placeholder={
                              isAdmin
                                ? t.adminFeedbackOptional
                                : lang === 'am'
                                  ? 'ለAdmin ማረጋገጫ ማስታወሻ...'
                                  : 'Verification note for Admin...'
                            }
                            className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] text-xs"
                          />
                          {isAdmin ? (
                            <>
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
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === log.logId}
                              onClick={() => void handleSaveVerificationNote(log)}
                              className="min-h-[42px] px-4 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold whitespace-nowrap"
                            >
                              {t.saveNote}
                            </button>
                          )}
                        </div>
                        {!isAdmin && (
                          <p className="text-[11px] text-[#667085]">{t.adminApprovesFinal}</p>
                        )}
                      </div>
                    ) : (
                      log.adminNote && (
                        <div className="text-xs text-[#475467]">
                          <span className="font-medium">{t.adminNoteLabel}: </span>
                          {log.adminNote}
                        </div>
                      )
                    )}
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* 4. Shift Roster + Worker Registration Submission */}
      {section === 'roster' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSubmitRegistration(e)}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-3.5"
          >
            <div className="flex items-start gap-2.5">
              <UserPlus className="w-4 h-4 text-[#1E293B] mt-1 shrink-0" />
              <div>
                <h3 className="text-base font-semibold text-[#101828]">
                  {t.registerWorkerTitle}
                </h3>
                {!isAdmin && (
                  <p className="text-xs text-[#667085] mt-0.5">{t.adminApprovesFinal}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.fullName}
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.displayName}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.registerWorkerEmail}
              </label>
              <input
                type="email"
                required
                maxLength={FIELD_LIMITS.email}
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="worker@gmail.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.phoneNumber}
                </label>
                <input
                  type="tel"
                  maxLength={FIELD_LIMITS.phone}
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+251 9..."
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.roleLabel}
                </label>
                <select
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value as WorkerRole)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  {WORK_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {t.roles[dept]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {t.workZone}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.zone}
                value={regZone}
                onChange={(e) => setRegZone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingReg || !regName.trim() || !regEmail.trim()}
              className="w-full min-h-[48px] rounded-xl bg-[#1E293B] hover:bg-[#0F172A] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingReg ? t.saving : isAdmin ? t.registerWorkerBtn : t.submitForAdminApproval}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-1 p-1 bg-[#EAECF0] rounded-xl w-fit">
              {(['all', 'online', 'offline'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAvailabilityFilter(status)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap ${
                    availabilityFilter === status
                      ? 'bg-white text-[#101828] shadow-sm'
                      : 'text-[#475467]'
                  }`}
                >
                  {status === 'all' ? t.all : status === 'online' ? t.online : t.offline}
                </button>
              ))}
            </div>

            <section className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
              {filteredWorkers.length === 0 ? (
                <div className="p-8 text-sm text-[#667085] text-center">{t.noWorkersYet}</div>
              ) : (
                filteredWorkers.map((w) => {
                  const cfg = DEPARTMENT_CONFIGS[resolveDepartment(w.roleLabel)];
                  const approval = w.approvalStatus || 'pending';
                  return (
                    <div
                      key={w.workerId}
                      className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${cfg.softBgClass} ${cfg.textAccentClass}`}
                        >
                          {getInitials(w.displayName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#101828] truncate">
                              {w.displayName}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                w.isOnline ? 'text-[#0F5132]' : 'text-[#667085]'
                              }`}
                            >
                              · {w.isOnline ? t.online : t.offline}
                            </span>
                            <span
                              className={`text-[11px] font-medium ${
                                approval === 'approved'
                                  ? 'text-[#0F5132]'
                                  : approval === 'pending'
                                    ? 'text-[#B45309]'
                                    : 'text-[#B91C1C]'
                              }`}
                            >
                              · {t.approvalStatuses[approval]}
                            </span>
                          </div>
                          <div className="text-xs text-[#667085] truncate">
                            {w.zone || '—'} · {formatRelativeTime(w.lastStatusChangeAt, lang)}
                            {w.phone ? ` · ${w.phone}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isAdmin ? (
                          <select
                            aria-label={t.departmentFilterLabel}
                            disabled={busyId === w.workerId}
                            value={w.roleLabel}
                            onChange={(e) =>
                              void handleReassignWorkerDept(w, e.target.value as WorkerRole)
                            }
                            className="min-h-[38px] px-2.5 rounded-lg border border-[#D0D5DD] bg-white text-xs font-medium text-[#101828]"
                          >
                            {WORK_DEPARTMENTS.map((dept) => (
                              <option key={dept} value={dept}>
                                {t.roles[dept]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium text-[#344054] px-2 py-1 rounded-lg bg-[#F6F7F8]">
                            {t.roles[w.roleLabel]}
                          </span>
                        )}

                        {w.phone && (
                          <a
                            href={`tel:${w.phone}`}
                            className="min-h-[38px] px-3 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{lang === 'am' ? 'ደውል' : 'Call'}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </section>

            {registrations.length > 0 && (
              <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-[#E4E7EC] text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'የቀረቡ የሰራተኛ ምዝገባዎች' : 'Submitted Worker Registrations'}
                </div>
                <div className="divide-y divide-[#F2F4F7]">
                  {registrations.map((reg) => (
                    <div key={reg.registrationId} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-semibold text-[#101828] truncate">
                          {reg.displayName}
                        </div>
                        <div className="text-xs text-[#667085] truncate">
                          {reg.email} · {t.roles[reg.roleLabel]}
                          {reg.zone ? ` · ${reg.zone}` : ''}
                        </div>
                        {reg.adminNote && (
                          <div className="text-xs text-[#475467]">
                            {t.adminNoteLabel}: {reg.adminNote}
                          </div>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          reg.approvalStatus === 'approved'
                            ? 'text-[#0F5132]'
                            : reg.approvalStatus === 'rejected'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {t.approvalStatuses[reg.approvalStatus]}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* 5. Payout Reconciliation & Recording */}
      {section === 'payouts' && (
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
                {workers.map((w) => (
                  <option key={w.workerId} value={w.workerId}>
                    {w.displayName} — {t.roles[w.roleLabel]}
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
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
              className="w-full min-h-[48px] rounded-xl bg-[#1E293B] hover:bg-[#0F172A] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingPay ? t.saving : isAdmin ? t.recordPayment : t.submitForAdminApproval}
            </button>
            {!isAdmin && (
              <p className="text-[11px] text-[#667085] text-center">{t.adminApprovesFinal}</p>
            )}
          </form>

          <div className="lg:col-span-7 space-y-5">
            <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E7EC] text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'የሰራተኞች የክፍያ ሂሳብ ማመሳከሪያ' : 'Worker Payout Reconciliation'}
              </div>
              <div className="divide-y divide-[#F2F4F7]">
                {reconciliationRows.map((row) => (
                  <div key={row.worker.workerId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#101828] truncate">
                        {row.worker.displayName}
                      </div>
                      <div className="text-xs text-[#667085] tabular-nums">
                        {t.roles[row.worker.roleLabel]} ·{' '}
                        {lang === 'am' ? 'የጸደቀ' : 'Approved'}: {formatEtb(row.approvedLogsEtb, lang)} ·{' '}
                        {lang === 'am' ? 'የተከፈለ' : 'Paid'}: {formatEtb(row.paidEtb, lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-[11px] text-[#667085]">{lang === 'am' ? 'ቀሪ ሂሳብ' : 'Balance'}</div>
                        <div className="text-sm font-bold text-[#0F5132] tabular-nums">
                          {formatEtb(row.balanceEtb, lang)}
                        </div>
                      </div>
                      {row.balanceEtb > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayWorkerId(row.worker.workerId);
                            setPayAmount(String(row.balanceEtb));
                          }}
                          className="min-h-[36px] px-3 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] whitespace-nowrap"
                        >
                          {lang === 'am' ? 'ሙላ' : 'Fill'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {payments.some((p) => p.status === 'processing') && (
              <section className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
                <div className="px-5 py-3.5 text-sm font-semibold text-[#101828]">
                  {t.processingPayments}
                </div>
                {payments
                  .filter((p) => p.status === 'processing')
                  .map((p) => (
                    <div key={p.paymentId} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#101828]">{p.workerName}</div>
                        <div className="text-xs text-[#667085] tabular-nums">
                          {p.periodLabel} · {formatEtb(p.amountEtb, lang)}
                        </div>
                      </div>
                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={busyId === p.paymentId}
                          onClick={() => void markPaymentPaid(p.paymentId)}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#0F5132] text-white text-xs font-semibold whitespace-nowrap"
                        >
                          {t.paymentStatuses.paid}
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-[#B45309] whitespace-nowrap">
                          {t.approvalStatuses.pending}
                        </span>
                      )}
                    </div>
                  ))}
              </section>
            )}
          </div>
        </div>
      )}

      {/* 6. Office Directives / Notices */}
      {section === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handlePostNotice(e)}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#1E293B]" />
              <h3 className="text-base font-semibold text-[#101828]">
                {lang === 'am' ? 'የቢሮ መመሪያ ላክ' : 'Post Office Bulletin'}
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {lang === 'am' ? 'ተቀባይ የስራ ዘርፍ' : 'Target Department'}
              </label>
              <select
                value={noticeDept}
                onChange={(e) => setNoticeDept(e.target.value as 'all' | WorkDepartment)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
              >
                <option value="all">{t.allDepartments}</option>
                {WORK_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {t.roles[dept]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {lang === 'am' ? 'ርዕስ' : 'Title'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {lang === 'am' ? 'መልዕክት' : 'Message'}
              </label>
              <textarea
                rows={3}
                required
                maxLength={400}
                value={noticeMsg}
                onChange={(e) => setNoticeMsg(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D5DD] text-sm resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingNotice || !noticeTitle.trim() || !noticeMsg.trim()}
              className="w-full min-h-[48px] rounded-xl bg-[#1E293B] hover:bg-[#0F172A] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {savingNotice
                ? t.saving
                : isAdmin
                  ? lang === 'am'
                    ? 'መመሪያ ልቀቅ'
                    : 'Publish Bulletin'
                  : t.submitForAdminApproval}
            </button>
            {!isAdmin && (
              <p className="text-[11px] text-[#667085] text-center">{t.adminApprovesFinal}</p>
            )}
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
            {notices.length === 0 ? (
              <div className="p-8 text-sm text-[#667085] text-center">
                {lang === 'am' ? 'እስካሁን የቢሮ መመሪያ የለም።' : 'No office bulletins posted yet.'}
              </div>
            ) : (
              notices.map((notice) => (
                <div key={notice.noticeId} className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-[#667085]">
                        <span className="font-semibold text-[#101828]">
                          {notice.department === 'all' ? t.allDepartments : t.roles[notice.department]}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            notice.active ? 'text-[#0F5132] font-medium' : 'text-[#B45309] font-medium'
                          }
                        >
                          {notice.active ? t.publishedNotice : t.draftNotice}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatRelativeTime(notice.createdAt, lang)}</span>
                      </div>
                      <div className="text-sm font-semibold text-[#101828]">{notice.title}</div>
                      <p className="text-xs text-[#475467] leading-relaxed">{notice.message}</p>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === notice.noticeId}
                          onClick={() => void handleToggleNoticeActive(notice)}
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#E4E7EC] text-xs font-medium text-[#344054] whitespace-nowrap"
                        >
                          {notice.active ? t.hideNotice : t.publishNotice}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === notice.noticeId}
                          onClick={() => void handleDeleteNotice(notice.noticeId)}
                          aria-label={t.delete}
                          className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-red-50 text-[#667085] hover:text-[#B91C1C] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
