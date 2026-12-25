import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckSquare,
  Megaphone,
  Power,
  Square,
  UserCog,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Translations } from '../i18n';
import {
  computeDepartmentKpis,
  DEPARTMENT_CONFIGS,
  formatDetailEntries,
  resolveDepartment,
} from '../lib/departments';
import {
  formatDateOnly,
  formatEtb,
  formatRelativeTime,
  todayIsoDate,
} from '../lib/format';
import type {
  ActiveTab,
  AppLanguage,
  JobRecord,
  OfficeNoticeRecord,
  PaymentRecord,
  WorkLogPrefill,
  WorkLogRecord,
} from '../types';

interface StatusViewProps {
  t: Translations;
  lang: AppLanguage;
  jobs: JobRecord[];
  workLogs: WorkLogRecord[];
  payments: PaymentRecord[];
  notices?: OfficeNoticeRecord[];
  onNavigate: (tab: ActiveTab) => void;
  onStartLog: (prefill?: WorkLogPrefill) => void;
  onOpenProfile: () => void;
}

export function StatusView({
  t,
  lang,
  jobs,
  workLogs,
  payments,
  notices = [],
  onNavigate,
  onStartLog,
  onOpenProfile,
}: StatusViewProps) {
  const { worker, toggleOnlineStatus } = useAuth();
  const [toggling, setToggling] = useState(false);

  const dept = resolveDepartment(worker?.roleLabel);
  const config = DEPARTMENT_CONFIGS[dept];
  const DeptIcon = config.icon;

  const isOnline = Boolean(worker?.isOnline);

  const kpis = useMemo(
    () => computeDepartmentKpis(dept, jobs, workLogs, payments, lang),
    [dept, jobs, workLogs, payments, lang]
  );

  // Per-worker, per-department daily shift checklist stored in localStorage
  const checklistStorageKey = `kas_chk_${worker?.workerId || 'anon'}_${dept}_${todayIsoDate()}`;
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(checklistStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCheckedSteps(parsed.filter((n) => typeof n === 'number'));
        return;
      }
    } catch {
      // ignore storage errors
    }
    setCheckedSteps([]);
  }, [checklistStorageKey]);

  function toggleStep(idx: number) {
    setCheckedSteps((prev) => {
      const next = prev.includes(idx) ? prev.filter((n) => n !== idx) : [...prev, idx];
      try {
        window.localStorage.setItem(checklistStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const checklistItems = lang === 'am' ? config.checklistItemsAm : config.checklistItemsEn;
  const recentDeptJobs = jobs
    .filter((j) => resolveDepartment(j.category) === dept)
    .slice(0, 4);
  const recentJobs = recentDeptJobs.length > 0 ? recentDeptJobs : jobs.slice(0, 4);

  const recentDeptLogs = workLogs
    .filter((l) => resolveDepartment(l.category) === dept)
    .slice(0, 4);
  const recentLogs = recentDeptLogs.length > 0 ? recentDeptLogs : workLogs.slice(0, 4);

  async function handleToggle() {
    if (!worker || toggling) return;
    setToggling(true);
    try {
      await toggleOnlineStatus(!isOnline);
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Department-Tailored Hero & Availability Panel */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div
          className="px-5 py-4 sm:px-6 sm:py-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{ backgroundColor: config.accentHex }}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <DeptIcon className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-medium text-white/80">
                {t.roles[dept]}
                {worker?.zone ? ` · ${worker.zone}` : ''}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight">
                {lang === 'am' ? config.heroTitleAm : config.heroTitleEn}
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl">
                {lang === 'am' ? config.heroSubtitleAm : config.heroSubtitleEn}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenProfile}
            className="self-start sm:self-center min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <UserCog className="w-4 h-4" />
            <span>{t.viewProfile}</span>
          </button>
        </div>

        <div className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-3 h-3 rounded-full shrink-0 ${
                  isOnline ? 'bg-[#12B76A]' : 'bg-[#98A2B3]'
                }`}
                aria-hidden="true"
              />
              <span className="text-lg font-bold text-[#101828]">
                {isOnline ? t.online : t.offline}
              </span>
              <span className="text-xs text-[#667085] tabular-nums">
                · {formatRelativeTime(worker?.lastStatusChangeAt, lang)}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#475467]">
              {isOnline ? t.onlineDesc : t.offlineDesc}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleToggle()}
            disabled={toggling || !worker}
            className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: isOnline ? '#101828' : config.accentHex,
            }}
          >
            <Power className="w-4 h-4 shrink-0" />
            <span>
              {toggling
                ? t.updatingStatus
                : isOnline
                  ? t.switchToOffline
                  : t.switchToOnline}
            </span>
          </button>
        </div>
      </section>

      {/* Active Office Bulletins for this worker/department */}
      {notices.filter((n) => n.active).length > 0 && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
          {notices
            .filter((n) => n.active)
            .slice(0, 3)
            .map((notice) => (
              <div key={notice.noticeId} className="p-4 sm:px-5 flex items-start gap-3">
                <Megaphone
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: config.accentHex }}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs text-[#667085]">
                    {lang === 'am' ? 'የቢሮ መመሪያ' : 'Office Notice'} · {notice.authorName} ·{' '}
                    {formatRelativeTime(notice.createdAt, lang)}
                  </div>
                  <div className="text-sm font-semibold text-[#101828]">{notice.title}</div>
                  <p className="text-xs text-[#475467] leading-relaxed">{notice.message}</p>
                </div>
              </div>
            ))}
        </section>
      )}

      {/* Department-Specific KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#E4E7EC] rounded-2xl p-4 sm:p-5"
          >
            <div className="text-xs text-[#667085]">{kpi.label}</div>
            <div
              className="mt-2 text-xl sm:text-2xl font-bold tabular-nums truncate"
              style={{ color: kpi.accent ? config.accentHex : '#101828' }}
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* Department Quick-Log Templates + Daily Routine Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#101828]">
              {lang === 'am' ? config.logActionAm : config.logActionEn}
            </h3>
            <button
              type="button"
              onClick={() => onStartLog({ category: dept })}
              className="text-xs font-semibold hover:underline whitespace-nowrap"
              style={{ color: config.accentHex }}
            >
              {t.logNewWork}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {config.templates.map((tpl) => {
              const title = lang === 'am' ? tpl.titleAm : tpl.titleEn;
              const notes = lang === 'am' ? tpl.defaultNotesAm : tpl.defaultNotesEn;
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() =>
                    onStartLog({
                      category: dept,
                      title,
                      notes,
                    })
                  }
                  className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${config.softBgClass} ${config.borderAccentClass} hover:opacity-90`}
                >
                  <div className={`text-sm font-semibold leading-snug ${config.textAccentClass}`}>
                    {title}
                  </div>
                  <div className="text-xs text-[#475467] inline-flex items-center gap-1">
                    <span>{lang === 'am' ? 'መዝግብ' : 'Open form'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="min-h-[44px] px-4 rounded-xl border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Briefcase className="w-4 h-4 shrink-0" style={{ color: config.accentHex }} />
              <span>{t.viewAssignedJobs}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="min-h-[44px] px-4 rounded-xl border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Wallet className="w-4 h-4 shrink-0" style={{ color: config.accentHex }} />
              <span>{t.viewPayments}</span>
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#101828]">
              {lang === 'am' ? config.checklistTitleAm : config.checklistTitleEn}
            </h3>
            <span className="text-xs text-[#667085] tabular-nums">
              {checkedSteps.length}/{checklistItems.length}
            </span>
          </div>

          <div className="divide-y divide-[#F2F4F7]">
            {checklistItems.map((item, idx) => {
              const done = checkedSteps.includes(idx);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleStep(idx)}
                  className="w-full py-3 text-left flex items-start gap-3 min-h-[48px]"
                >
                  {done ? (
                    <CheckSquare
                      className="w-5 h-5 shrink-0 mt-0.5"
                      style={{ color: config.accentHex }}
                    />
                  ) : (
                    <Square className="w-5 h-5 shrink-0 mt-0.5 text-[#98A2B3]" />
                  )}
                  <span
                    className={`text-sm leading-snug ${
                      done ? 'line-through text-[#98A2B3]' : 'text-[#344054]'
                    }`}
                  >
                    {item}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Department Jobs & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#101828]">{t.recentJobs}</h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-medium hover:underline whitespace-nowrap"
              style={{ color: config.accentHex }}
            >
              {t.all}
            </button>
          </div>
          {recentJobs.length === 0 ? (
            <div className="p-6 text-sm text-[#667085]">{t.noJobsDesc}</div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {recentJobs.map((job) => (
                <div key={job.jobId} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#101828] truncate">{job.title}</div>
                    <div className="text-xs text-[#667085] mt-0.5 truncate">
                      {t.jobStatuses[job.status]}
                      <span aria-hidden="true"> · </span>
                      {t.categories[job.category]}
                      {job.dueDate ? ` · ${formatDateOnly(job.dueDate)}` : ''}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-[#101828] tabular-nums shrink-0">
                    {formatEtb(job.payoutEtb, lang)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#101828]">{t.recentLogs}</h3>
            <button
              type="button"
              onClick={() => onNavigate('log')}
              className="text-xs font-medium hover:underline whitespace-nowrap"
              style={{ color: config.accentHex }}
            >
              {t.all}
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <div className="p-6 text-sm text-[#667085]">{t.noLogsDesc}</div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {recentLogs.map((log) => {
                const detailLine = formatDetailEntries(log.category, log.details, lang);
                return (
                  <div key={log.logId} className="px-5 py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#101828] truncate">{log.title}</div>
                      <div className="text-xs text-[#667085] mt-0.5 truncate">
                        <span
                          className={
                            log.status === 'approved'
                              ? 'text-[#0F5132] font-medium'
                              : log.status === 'rejected'
                                ? 'text-[#B91C1C] font-medium'
                                : 'text-[#B45309] font-medium'
                          }
                        >
                          {t.logStatuses[log.status]}
                        </span>
                        <span aria-hidden="true"> · </span>
                        {formatDateOnly(log.workDate)}
                      </div>
                      {detailLine.length > 0 && (
                        <div className="text-xs text-[#475467] mt-1 truncate">
                          {detailLine.slice(0, 2).join(' · ')}
                        </div>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-[#101828] tabular-nums shrink-0">
                      {formatEtb(log.requestedAmountEtb, lang)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
