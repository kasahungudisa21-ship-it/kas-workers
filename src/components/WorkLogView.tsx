import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Translations } from '../i18n';
import {
  DEPARTMENT_CONFIGS,
  formatDetailEntries,
  resolveDepartment,
  sanitizeWorkLogDetails,
} from '../lib/departments';
import {
  clampNumber,
  clampText,
  ensureIsoDate,
  formatDateOnly,
  formatEtb,
  sanitizeWorkerName,
  todayIsoDate,
} from '../lib/format';
import {
  FIELD_LIMITS,
  JOB_CATEGORIES,
  WORK_DEPARTMENTS,
  type AppLanguage,
  type JobCategory,
  type JobRecord,
  type WorkDepartment,
  type WorkLogPrefill,
  type WorkLogRecord,
} from '../types';

interface WorkLogViewProps {
  t: Translations;
  lang: AppLanguage;
  jobs: JobRecord[];
  workLogs: WorkLogRecord[];
  loading: boolean;
  prefill?: WorkLogPrefill | null;
  onConsumePrefill?: () => void;
}

export function WorkLogView({
  t,
  lang,
  jobs,
  workLogs,
  loading,
  prefill,
  onConsumePrefill,
}: WorkLogViewProps) {
  const { user, worker } = useAuth();
  const defaultCategory: JobCategory = resolveDepartment(worker?.roleLabel);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<JobCategory>(defaultCategory);
  const [jobId, setJobId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [hoursWorked, setHoursWorked] = useState('1');
  const [requestedAmountEtb, setRequestedAmountEtb] = useState('');
  const [location, setLocation] = useState('');
  const [workDate, setWorkDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [detailValues, setDetailValues] = useState<Record<string, string>>({});
  const [deptFilter, setDeptFilter] = useState<'all' | WorkDepartment>('all');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sync default form department to worker role when not editing
  useEffect(() => {
    if (!editingId && !prefill && worker?.roleLabel) {
      setCategory(resolveDepartment(worker.roleLabel));
    }
  }, [worker?.roleLabel, editingId, prefill]);

  // Apply prefill passed from StatusView template or JobsView
  useEffect(() => {
    if (!prefill) return;
    setEditingId(null);
    if (prefill.category) setCategory(prefill.category);
    if (prefill.title !== undefined) setTitle(prefill.title);
    if (prefill.jobId !== undefined) setJobId(prefill.jobId);
    if (prefill.location !== undefined) setLocation(prefill.location);
    if (prefill.requestedAmountEtb !== undefined) {
      setRequestedAmountEtb(String(prefill.requestedAmountEtb));
    }
    if (prefill.notes !== undefined) setNotes(prefill.notes);
    setDetailValues({});
    setFeedback(null);
    onConsumePrefill?.();
  }, [prefill, onConsumePrefill]);

  const activeDept = resolveDepartment(category);
  const config = DEPARTMENT_CONFIGS[activeDept];
  const DeptIcon = config.icon;

  const visibleLogs =
    deptFilter === 'all'
      ? workLogs
      : workLogs.filter((log) => log.category === deptFilter);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setCategory(resolveDepartment(worker?.roleLabel));
    setJobId('');
    setQuantity('1');
    setHoursWorked('1');
    setRequestedAmountEtb('');
    setLocation('');
    setWorkDate(todayIsoDate());
    setNotes('');
    setDetailValues({});
  }

  function startEdit(log: WorkLogRecord) {
    setEditingId(log.logId);
    setTitle(log.title);
    setCategory(log.category);
    setJobId(log.jobId || '');
    setQuantity(String(log.quantity));
    setHoursWorked(String(log.hoursWorked));
    setRequestedAmountEtb(String(log.requestedAmountEtb));
    setLocation(log.location || '');
    setWorkDate(log.workDate || todayIsoDate());
    setNotes(log.notes || '');
    const restored: Record<string, string> = {};
    if (log.details) {
      for (const [k, v] of Object.entries(log.details)) {
        if (v !== undefined && v !== null) restored[k] = String(v);
      }
    }
    setDetailValues(restored);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectLinkedJob(selectedId: string) {
    setJobId(selectedId);
    const matched = jobs.find((j) => j.jobId === selectedId);
    if (matched) {
      if (!title.trim()) setTitle(matched.title);
      setCategory(matched.category);
      if (!location.trim()) setLocation(matched.location);
      if (!requestedAmountEtb.trim()) setRequestedAmountEtb(String(matched.payoutEtb));
    }
  }

  function handleCategoryChange(nextCategory: JobCategory) {
    setCategory(nextCategory);
    setDetailValues({});
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user || !worker) return;
    const cleanedTitle = clampText(title, FIELD_LIMITS.title);
    if (!cleanedTitle) return;

    const sanitizedDetails = sanitizeWorkLogDetails(category, detailValues);

    const payloadFields = {
      jobId: clampText(jobId, FIELD_LIMITS.id),
      title: cleanedTitle,
      category,
      quantity: clampNumber(Number(quantity), 1, FIELD_LIMITS.quantityMax),
      hoursWorked: clampNumber(Number(hoursWorked), 0, FIELD_LIMITS.hoursMax),
      requestedAmountEtb: clampNumber(
        Number(requestedAmountEtb || 0),
        0,
        FIELD_LIMITS.requestedAmountMax
      ),
      location: clampText(location, FIELD_LIMITS.location),
      notes: clampText(notes, FIELD_LIMITS.notes),
      workDate: ensureIsoDate(workDate),
      details: sanitizedDetails,
      updatedAt: serverTimestamp(),
    };

    setSubmitting(true);
    setFeedback(null);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'workLogs', editingId), payloadFields);
      } else {
        const logRef = doc(collection(db, 'workLogs'));
        await setDoc(logRef, {
          logId: logRef.id,
          workerId: user.uid,
          workerName: sanitizeWorkerName(worker.displayName, user.displayName || 'Worker'),
          ...payloadFields,
          status: 'pending',
          adminNote: '',
          createdAt: serverTimestamp(),
        });
      }
      resetForm();
      setFeedback(t.logSaved);
    } catch (error) {
      handleFirestoreError(
        error,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `workLogs/${editingId}` : 'workLogs'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(logId: string) {
    try {
      await deleteDoc(doc(db, 'workLogs', logId));
      setConfirmDeleteId(null);
      if (editingId === logId) resetForm();
      setFeedback(t.logDeleted);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workLogs/${logId}`);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Department-Specific Work Registration Form */}
      <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3"
          style={{ backgroundColor: config.accentHex }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <DeptIcon className="w-5 h-5 shrink-0" />
            <h2 className="text-base font-semibold truncate">
              {editingId
                ? t.editLogTitle
                : lang === 'am'
                  ? config.logActionAm
                  : config.logActionEn}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-white/85 hover:text-white whitespace-nowrap"
            >
              {t.cancel}
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {/* Quick Department Templates */}
          {!editingId && (
            <div className="flex flex-wrap gap-1.5">
              {config.templates.map((tpl) => {
                const tplTitle = lang === 'am' ? tpl.titleAm : tpl.titleEn;
                const tplNotes = lang === 'am' ? tpl.defaultNotesAm : tpl.defaultNotesEn;
                return (
                  <button
                    key={tplTitle}
                    type="button"
                    onClick={() => {
                      setTitle(tplTitle);
                      if (!notes.trim()) setNotes(tplNotes);
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors ${config.softBgClass} ${config.borderAccentClass} ${config.textAccentClass}`}
                  >
                    {tplTitle}
                  </button>
                );
              })}
            </div>
          )}

          {feedback && (
            <div className="p-3 rounded-xl bg-[#ECFDF3] border border-[#ABEFC6] text-xs font-medium text-[#067647]">
              {feedback}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  {t.departmentFilterLabel}
                </label>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as JobCategory)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828]"
                >
                  {JOB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t.categories[c]}
                    </option>
                  ))}
                  {!JOB_CATEGORIES.includes(category) && (
                    <option value={category}>{t.categories[category]}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  {t.workDate}
                </label>
                <input
                  type="date"
                  required
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm text-[#101828] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.taskTitle}
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.title}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.taskTitlePlaceholder}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm text-[#101828]"
              />
            </div>

            {/* Department-Specific Fields Section */}
            <div className={`p-3.5 rounded-xl border space-y-3 ${config.softBgClass} ${config.borderAccentClass}`}>
              <div className={`text-xs font-semibold ${config.textAccentClass}`}>
                {t.roles[activeDept]} — {lang === 'am' ? 'ልዩ መረጃዎች' : 'Role Details'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {config.fields.map((field) => {
                  const label = lang === 'am' ? field.labelAm : field.labelEn;
                  const placeholder = lang === 'am' ? field.placeholderAm : field.placeholderEn;
                  const value = detailValues[field.key] ?? '';
                  return (
                    <div key={field.key}>
                      <label className="block text-xs font-medium text-[#344054] mb-1">
                        {label}
                      </label>
                      {field.type === 'select' && field.options ? (
                        <select
                          value={value}
                          onChange={(e) =>
                            setDetailValues((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828]"
                        >
                          <option value="">—</option>
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {lang === 'am' ? opt.am : opt.en}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type}
                          min={field.min}
                          max={field.max}
                          maxLength={field.maxLength}
                          step={field.type === 'number' ? 'any' : undefined}
                          value={value}
                          onChange={(e) =>
                            setDetailValues((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          placeholder={placeholder}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828] tabular-nums"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {jobs.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  {t.linkedJobOptional}
                </label>
                <select
                  value={jobId}
                  onChange={(e) => handleSelectLinkedJob(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828]"
                >
                  <option value="">{t.noLinkedJob}</option>
                  {jobs.map((job) => (
                    <option key={job.jobId} value={job.jobId}>
                      {job.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5 truncate">
                  {t.quantity}
                </label>
                <input
                  type="number"
                  min={1}
                  max={FIELD_LIMITS.quantityMax}
                  step={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm text-[#101828] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5 truncate">
                  {t.hoursWorked}
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.hoursMax}
                  step="0.5"
                  required
                  value={hoursWorked}
                  onChange={(e) => setHoursWorked(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm text-[#101828] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5 truncate">
                  {t.requestedAmount}
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.requestedAmountMax}
                  step="any"
                  required
                  value={requestedAmountEtb}
                  onChange={(e) => setRequestedAmountEtb(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] text-sm text-[#101828] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.location}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.location}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t.locationPlaceholder}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm text-[#101828]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.notes}
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.notes}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D5DD] text-sm text-[#101828] resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !title.trim() || !worker}
              className="w-full min-h-[48px] px-5 rounded-xl disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              style={{ backgroundColor: config.accentHex }}
            >
              {submitting ? t.submitting : editingId ? t.save : t.submitLog}
            </button>
          </form>
        </div>
      </section>

      {/* Submitted Work Logs List */}
      <section className="lg:col-span-7 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#101828]">{t.recentLogs}</h2>
            <span className="text-xs text-[#667085] tabular-nums">{visibleLogs.length}</span>
          </div>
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

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-24 bg-white border border-[#E4E7EC] rounded-2xl animate-pulse"
              />
            ))}
          </div>
        ) : visibleLogs.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-8 text-center space-y-1.5">
            <h3 className="text-base font-semibold text-[#101828]">{t.noLogsTitle}</h3>
            <p className="text-sm text-[#667085]">{t.noLogsDesc}</p>
          </div>
        ) : (
          <div className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#F2F4F7]">
            {visibleLogs.map((log) => {
              const logDept = resolveDepartment(log.category);
              const logConfig = DEPARTMENT_CONFIGS[logDept];
              const detailEntries = formatDetailEntries(log.category, log.details, lang);
              return (
                <article key={log.logId} className="p-4 sm:p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-[#667085] flex flex-wrap items-center gap-1.5">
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
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${logConfig.textAccentClass}`}>
                          {t.categories[log.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateOnly(log.workDate)}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-[#101828]">
                        {log.title}
                      </h3>
                      <div className="text-xs text-[#667085] tabular-nums">
                        {log.quantity}x · {log.hoursWorked}h
                        {log.location ? ` · ${log.location}` : ''}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm sm:text-base font-bold text-[#101828] tabular-nums">
                        {formatEtb(log.requestedAmountEtb, lang)}
                      </div>
                    </div>
                  </div>

                  {detailEntries.length > 0 && (
                    <div className={`p-2.5 rounded-xl text-xs text-[#344054] border ${logConfig.softBgClass} ${logConfig.borderAccentClass}`}>
                      {detailEntries.join(' · ')}
                    </div>
                  )}

                  {log.notes && (
                    <p className="text-xs text-[#475467] leading-relaxed">{log.notes}</p>
                  )}

                  {log.adminNote && (
                    <div className="p-2.5 rounded-xl bg-[#F6F7F8] text-xs text-[#344054]">
                      <span className="font-semibold">{t.adminNoteLabel}: </span>
                      {log.adminNote}
                    </div>
                  )}

                  {log.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => startEdit(log)}
                        className="min-h-[40px] px-3 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t.edit}</span>
                      </button>

                      {confirmDeleteId === log.logId ? (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-xs text-[#B91C1C]">{t.confirmDelete}</span>
                          <button
                            type="button"
                            onClick={() => void handleDelete(log.logId)}
                            className="min-h-[40px] px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-medium whitespace-nowrap"
                          >
                            {t.delete}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-3 rounded-lg border border-[#E4E7EC] text-xs font-medium text-[#344054] whitespace-nowrap"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(log.logId)}
                          className="min-h-[40px] px-3 rounded-lg border border-[#E4E7EC] hover:bg-red-50 hover:border-red-200 hover:text-[#B91C1C] text-xs font-medium text-[#475467] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.delete}</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
