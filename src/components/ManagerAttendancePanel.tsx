import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  MessageSquarePlus,
  Send,
  Users,
  XCircle,
} from 'lucide-react';
import {
  formatDateOnly,
  formatDurationMinutes,
  formatTimeOnly,
  getDurationMinutes,
  getInitials,
  isLateCheckIn,
  todayIsoDate,
} from '../lib/format';
import type {
  AppLanguage,
  OfficeAttendanceRecord,
  OfficeStaffRecord,
  WorkerProfile,
} from '../types';

interface ManagerAttendancePanelProps {
  lang: AppLanguage;
  officeStaffList: OfficeStaffRecord[];
  attendance: OfficeAttendanceRecord[];
  workers: WorkerProfile[];
  busyId: string | null;
  onSaveManagerNote: (attendanceId: string, note: string) => Promise<void>;
  onSendDirectiveToStaff: (staffId: string, defaultTitle: string) => void;
  onOpenAreas: () => void;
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

export function ManagerAttendancePanel({
  lang,
  officeStaffList,
  attendance,
  workers,
  busyId,
  onSaveManagerNote,
  onSendDirectiveToStaff,
  onOpenAreas,
}: ManagerAttendancePanelProps) {
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'late' | 'absent'>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dayRecords = useMemo(
    () => attendance.filter((r) => r.workDate === selectedDate),
    [attendance, selectedDate]
  );

  const byStaffId = useMemo(() => {
    const map = new Map<string, OfficeAttendanceRecord>();
    for (const r of dayRecords) {
      map.set(r.staffId, r);
    }
    return map;
  }, [dayRecords]);

  // Combine authorized Office Staff + any Admin who clocked in on selectedDate
  const rollCall = useMemo(() => {
    const rows: {
      staffId: string;
      displayName: string;
      email: string;
      record: OfficeAttendanceRecord | null;
      late: boolean;
      durationMins: number;
    }[] = [];

    const seen = new Set<string>();
    for (const staff of officeStaffList) {
      seen.add(staff.staffId);
      const record = byStaffId.get(staff.staffId) ?? null;
      rows.push({
        staffId: staff.staffId,
        displayName: staff.displayName,
        email: staff.email,
        record,
        late: record ? isLateCheckIn(record.checkInAt) : false,
        durationMins: record ? getDurationMinutes(record.checkInAt, record.checkOutAt, nowMs) : 0,
      });
    }

    for (const record of dayRecords) {
      if (seen.has(record.staffId)) continue;
      rows.push({
        staffId: record.staffId,
        displayName: record.staffName,
        email: record.staffEmail,
        record,
        late: isLateCheckIn(record.checkInAt),
        durationMins: getDurationMinutes(record.checkInAt, record.checkOutAt, nowMs),
      });
    }

    return rows.sort((a, b) => {
      // Checked-in first, then checked-out, then absent
      const rank = (r: OfficeAttendanceRecord | null) =>
        !r ? 2 : r.status === 'checked_in' ? 0 : 1;
      const diff = rank(a.record) - rank(b.record);
      if (diff !== 0) return diff;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [officeStaffList, dayRecords, byStaffId, nowMs]);

  const filteredRows = useMemo(() => {
    return rollCall.filter((row) => {
      if (statusFilter === 'present') return Boolean(row.record);
      if (statusFilter === 'late') return row.late;
      if (statusFilter === 'absent') return !row.record;
      return true;
    });
  }, [rollCall, statusFilter]);

  const summary = useMemo(() => {
    const present = rollCall.filter((r) => r.record).length;
    const activeNow = rollCall.filter((r) => r.record?.status === 'checked_in').length;
    const checkedOut = rollCall.filter((r) => r.record?.status === 'checked_out').length;
    const absent = rollCall.filter((r) => !r.record).length;
    const late = rollCall.filter((r) => r.late).length;
    const totalMinutes = rollCall.reduce((sum, r) => sum + r.durationMins, 0);
    return { present, activeNow, checkedOut, absent, late, totalMinutes };
  }, [rollCall]);

  const onlineWorkers = useMemo(() => workers.filter((w) => w.isOnline).length, [workers]);

  function exportAttendanceCsv() {
    downloadCsv(
      `kas-office-attendance-${selectedDate}.csv`,
      [
        'Date',
        'Staff Name',
        'Email',
        'Status',
        'Check-In Time',
        'Check-Out Time',
        'Duration (min)',
        'Punctuality',
        'Staff Note',
        'Manager Note',
      ],
      rollCall.map((r) => [
        selectedDate,
        r.displayName,
        r.email,
        !r.record
          ? 'Absent / Not Checked In'
          : r.record.status === 'checked_in'
            ? 'Checked In'
            : 'Checked Out',
        r.record ? formatTimeOnly(r.record.checkInAt, 'en') : '',
        r.record?.checkOutAt ? formatTimeOnly(r.record.checkOutAt, 'en') : '',
        r.durationMins,
        !r.record ? '' : r.late ? 'Late' : 'On Time',
        r.record?.note ?? '',
        r.record?.managerNote ?? '',
      ])
    );
  }

  return (
    <div className="space-y-5">
      {/* Daily Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">{lang === 'am' ? 'የገቡ' : 'Present'}</div>
          <div className="mt-1.5 text-2xl font-bold text-[#0F5132] tabular-nums">
            {summary.present}/{rollCall.length}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">{lang === 'am' ? 'አሁን በቢሮ' : 'Active Now'}</div>
          <div className="mt-1.5 text-2xl font-bold text-[#067647] tabular-nums">
            {summary.activeNow}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">{lang === 'am' ? 'አልገቡም' : 'Not Checked In'}</div>
          <div className="mt-1.5 text-2xl font-bold text-[#B91C1C] tabular-nums">
            {summary.absent}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">{lang === 'am' ? 'ዘግይተዋል (>08:30)' : 'Late (>08:30)'}</div>
          <div className="mt-1.5 text-2xl font-bold text-[#B45309] tabular-nums">
            {summary.late}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#667085]">{lang === 'am' ? 'ጠቅላላ ሰዓታት' : 'Total Hours'}</div>
          <div className="mt-1.5 text-xl font-bold text-[#101828] tabular-nums">
            {formatDurationMinutes(summary.totalMinutes, lang)}
          </div>
        </div>
      </div>

      {/* Roll Call Table / Cards */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Clock className="w-4 h-4 text-[#0F172A]" />
            <h3 className="text-sm font-semibold text-[#101828]">
              {lang === 'am'
                ? `የቢሮ ሰራተኞች መገኘት — ${formatDateOnly(selectedDate)}`
                : `Office Staff Attendance — ${formatDateOnly(selectedDate)}`}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              max={todayIsoDate()}
              onChange={(e) => setSelectedDate(e.target.value || todayIsoDate())}
              className="min-h-[38px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium tabular-nums"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'present' | 'late' | 'absent')}
              className="min-h-[38px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium"
            >
              <option value="all">{lang === 'am' ? 'ሁሉም' : 'All'}</option>
              <option value="present">{lang === 'am' ? 'የገቡ ብቻ' : 'Present'}</option>
              <option value="late">{lang === 'am' ? 'ዘግይተው የገቡ' : 'Late'}</option>
              <option value="absent">{lang === 'am' ? 'ያልገቡ' : 'Not Checked In'}</option>
            </select>
            <button
              type="button"
              onClick={exportAttendanceCsv}
              className="min-h-[38px] px-3 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#667085]">
            {lang === 'am' ? 'በዚህ ማጣሪያ ሰራተኛ አልተገኘም።' : 'No staff match this filter.'}
          </div>
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {filteredRows.map((row) => {
              const rec = row.record;
              const draftVal = rec ? (noteDrafts[rec.attendanceId] ?? rec.managerNote) : '';
              return (
                <div key={row.staffId} className="p-4 sm:px-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0 ${
                          !rec
                            ? 'bg-[#98A2B3]'
                            : rec.status === 'checked_in'
                              ? 'bg-[#0F5132]'
                              : 'bg-[#0F172A]'
                        }`}
                      >
                        {getInitials(row.displayName)}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#101828] truncate">
                            {row.displayName}
                          </span>
                          {!rec ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C]">
                              <XCircle className="w-3.5 h-3.5" />
                              {lang === 'am' ? 'አልገቡም' : 'Not Checked In'}
                            </span>
                          ) : rec.status === 'checked_in' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#067647]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'am' ? 'በስራ ላይ' : 'Active'}
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-[#475467]">
                              {lang === 'am' ? 'ወጥተዋል' : 'Checked Out'}
                            </span>
                          )}
                          {rec && row.late && (
                            <span className="text-[11px] font-semibold text-[#B45309]">
                              · {lang === 'am' ? 'ዘግይቷል' : 'Late'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#667085] truncate">{row.email || '—'}</div>
                        {rec?.note && (
                          <div className="text-xs text-[#344054]">
                            {lang === 'am' ? 'ማስታወሻ፡ ' : 'Note: '}
                            {rec.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums shrink-0">
                      <div>
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'የገቡበት ሰዓት' : 'Check-In'}
                        </div>
                        <div className="font-bold text-[#101828]">
                          {rec ? formatTimeOnly(rec.checkInAt, lang) : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'የወጡበት ሰዓት' : 'Check-Out'}
                        </div>
                        <div className="font-bold text-[#101828]">
                          {rec?.checkOutAt ? formatTimeOnly(rec.checkOutAt, lang) : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#667085]">
                          {lang === 'am' ? 'ቆይታ' : 'Hours'}
                        </div>
                        <div className="font-bold text-[#0F5132]">
                          {rec ? formatDurationMinutes(row.durationMins, lang) : '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onSendDirectiveToStaff(
                            row.staffId,
                            !rec
                              ? lang === 'am'
                                ? `ስለ መገኘት ማሳሰቢያ (${formatDateOnly(selectedDate)})`
                                : `Attendance reminder (${formatDateOnly(selectedDate)})`
                              : lang === 'am'
                                ? `የመገኘት ክትትል (${formatDateOnly(selectedDate)})`
                                : `Attendance follow-up (${formatDateOnly(selectedDate)})`
                          )
                        }
                        className="min-h-[34px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-[#344054] font-medium inline-flex items-center gap-1.5"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        <span>{lang === 'am' ? 'መመሪያ' : 'Note'}</span>
                      </button>
                    </div>
                  </div>

                  {rec && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={200}
                        value={draftVal}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [rec.attendanceId]: e.target.value,
                          }))
                        }
                        placeholder={
                          lang === 'am'
                            ? 'የማናጀር ማስታወሻ (ምሳሌ፡ ተረጋግጧል / በፈቃድ)...'
                            : 'Manager note (e.g. Verified / Excused late)...'
                        }
                        className="flex-1 min-h-[36px] px-3 rounded-lg border border-[#D0D5DD] text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === rec.attendanceId}
                        onClick={() => void onSaveManagerNote(rec.attendanceId, draftVal)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{lang === 'am' ? 'አስቀምጥ' : 'Save Note'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Field Workers Live Availability Summary (Read-Only) */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF3] text-[#0F5132] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#101828]">
              {lang === 'am'
                ? 'የመስክ ሰራተኞች የአሁን መገኘት (Online)'
                : 'Field Workers Live Availability'}
            </div>
            <div className="text-xs text-[#667085] tabular-nums">
              {lang === 'am'
                ? `${onlineWorkers} ከ ${workers.length} ሰራተኞች አሁን Online ናቸው።`
                : `${onlineWorkers} of ${workers.length} field workers are currently online.`}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAreas}
          className="min-h-[38px] px-4 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-semibold text-[#101828] whitespace-nowrap self-start sm:self-center"
        >
          {lang === 'am' ? 'በአካባቢ እይ (11)' : 'View by Area (11)'}
        </button>
      </section>
    </div>
  );
}
