import { useState } from 'react';
import { Check, ClipboardPlus, MapPin, Play } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Translations } from '../i18n';
import { DEPARTMENT_CONFIGS, resolveDepartment } from '../lib/departments';
import { clampText, formatDateOnly, formatEtb } from '../lib/format';
import {
  FIELD_LIMITS,
  WORK_DEPARTMENTS,
  type AppLanguage,
  type JobRecord,
  type JobStatus,
  type WorkDepartment,
  type WorkLogPrefill,
} from '../types';

interface JobsViewProps {
  t: Translations;
  lang: AppLanguage;
  jobs: JobRecord[];
  loading: boolean;
  onLogJob: (prefill: WorkLogPrefill) => void;
}

type FilterKey = 'all' | JobStatus;
type DeptFilterKey = 'all' | WorkDepartment;

export function JobsView({ t, lang, jobs, loading, onLogJob }: JobsViewProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [deptFilter, setDeptFilter] = useState<DeptFilterKey>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const filtered = jobs.filter((job) => {
    const matchesStatus = filter === 'all' || job.status === filter;
    const matchesDept = deptFilter === 'all' || job.category === deptFilter;
    return matchesStatus && matchesDept;
  });

  async function updateJobStatus(job: JobRecord, nextStatus: 'in_progress' | 'completed') {
    setBusyJobId(job.jobId);
    const note = clampText(
      noteDrafts[job.jobId] ?? job.workerNote ?? '',
      FIELD_LIMITS.workerNote
    );
    try {
      const ref = doc(db, 'jobs', job.jobId);
      if (nextStatus === 'completed') {
        await updateDoc(ref, {
          status: 'completed',
          workerNote: note,
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          status: 'in_progress',
          workerNote: note,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${job.jobId}`);
    } finally {
      setBusyJobId(null);
    }
  }

  async function saveWorkerNote(job: JobRecord) {
    setBusyJobId(job.jobId);
    const note = clampText(
      noteDrafts[job.jobId] ?? job.workerNote ?? '',
      FIELD_LIMITS.workerNote
    );
    try {
      await updateDoc(doc(db, 'jobs', job.jobId), {
        workerNote: note,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${job.jobId}`);
    } finally {
      setBusyJobId(null);
    }
  }

  const filterOptions: { key: FilterKey; label: string }[] = [
    { key: 'all', label: t.all },
    { key: 'assigned', label: t.jobStatuses.assigned },
    { key: 'in_progress', label: t.jobStatuses.in_progress },
    { key: 'completed', label: t.jobStatuses.completed },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#101828]">{t.tabs.jobs}</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <select
            aria-label={t.departmentFilterLabel}
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as DeptFilterKey)}
            className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium text-[#101828]"
          >
            <option value="all">{t.allDepartments}</option>
            {WORK_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {t.categories[dept]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#EAECF0] rounded-xl overflow-x-auto">
            {filterOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === opt.key
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 bg-white border border-[#E4E7EC] rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-8 text-center space-y-1.5">
          <h3 className="text-base font-semibold text-[#101828]">{t.noJobsTitle}</h3>
          <p className="text-sm text-[#667085]">{t.noJobsDesc}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((job) => {
            const dept = resolveDepartment(job.category);
            const config = DEPARTMENT_CONFIGS[dept];
            const DeptIcon = config.icon;
            const isTerminal = job.status === 'completed' || job.status === 'cancelled';
            const draft = noteDrafts[job.jobId] ?? job.workerNote ?? '';
            const busy = busyJobId === job.jobId;
            const statusColor =
              job.status === 'completed'
                ? 'text-[#0F5132]'
                : job.status === 'cancelled'
                  ? 'text-[#B91C1C]'
                  : job.status === 'in_progress'
                    ? 'text-[#B45309]'
                    : 'text-[#101828]';

            return (
              <article
                key={job.jobId}
                className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className={`px-5 py-3 flex items-center justify-between gap-2 border-b ${config.softBgClass} ${config.borderAccentClass}`}>
                  <div className={`inline-flex items-center gap-2 text-xs font-semibold ${config.textAccentClass}`}>
                    <DeptIcon className="w-4 h-4 shrink-0" />
                    <span>{t.categories[job.category]}</span>
                  </div>
                  <span className={`text-xs font-semibold ${statusColor}`}>
                    {t.jobStatuses[job.status]}
                  </span>
                </div>

                <div className="p-5 flex flex-col gap-4 flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-semibold text-[#101828] leading-snug">
                        {job.title}
                      </h3>
                      {job.dueDate && (
                        <div className="text-xs text-[#667085] tabular-nums">
                          {t.dueLabel}: {formatDateOnly(job.dueDate)}
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs text-[#667085]">{t.agreedPay}</div>
                      <div
                        className="text-base font-bold tabular-nums"
                        style={{ color: config.accentHex }}
                      >
                        {formatEtb(job.payoutEtb, lang)}
                      </div>
                    </div>
                  </div>

                  {job.description && (
                    <p className="text-sm text-[#475467] leading-relaxed">{job.description}</p>
                  )}

                  {job.location && (
                    <div className="text-xs text-[#475467] inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#667085] shrink-0" />
                      <span>{job.location}</span>
                    </div>
                  )}

                  {!isTerminal ? (
                    <div className="space-y-3 pt-3 border-t border-[#F2F4F7] mt-auto">
                      <div>
                        <label className="block text-xs text-[#667085] mb-1">
                          {t.workerNoteLabel}
                        </label>
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.workerNote}
                          value={draft}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [job.jobId]: e.target.value,
                            }))
                          }
                          placeholder={t.workerNotePlaceholder}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm text-[#101828]"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {job.status === 'assigned' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void updateJobStatus(job, 'in_progress')}
                            className="min-h-[42px] px-4 rounded-xl disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                            style={{ backgroundColor: config.accentHex }}
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{t.startJob}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void updateJobStatus(job, 'completed')}
                          className="min-h-[42px] px-4 rounded-xl bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t.completeJob}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onLogJob({
                              jobId: job.jobId,
                              title: job.title,
                              category: job.category,
                              location: job.location,
                              requestedAmountEtb: job.payoutEtb,
                            })
                          }
                          className="min-h-[42px] px-3.5 rounded-xl border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <ClipboardPlus className="w-3.5 h-3.5" />
                          <span>{lang === 'am' ? 'መዝግብ' : 'Log work'}</span>
                        </button>

                        {draft !== job.workerNote && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void saveWorkerNote(job)}
                            className="min-h-[42px] px-3.5 rounded-xl border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] whitespace-nowrap"
                          >
                            {t.saveNote}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-[#F2F4F7] mt-auto flex flex-wrap items-center justify-between gap-2">
                      {job.workerNote ? (
                        <div className="text-xs text-[#475467]">
                          <span className="font-medium text-[#344054]">{t.workerNoteLabel}: </span>
                          {job.workerNote}
                        </div>
                      ) : (
                        <span />
                      )}
                      {job.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() =>
                            onLogJob({
                              jobId: job.jobId,
                              title: job.title,
                              category: job.category,
                              location: job.location,
                              requestedAmountEtb: job.payoutEtb,
                            })
                          }
                          className="text-xs font-semibold hover:underline whitespace-nowrap"
                          style={{ color: config.accentHex }}
                        >
                          {lang === 'am' ? config.logActionAm : config.logActionEn}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
