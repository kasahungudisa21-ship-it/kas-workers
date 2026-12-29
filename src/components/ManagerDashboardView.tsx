import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Megaphone,
  MessageSquarePlus,
  Search,
  Send,
  Trash2,
  Users,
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
  type Timestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Translations } from '../i18n';
import { formatZoneDisplay } from '../lib/addisAbaba';
import {
  clampText,
  formatRelativeTime,
  getInitials,
  isLateCheckIn,
  todayIsoDate,
} from '../lib/format';
import { LocationWorkerDirectory } from './LocationWorkerDirectory';
import { ManagerAttendancePanel } from './ManagerAttendancePanel';
import {
  WORK_DEPARTMENTS,
  type AppLanguage,
  type JobRecord,
  type ManagerNotePriority,
  type ManagerNoteRecord,
  type ManagerNoteStatus,
  type OfficeAttendanceRecord,
  type OfficeNoticeRecord,
  type OfficeStaffRecord,
  type WorkDepartment,
  type WorkLogRecord,
  type WorkerProfile,
  type WorkerRegistrationRecord,
} from '../types';

interface ManagerDashboardViewProps {
  t: Translations;
  lang: AppLanguage;
}

type ManagerSection = 'overview' | 'attendance' | 'staff' | 'areas' | 'directives' | 'notices';

function sortByCreatedDesc<T extends { createdAt: { toMillis?: () => number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const am = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bm = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
}

function getMillis(ts: { toMillis?: () => number } | null | undefined): number {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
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

interface StaffMetrics {
  registrations: WorkerRegistrationRecord[];
  pendingRegistrations: number;
  jobs: JobRecord[];
  pendingJobs: number;
  notices: OfficeNoticeRecord[];
  draftNotices: number;
  openDirectives: number;
  totalActions: number;
  totalPending: number;
  latestMillis: number;
}

export function ManagerDashboardView({ t, lang }: ManagerDashboardViewProps) {
  const { user, worker, isAdmin, canAccessManager, authReady } = useAuth();
  const [section, setSection] = useState<ManagerSection>('overview');
  const [staffSearch, setStaffSearch] = useState('');
  const [expandedStaffId, setExpandedStaffId] = useState<string | null>(null);
  const [noteStatusFilter, setNoteStatusFilter] = useState<'all' | ManagerNoteStatus>('all');
  const [noticeFilter, setNoticeFilter] = useState<'all' | 'draft' | 'published'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [officeStaffList, setOfficeStaffList] = useState<OfficeStaffRecord[]>([]);
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [registrations, setRegistrations] = useState<WorkerRegistrationRecord[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [notices, setNotices] = useState<OfficeNoticeRecord[]>([]);
  const [notes, setNotes] = useState<ManagerNoteRecord[]>([]);
  const [attendance, setAttendance] = useState<OfficeAttendanceRecord[]>([]);

  // Directive composer state
  const [targetStaffId, setTargetStaffId] = useState('all');
  const [noteDept, setNoteDept] = useState<'all' | WorkDepartment>('all');
  const [notePriority, setNotePriority] = useState<ManagerNotePriority>('normal');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [sendingNote, setSendingNote] = useState(false);

  useEffect(() => {
    if (!authReady || !canAccessManager || !user) return;

    const unsubStaff = onSnapshot(
      query(collection(db, 'officeStaff'), limit(100)),
      (snap) => setOfficeStaffList(sortByCreatedDesc(snap.docs.map((d) => d.data() as OfficeStaffRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'officeStaff')
    );
    const unsubWorkers = onSnapshot(
      query(collection(db, 'workers'), limit(150)),
      (snap) => setWorkers(snap.docs.map((d) => d.data() as WorkerProfile)),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workers')
    );
    const unsubRegs = onSnapshot(
      query(collection(db, 'workerRegistrations'), limit(150)),
      (snap) =>
        setRegistrations(sortByCreatedDesc(snap.docs.map((d) => d.data() as WorkerRegistrationRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'workerRegistrations')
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
    const unsubNotices = onSnapshot(
      query(collection(db, 'officeNotices'), limit(100)),
      (snap) => setNotices(sortByCreatedDesc(snap.docs.map((d) => d.data() as OfficeNoticeRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'officeNotices')
    );
    const unsubNotes = onSnapshot(
      query(collection(db, 'managerNotes'), limit(100)),
      (snap) => setNotes(sortByCreatedDesc(snap.docs.map((d) => d.data() as ManagerNoteRecord))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'managerNotes')
    );
    const unsubAttendance = onSnapshot(
      query(collection(db, 'officeAttendance'), limit(300)),
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as OfficeAttendanceRecord)
          .sort((a, b) => b.workDate.localeCompare(a.workDate) || getMillis(b.checkInAt) - getMillis(a.checkInAt));
        setAttendance(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'officeAttendance')
    );

    return () => {
      unsubStaff();
      unsubWorkers();
      unsubRegs();
      unsubJobs();
      unsubLogs();
      unsubNotices();
      unsubNotes();
      unsubAttendance();
    };
  }, [authReady, canAccessManager, user]);

  const metricsByStaff = useMemo(() => {
    const map = new Map<string, StaffMetrics>();
    for (const staff of officeStaffList) {
      const staffRegs = registrations.filter((r) => r.submittedBy === staff.staffId);
      const staffJobs = jobs.filter((j) => j.createdBy === staff.staffId);
      const staffNotices = notices.filter((n) => n.createdBy === staff.staffId);
      const openDirectives = notes.filter(
        (n) => (n.staffId === staff.staffId || n.staffId === 'all') && n.status !== 'resolved'
      ).length;

      const pendingRegistrations = staffRegs.filter((r) => r.approvalStatus === 'pending').length;
      const pendingJobs = staffJobs.filter((j) => j.approvalStatus === 'pending').length;
      const draftNotices = staffNotices.filter((n) => !n.active).length;

      const allTimes = [
        getMillis(staff.createdAt),
        ...staffRegs.map((r) => getMillis(r.createdAt)),
        ...staffJobs.map((j) => getMillis(j.createdAt)),
        ...staffNotices.map((n) => getMillis(n.createdAt)),
      ];

      map.set(staff.staffId, {
        registrations: staffRegs,
        pendingRegistrations,
        jobs: staffJobs,
        pendingJobs,
        notices: staffNotices,
        draftNotices,
        openDirectives,
        totalActions: staffRegs.length + staffJobs.length + staffNotices.length,
        totalPending: pendingRegistrations + pendingJobs + draftNotices,
        latestMillis: allTimes.length ? Math.max(...allTimes) : 0,
      });
    }
    return map;
  }, [officeStaffList, registrations, jobs, notices, notes]);

  const totals = useMemo(() => {
    const pendingRegs = registrations.filter((r) => r.approvalStatus === 'pending').length;
    const pendingJobs = jobs.filter((j) => j.approvalStatus === 'pending').length;
    const pendingLogs = workLogs.filter((l) => l.status === 'pending').length;
    const draftNotices = notices.filter((n) => !n.active).length;
    const openNotes = notes.filter((n) => n.status === 'open').length;
    const ackNotes = notes.filter((n) => n.status === 'acknowledged').length;
    const urgentOpen = notes.filter((n) => n.status !== 'resolved' && n.priority === 'urgent').length;
    const totalOfficeActions = Array.from(metricsByStaff.values()).reduce(
      (sum, m) => sum + m.totalActions,
      0
    );

    const today = todayIsoDate();
    const todayAttendance = attendance.filter((a) => a.workDate === today);
    const checkedInToday = officeStaffList.filter((s) =>
      todayAttendance.some((a) => a.staffId === s.staffId)
    ).length;
    const lateToday = todayAttendance.filter((a) => isLateCheckIn(a.checkInAt)).length;
    const activeNowToday = todayAttendance.filter((a) => a.status === 'checked_in').length;

    return {
      staffCount: officeStaffList.length,
      checkedInToday,
      lateToday,
      activeNowToday,
      onlineWorkers: workers.filter((w) => w.isOnline).length,
      totalWorkers: workers.length,
      pendingRegs,
      pendingJobs,
      pendingLogs,
      draftNotices,
      pendingAdminTotal: pendingRegs + pendingJobs + pendingLogs + draftNotices,
      openNotes,
      ackNotes,
      unresolvedNotes: openNotes + ackNotes,
      urgentOpen,
      totalOfficeActions,
    };
  }, [
    officeStaffList,
    attendance,
    workers,
    registrations,
    jobs,
    workLogs,
    notices,
    notes,
    metricsByStaff,
  ]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return officeStaffList;
    return officeStaffList.filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.staffId.toLowerCase().includes(q)
    );
  }, [officeStaffList, staffSearch]);

  const filteredNotes = useMemo(() => {
    if (noteStatusFilter === 'all') return notes;
    return notes.filter((n) => n.status === noteStatusFilter);
  }, [notes, noteStatusFilter]);

  const filteredNotices = useMemo(() => {
    if (noticeFilter === 'draft') return notices.filter((n) => !n.active);
    if (noticeFilter === 'published') return notices.filter((n) => n.active);
    return notices;
  }, [notices, noticeFilter]);

  function openDirectiveForStaff(staffId: string) {
    setTargetStaffId(staffId);
    setSection('directives');
    setFeedback(null);
  }

  function exportSupervisionCsv() {
    const headers = [
      'Staff Name',
      'Email',
      'UID',
      'Registrations',
      'Pending Registrations',
      'Jobs Dispatched',
      'Pending Jobs',
      'Notices',
      'Draft Notices',
      'Open Directives',
      'Total Actions',
    ];
    const rows = officeStaffList.map((s) => {
      const m = metricsByStaff.get(s.staffId);
      return [
        s.displayName,
        s.email,
        s.staffId,
        m?.registrations.length ?? 0,
        m?.pendingRegistrations ?? 0,
        m?.jobs.length ?? 0,
        m?.pendingJobs ?? 0,
        m?.notices.length ?? 0,
        m?.draftNotices ?? 0,
        m?.openDirectives ?? 0,
        m?.totalActions ?? 0,
      ];
    });
    downloadCsv('kas-workers-office-supervision.csv', headers, rows);
  }

  async function handleSendDirective(e: FormEvent) {
    e.preventDefault();
    if (!user || !noteTitle.trim() || !noteMessage.trim()) return;

    const selectedStaff =
      targetStaffId === 'all'
        ? null
        : officeStaffList.find((s) => s.staffId === targetStaffId) ?? null;

    setSendingNote(true);
    setFeedback(null);
    try {
      const noteRef = doc(collection(db, 'managerNotes'));
      const authorName = clampText(
        worker?.displayName || user.displayName || user.email?.split('@')[0] || 'Manager',
        80
      );
      await setDoc(noteRef, {
        noteId: noteRef.id,
        staffId: selectedStaff ? selectedStaff.staffId : 'all',
        staffName: clampText(
          selectedStaff
            ? selectedStaff.displayName
            : lang === 'am'
              ? 'ሁሉም የቢሮ ሰራተኞች'
              : 'All Office Staff',
          80
        ),
        department: noteDept,
        priority: notePriority,
        title: clampText(noteTitle.trim(), 100),
        message: clampText(noteMessage.trim(), 400),
        authorId: user.uid,
        authorName,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNoteTitle('');
      setNoteMessage('');
      setNotePriority('normal');
      setFeedback(t.directiveSent);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'managerNotes');
    } finally {
      setSendingNote(false);
    }
  }

  async function handleResolveNote(noteId: string) {
    setBusyId(noteId);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'managerNotes', noteId), {
        status: 'resolved',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `managerNotes/${noteId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteNote(noteId: string) {
    setBusyId(noteId);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'managerNotes', noteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `managerNotes/${noteId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveAttendanceManagerNote(attendanceId: string, note: string) {
    setBusyId(attendanceId);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'officeAttendance', attendanceId), {
        managerNote: clampText(note, 200),
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        lang === 'am' ? 'የመገኘት ማስታወሻው ተቀምጧል።' : 'Attendance note saved.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `officeAttendance/${attendanceId}`);
    } finally {
      setBusyId(null);
    }
  }

  const navButtons: { key: ManagerSection; label: string }[] = [
    { key: 'overview', label: lang === 'am' ? 'አጠቃላይ እይታ' : 'Overview' },
    {
      key: 'attendance',
      label: `${lang === 'am' ? 'መገኘት' : 'Attendance'} (${totals.checkedInToday}/${totals.staffCount})`,
    },
    {
      key: 'staff',
      label: `${lang === 'am' ? 'የቢሮ ሰራተኞች' : 'Office Staff'} (${totals.staffCount})`,
    },
    {
      key: 'areas',
      label: lang === 'am' ? 'አካባቢዎች (11)' : 'Areas (11)',
    },
    {
      key: 'directives',
      label: `${t.directivesTitle}${totals.unresolvedNotes > 0 ? ` (${totals.unresolvedNotes})` : ''}`,
    },
    {
      key: 'notices',
      label: `${lang === 'am' ? 'ማስታወቂያዎች' : 'Notices'} (${notices.length})`,
    },
  ];

  const recentFeed = useMemo(() => {
    const items: { id: string; kind: string; title: string; subtitle: string; ts: Timestamp | null; pending: boolean }[] = [];
    for (const r of registrations.slice(0, 5)) {
      items.push({
        id: `reg-${r.registrationId}`,
        kind: lang === 'am' ? 'ምዝገባ' : 'Registration',
        title: r.displayName,
        subtitle: `${r.submittedByName} · ${t.roles[r.roleLabel]}`,
        ts: r.createdAt,
        pending: r.approvalStatus === 'pending',
      });
    }
    for (const j of jobs.slice(0, 5)) {
      items.push({
        id: `job-${j.jobId}`,
        kind: lang === 'am' ? 'ስራ' : 'Job',
        title: j.title,
        subtitle: `${j.workerName} · ${t.categories[j.category]}`,
        ts: j.createdAt,
        pending: j.approvalStatus === 'pending',
      });
    }
    return items.sort((a, b) => getMillis(b.ts) - getMillis(a.ts)).slice(0, 10);
  }, [registrations, jobs, lang, t]);

  return (
    <div className="space-y-5">
      {/* Manager Supervision Hero Header */}
      <section className="bg-[#0F172A] text-white rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75">
              <Eye className="w-3.5 h-3.5" />
              <span>
                {lang === 'am'
                  ? 'የማናጀር የቢሮ ሰራተኞች መቆጣጠሪያ'
                  : 'Manager — Office Staff Supervision'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {lang === 'am'
                ? 'የቢሮ ሰራተኞች አፈጻጸም እና መመሪያ ማዕከል'
                : 'Office Staff Oversight & Directives'}
            </h2>
            <p className="text-xs text-white/75 max-w-2xl leading-relaxed">
              {lang === 'am'
                ? 'የቢሮ ሰራተኞችን ስራ በቀጥታ ይከታተሉ፣ መመሪያ ይላኩ እና Admin የሚጠብቁ ጉዳዮችን ይቆጣጠሩ። የመጨረሻ ማጽደቂያ በAdmin ብቻ ይሰጣል።'
                : 'Monitor every Office Staff submission live, send directives, and track items awaiting Admin approval. Final approvals remain Admin-only.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 text-left md:text-right shrink-0">
            <div>
              <div className="text-[11px] text-white/70">
                {lang === 'am' ? 'ዛሬ የገቡ' : 'Present Today'}
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">
                {totals.checkedInToday}/{totals.staffCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/70">
                {lang === 'am' ? 'Admin ይጠብቃል' : 'Awaiting Admin'}
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">
                {totals.pendingAdminTotal}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/70">
                {lang === 'am' ? 'ክፍት መመሪያ' : 'Open Notes'}
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">
                {totals.unresolvedNotes}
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
                  ? 'bg-white text-[#0F172A]'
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
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'ፈቃድ ያላቸው የቢሮ ሰራተኞች' : 'Authorized Office Staff'}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#101828] tabular-nums">
                {totals.staffCount}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'ጠቅላላ የቢሮ ተግባራት' : 'Total Office Actions'}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">
                {totals.totalOfficeActions}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'Admin ማጽደቅ የሚጠብቁ' : 'Pending Admin Approval'}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#B45309] tabular-nums">
                {totals.pendingAdminTotal}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
              <div className="text-xs text-[#667085]">
                {lang === 'am' ? 'ያልተፈጸሙ መመሪያዎች' : 'Open Directives'}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#101828] tabular-nums">
                {totals.unresolvedNotes}
                {totals.urgentOpen > 0 && (
                  <span className="ml-2 text-xs font-semibold text-[#B91C1C]">
                    ({totals.urgentOpen} {t.priorityUrgent})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Pending Queue Breakdown (Read-only Monitor) */}
            <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'Admin ማጽደቅ የሚጠብቁ ዝርዝሮች' : 'Queue Awaiting Admin'}
                </h3>
                <button
                  type="button"
                  onClick={exportSupervisionCsv}
                  className="min-h-[34px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
              <dl className="divide-y divide-[#F2F4F7] text-sm">
                <div className="px-5 py-3 flex items-center justify-between">
                  <dt className="text-[#475467]">
                    {lang === 'am' ? 'የሰራተኛ ምዝገባዎች' : 'Worker Registrations'}
                  </dt>
                  <dd className="font-bold text-[#101828] tabular-nums">{totals.pendingRegs}</dd>
                </div>
                <div className="px-5 py-3 flex items-center justify-between">
                  <dt className="text-[#475467]">
                    {lang === 'am' ? 'የተመደቡ ስራዎች' : 'Job Dispatches'}
                  </dt>
                  <dd className="font-bold text-[#101828] tabular-nums">{totals.pendingJobs}</dd>
                </div>
                <div className="px-5 py-3 flex items-center justify-between">
                  <dt className="text-[#475467]">
                    {lang === 'am' ? 'የስራ ምዝገባዎች' : 'Work Logs'}
                  </dt>
                  <dd className="font-bold text-[#101828] tabular-nums">{totals.pendingLogs}</dd>
                </div>
                <div className="px-5 py-3 flex items-center justify-between">
                  <dt className="text-[#475467]">
                    {lang === 'am' ? 'ረቂቅ ማስታወቂያዎች' : 'Draft Notices'}
                  </dt>
                  <dd className="font-bold text-[#101828] tabular-nums">{totals.draftNotices}</dd>
                </div>
                <div className="px-5 py-3 flex items-center justify-between bg-[#ECFDF3]/60">
                  <dt className="text-xs font-medium text-[#067647]">
                    {lang === 'am' ? 'ዛሬ የገቡ የቢሮ ሰራተኞች' : 'Office Staff Checked In'}
                  </dt>
                  <dd className="text-xs font-bold text-[#0F5132] tabular-nums">
                    {totals.checkedInToday}/{totals.staffCount}
                    {totals.lateToday > 0 && (
                      <span className="ml-1.5 text-[#B45309]">
                        ({totals.lateToday} {lang === 'am' ? 'ዘግይቷል' : 'late'})
                      </span>
                    )}
                  </dd>
                </div>
                <div className="px-5 py-3 flex items-center justify-between bg-[#F8FAFC]">
                  <dt className="text-xs text-[#667085]">
                    {lang === 'am' ? 'Online ሰራተኞች' : 'Online Field Workers'}
                  </dt>
                  <dd className="text-xs font-bold text-[#0F5132] tabular-nums">
                    {totals.onlineWorkers}/{totals.totalWorkers}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Recent Office Activity Stream */}
            <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#101828]">
                  {lang === 'am' ? 'የቅርብ ጊዜ የቢሮ እንቅስቃሴዎች' : 'Recent Office Submissions'}
                </h3>
                <button
                  type="button"
                  onClick={() => setSection('directives')}
                  className="min-h-[34px] px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>{t.sendDirective}</span>
                </button>
              </div>
              {recentFeed.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#667085]">
                  {lang === 'am' ? 'እስካሁን ምንም እንቅስቃሴ የለም።' : 'No recent office submissions.'}
                </div>
              ) : (
                <div className="divide-y divide-[#F2F4F7]">
                  {recentFeed.map((item) => (
                    <div
                      key={item.id}
                      className="px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#667085]">
                          <span className="font-semibold text-[#344054]">{item.kind}</span>
                          {item.pending && (
                            <span className="text-[#B45309] font-semibold">
                              {' '}
                              · {lang === 'am' ? 'Admin ይጠብቃል' : 'Pending Admin'}
                            </span>
                          )}
                          <span> · {formatRelativeTime(item.ts, lang)}</span>
                        </div>
                        <div className="text-sm font-medium text-[#101828] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#667085] truncate">{item.subtitle}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Section: Daily Attendance Roll Call */}
      {section === 'attendance' && (
        <ManagerAttendancePanel
          lang={lang}
          officeStaffList={officeStaffList}
          attendance={attendance}
          workers={workers}
          busyId={busyId}
          onSaveManagerNote={handleSaveAttendanceManagerNote}
          onSendDirectiveToStaff={(staffId, defaultTitle) => {
            setTargetStaffId(staffId);
            setNoteDept('all');
            setNoteTitle(defaultTitle);
            setSection('directives');
            setFeedback(null);
          }}
          onOpenAreas={() => setSection('areas')}
        />
      )}

      {/* Section: Office Staff Supervision & Performance Scorecards */}
      {section === 'staff' && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0F172A]" />
              <h3 className="text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'የቢሮ ሰራተኞች የአፈጻጸም መቆጣጠሪያ' : 'Office Staff Scorecards'}
              </h3>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder={lang === 'am' ? 'ስም፣ ኢሜይል ወይም UID...' : 'Search name, email or UID...'}
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] text-xs"
                />
              </div>
              <button
                type="button"
                onClick={exportSupervisionCsv}
                className="min-h-[40px] px-3 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {filteredStaff.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#667085]">{t.noDirectOfficeStaff}</div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {filteredStaff.map((staff) => {
                const m = metricsByStaff.get(staff.staffId);
                const isExpanded = expandedStaffId === staff.staffId;
                return (
                  <div key={staff.staffId} className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#0F172A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                          {getInitials(staff.displayName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#101828] truncate">
                              {staff.displayName}
                            </span>
                            {m && m.totalPending > 0 && (
                              <span className="text-[11px] font-semibold text-[#B45309] tabular-nums">
                                · {m.totalPending} {lang === 'am' ? 'በመጠበቅ ላይ' : 'pending'}
                              </span>
                            )}
                            {m && m.openDirectives > 0 && (
                              <span className="text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                                · {m.openDirectives} {lang === 'am' ? 'ክፍት መመሪያ' : 'open notes'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#667085] truncate">
                            {staff.email || '-'} · {formatRelativeTime(staff.createdAt, lang)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openDirectiveForStaff(staff.staffId)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{t.sendDirective}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedStaffId(isExpanded ? null : staff.staffId)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                          <span>
                            {lang === 'am'
                              ? `ዝርዝር (${m?.totalActions ?? 0})`
                              : `Details (${m?.totalActions ?? 0})`}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'ምዝገባዎች' : 'Registrations'}
                        </div>
                        <div className="text-sm font-bold text-[#101828] tabular-nums">
                          {m?.registrations.length ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'የተላኩ ስራዎች' : 'Jobs Dispatched'}
                        </div>
                        <div className="text-sm font-bold text-[#101828] tabular-nums">
                          {m?.jobs.length ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'ማስታወቂያዎች' : 'Notices'}
                        </div>
                        <div className="text-sm font-bold text-[#101828] tabular-nums">
                          {m?.notices.length ?? 0}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-3 text-xs">
                        {!m || m.totalActions === 0 ? (
                          <p className="text-[#667085]">
                            {lang === 'am'
                              ? 'ይህ የቢሮ ሰራተኛ እስካሁን ምንም እንቅስቃሴ አላደረገም።'
                              : 'No submissions recorded by this Office Staff member yet.'}
                          </p>
                        ) : (
                          <>
                            {m.registrations.slice(0, 5).map((r) => (
                              <div
                                key={r.registrationId}
                                className="bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <span className="font-medium text-[#101828] truncate">
                                  {lang === 'am' ? 'ምዝገባ' : 'Reg'}: {r.displayName} ({t.roles[r.roleLabel]})
                                </span>
                                <span className="text-[#667085] shrink-0">
                                  {t.approvalStatuses[r.approvalStatus]}
                                </span>
                              </div>
                            ))}
                            {m.jobs.slice(0, 5).map((j) => (
                              <div
                                key={j.jobId}
                                className="bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <span className="font-medium text-[#101828] truncate">
                                  {lang === 'am' ? 'ስራ' : 'Job'}: {j.title} · {j.workerName}
                                </span>
                                <span className="text-[#667085] shrink-0">
                                  {t.jobStatuses[j.status]}
                                </span>
                              </div>
                            ))}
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
      )}

      {/* Section: Addis Ababa Sub-cities, Neighborhoods & Nearby Workers (Oversight) */}
      {section === 'areas' && (
        <LocationWorkerDirectory
          t={t}
          lang={lang}
          workers={workers}
          accentClass="bg-[#0F172A] hover:bg-[#1E293B]"
          actionLabel={lang === 'am' ? 'መመሪያ ላክ' : 'Directive'}
          locationButtonLabel={lang === 'am' ? 'በቦታው መመሪያ' : 'Area note'}
          onSelectWorker={(chosen, canonicalLocation) => {
            const dept = WORK_DEPARTMENTS.includes(chosen.roleLabel as WorkDepartment)
              ? (chosen.roleLabel as WorkDepartment)
              : 'all';
            const areaLabel = canonicalLocation
              ? formatZoneDisplay(canonicalLocation, lang)
              : '';
            setTargetStaffId('all');
            setNoteDept(dept);
            setNoteTitle(
              lang === 'am'
                ? `ክትትል፦ ${chosen.displayName}${areaLabel ? ` (${areaLabel})` : ''}`
                : `Follow-up: ${chosen.displayName}${areaLabel ? ` (${areaLabel})` : ''}`
            );
            setSection('directives');
            setFeedback(null);
          }}
          onSelectLocationOnly={(canonicalLocation) => {
            const areaLabel = formatZoneDisplay(canonicalLocation, lang);
            setTargetStaffId('all');
            setNoteDept('all');
            setNoteTitle(
              lang === 'am' ? `የአካባቢ ክትትል፦ ${areaLabel}` : `Area follow-up: ${areaLabel}`
            );
            setSection('directives');
            setFeedback(null);
          }}
        />
      )}

      {/* Section: Manager Directives (managerNotes) */}
      {section === 'directives' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleSendDirective(e)}
            className="bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#0F172A]" />
              <h3 className="text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'ለቢሮ ሰራተኞች መመሪያ ላክ' : 'Send Directive to Office Staff'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {lang === 'am' ? 'ተቀባይ' : 'Recipient'}
                </label>
                <select
                  value={targetStaffId}
                  onChange={(e) => setTargetStaffId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  <option value="all">
                    {lang === 'am' ? 'ሁሉም የቢሮ ሰራተኞች' : 'All Office Staff'}
                  </option>
                  {officeStaffList.map((s) => (
                    <option key={s.staffId} value={s.staffId}>
                      {s.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {t.departmentFilterLabel}
                </label>
                <select
                  value={noteDept}
                  onChange={(e) => setNoteDept(e.target.value as 'all' | WorkDepartment)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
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
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  {lang === 'am' ? 'ቅድሚያ' : 'Priority'}
                </label>
                <select
                  value={notePriority}
                  onChange={(e) => setNotePriority(e.target.value as ManagerNotePriority)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm"
                >
                  <option value="normal">{t.priorityNormal}</option>
                  <option value="urgent">{t.priorityUrgent}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {lang === 'am' ? 'ርዕስ' : 'Title'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder={
                  lang === 'am'
                    ? 'ምሳሌ፡ የዛሬ ምዝገባዎችን እስከ 10 ሰዓት አጠናቅቁ'
                    : 'e.g. Complete today’s pending registrations by 4 PM'
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                {lang === 'am' ? 'መልዕክት' : 'Instruction Details'}
              </label>
              <textarea
                required
                maxLength={400}
                rows={3}
                value={noteMessage}
                onChange={(e) => setNoteMessage(e.target.value)}
                placeholder={
                  lang === 'am'
                    ? 'ለቢሮ ሰራተኞች የሚተላለፈውን ግልጽ መመሪያ ይጻፉ...'
                    : 'Write clear instructions or follow-up feedback...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sendingNote || !noteTitle.trim() || !noteMessage.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>{sendingNote ? t.saving : t.sendDirective}</span>
              </button>
            </div>
          </form>

          <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#101828]">{t.directivesTitle}</h3>
              <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg overflow-x-auto">
                {(['all', 'open', 'acknowledged', 'resolved'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setNoteStatusFilter(status)}
                    className={`min-h-[32px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      noteStatusFilter === status
                        ? 'bg-white text-[#101828] shadow-sm'
                        : 'text-[#475467] hover:text-[#101828]'
                    }`}
                  >
                    {status === 'all' ? t.all : t.directiveStatuses[status]}
                  </button>
                ))}
              </div>
            </div>

            {filteredNotes.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#667085]">
                {lang === 'am' ? 'ምንም መመሪያ አልተላከም።' : 'No directives found.'}
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7]">
                {filteredNotes.map((note) => {
                  const canDelete = isAdmin || note.authorId === user?.uid;
                  return (
                    <div
                      key={note.noteId}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
                          {note.priority === 'urgent' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {t.priorityUrgent} ·
                            </span>
                          )}
                          <span
                            className={`font-semibold ${
                              note.status === 'resolved'
                                ? 'text-[#0F5132]'
                                : note.status === 'acknowledged'
                                  ? 'text-[#1D4ED8]'
                                  : 'text-[#B45309]'
                            }`}
                          >
                            {t.directiveStatuses[note.status]}
                          </span>
                          <span>·</span>
                          <span className="font-medium text-[#344054]">{note.staffName}</span>
                          <span>·</span>
                          <span>
                            {note.department === 'all'
                              ? t.allDepartments
                              : t.roles[note.department]}
                          </span>
                          <span>·</span>
                          <span>{formatRelativeTime(note.createdAt, lang)}</span>
                        </div>
                        <div className="text-sm font-semibold text-[#101828]">{note.title}</div>
                        <p className="text-xs text-[#475467] leading-relaxed">{note.message}</p>
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'የላከው' : 'From'}: {note.authorName}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {note.status !== 'resolved' && (
                          <button
                            type="button"
                            disabled={busyId === note.noteId}
                            onClick={() => void handleResolveNote(note.noteId)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#0F5132] hover:bg-[#0B3E26] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.markResolved}</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            disabled={busyId === note.noteId}
                            onClick={() => void handleDeleteNote(note.noteId)}
                            aria-label={t.delete}
                            className="min-h-[36px] min-w-[36px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#B91C1C] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Section: Read-only Office Notices Monitor */}
      {section === 'notices' && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0F172A]" />
              <h3 className="text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'የቢሮ ማስታወቂያዎች (ለማየት ብቻ)' : 'Office Notices (Read-only)'}
              </h3>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
              {(['all', 'draft', 'published'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNoticeFilter(key)}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-medium whitespace-nowrap ${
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
            <div className="p-8 text-center text-xs text-[#667085]">
              {lang === 'am' ? 'ምንም ማስታወቂያ የለም።' : 'No office notices found.'}
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {filteredNotices.map((notice) => (
                <div key={notice.noticeId} className="p-4 sm:px-5 space-y-1">
                  <div className="text-xs text-[#667085]">
                    <span
                      className={`font-semibold ${
                        notice.active ? 'text-[#0F5132]' : 'text-[#B45309]'
                      }`}
                    >
                      {notice.active ? t.publishedNotice : t.draftNotice}
                    </span>
                    <span> · </span>
                    <span>
                      {notice.department === 'all'
                        ? t.allDepartments
                        : t.roles[notice.department]}
                    </span>
                    <span> · {notice.authorName}</span>
                    <span> · {formatRelativeTime(notice.createdAt, lang)}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#101828]">{notice.title}</div>
                  <p className="text-xs text-[#475467] leading-relaxed">{notice.message}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
