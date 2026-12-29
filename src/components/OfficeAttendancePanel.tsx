import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, LogIn, LogOut } from 'lucide-react';
import {
  formatClockNow,
  formatDateOnly,
  formatDurationMinutes,
  formatTimeOnly,
  getDurationMinutes,
  isLateCheckIn,
  todayIsoDate,
} from '../lib/format';
import type { AppLanguage, OfficeAttendanceRecord } from '../types';

interface OfficeAttendanceBarProps {
  lang: AppLanguage;
  todayRecord: OfficeAttendanceRecord | null;
  busy: boolean;
  onCheckIn: (note: string) => Promise<void>;
  onCheckOut: (note: string) => Promise<void>;
  onOpenHistory: () => void;
}

export function OfficeAttendanceBar({
  lang,
  todayRecord,
  busy,
  onCheckIn,
  onCheckOut,
  onOpenHistory,
}: OfficeAttendanceBarProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [note, setNote] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const today = todayIsoDate();
  const isCheckedIn = todayRecord?.status === 'checked_in';
  const isCheckedOut = todayRecord?.status === 'checked_out';
  const late = todayRecord ? isLateCheckIn(todayRecord.checkInAt) : false;
  const elapsedMinutes = todayRecord
    ? getDurationMinutes(todayRecord.checkInAt, todayRecord.checkOutAt, nowMs)
    : 0;

  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
        isCheckedIn
          ? 'bg-[#ECFDF3] border-[#ABEFC6]'
          : isCheckedOut
            ? 'bg-[#F8FAFC] border-[#CBD5E1]'
            : 'bg-white border-[#E4E7EC]'
      }`}
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#101828] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#0F5132]" />
            {formatClockNow(nowMs, lang)}
          </span>
          <span className="text-[#667085]">· {formatDateOnly(today)}</span>
          {isCheckedIn && (
            <span className="font-semibold text-[#067647] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {lang === 'am' ? 'መግባትዎ ተረጋግጧል' : 'Checked In'}
            </span>
          )}
          {isCheckedOut && (
            <span className="font-semibold text-[#334155] inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              {lang === 'am' ? 'የዛሬ ፈረቃ ተጠናቋል' : 'Shift Complete'}
            </span>
          )}
          {!todayRecord && (
            <span className="font-semibold text-[#B45309]">
              {lang === 'am' ? 'ዛሬ ገና አልገቡም' : 'Not Checked In Yet'}
            </span>
          )}
        </div>

        {todayRecord ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#344054] tabular-nums">
            <span>
              <strong className="text-[#101828]">
                {lang === 'am' ? 'የገቡበት ሰዓት፡ ' : 'In: '}
              </strong>
              {formatTimeOnly(todayRecord.checkInAt, lang)}
              {late && (
                <span className="ml-1.5 text-[11px] font-semibold text-[#B45309]">
                  ({lang === 'am' ? 'ዘግይቷል' : 'Late'})
                </span>
              )}
            </span>
            {todayRecord.checkOutAt && (
              <span>
                <strong className="text-[#101828]">
                  {lang === 'am' ? 'የወጡበት ሰዓት፡ ' : 'Out: '}
                </strong>
                {formatTimeOnly(todayRecord.checkOutAt, lang)}
              </span>
            )}
            <span>
              <strong className="text-[#101828]">
                {lang === 'am' ? 'ቆይታ፡ ' : 'Duration: '}
              </strong>
              {formatDurationMinutes(elapsedMinutes, lang)}
            </span>
          </div>
        ) : (
          <p className="text-xs text-[#667085]">
            {lang === 'am'
              ? 'ቢሮ ሲደርሱ «መግባቴን አረጋግጥ» የሚለውን ይጫኑ። ሰዓቱ በሰርቨር ይመዘገባል፤ ማናጀርም በቀጥታ ያየዋል።'
              : 'Confirm arrival when you start work. Server time is logged automatically and visible to your Manager.'}
          </p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
        {!isCheckedOut && (
          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isCheckedIn
                ? lang === 'am'
                  ? 'የመውጫ ማስታወሻ (አማራጭ)'
                  : 'Check-out note (optional)'
                : lang === 'am'
                  ? 'ማስታወሻ (ምሳሌ፡ ዋና ቢሮ)'
                  : 'Note (e.g. Main office)'
            }
            className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs sm:w-52"
          />
        )}

        {!todayRecord && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await onCheckIn(note);
              setNote('');
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            <span>{lang === 'am' ? 'መግባቴን አረጋግጥ' : 'Check In Now'}</span>
          </button>
        )}

        {isCheckedIn && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await onCheckOut(note);
              setNote('');
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'am' ? 'መውጣቴን አረጋግጥ' : 'Check Out'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenHistory}
          className="min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-xs font-medium text-[#344054] whitespace-nowrap"
        >
          {lang === 'am' ? 'ታሪክ' : 'History'}
        </button>
      </div>
    </section>
  );
}

interface OfficeAttendanceHistoryViewProps {
  lang: AppLanguage;
  records: OfficeAttendanceRecord[];
}

export function OfficeAttendanceHistoryView({
  lang,
  records,
}: OfficeAttendanceHistoryViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const totalMinutes = records.reduce(
    (sum, r) => sum + getDurationMinutes(r.checkInAt, r.checkOutAt, nowMs),
    0
  );
  const lateCount = records.filter((r) => isLateCheckIn(r.checkInAt)).length;
  const onTimeCount = records.length - lateCount;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'የተገኙባቸው ቀናት' : 'Days Checked In'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#101828] tabular-nums">
            {records.length}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'ጠቅላላ ሰዓታት' : 'Total Hours'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0F5132] tabular-nums">
            {formatDurationMinutes(totalMinutes, lang)}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'በሰዓቱ (≤ 08:30)' : 'On Time (≤ 08:30)'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#067647] tabular-nums">
            {onTimeCount}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4">
          <div className="text-xs text-[#667085]">
            {lang === 'am' ? 'ዘግይቶ መግባት' : 'Late Arrivals'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#B45309] tabular-nums">
            {lateCount}
          </div>
        </div>
      </div>

      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#101828]">
            {lang === 'am' ? 'የእኔ የመገኘት ታሪክ' : 'My Attendance Log'}
          </h3>
          <span className="text-[11px] text-[#667085]">
            {lang === 'am' ? 'የሰርቨር ሰዓት (መቀየር አይቻልም)' : 'Server-timestamped (immutable)'}
          </span>
        </div>

        {records.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#667085]">
            {lang === 'am'
              ? 'እስካሁን የተመዘገበ የመገኘት ታሪክ የለም።'
              : 'No attendance records logged yet.'}
          </div>
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {records.map((r) => {
              const late = isLateCheckIn(r.checkInAt);
              const mins = getDurationMinutes(r.checkInAt, r.checkOutAt, nowMs);
              return (
                <div
                  key={r.attendanceId}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#101828]">
                        {formatDateOnly(r.workDate)}
                      </span>
                      <span
                        className={`font-semibold ${
                          r.status === 'checked_in' ? 'text-[#067647]' : 'text-[#475467]'
                        }`}
                      >
                        ·{' '}
                        {r.status === 'checked_in'
                          ? lang === 'am'
                            ? 'በስራ ላይ'
                            : 'Active'
                          : lang === 'am'
                            ? 'ተጠናቋል'
                            : 'Completed'}
                      </span>
                      <span
                        className={`font-semibold ${late ? 'text-[#B45309]' : 'text-[#0F5132]'}`}
                      >
                        · {late ? (lang === 'am' ? 'ዘግይቷል' : 'Late') : lang === 'am' ? 'በሰዓቱ' : 'On Time'}
                      </span>
                    </div>
                    {r.note && <div className="text-xs text-[#475467]">{r.note}</div>}
                    {r.managerNote && (
                      <div className="text-xs font-medium text-[#1D4ED8]">
                        {lang === 'am' ? 'ማናጀር፡ ' : 'Manager: '}
                        {r.managerNote}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums shrink-0">
                    <div>
                      <span className="text-[#667085]">{lang === 'am' ? 'መግቢያ ' : 'In '}</span>
                      <span className="font-semibold text-[#101828]">
                        {formatTimeOnly(r.checkInAt, lang)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085]">{lang === 'am' ? 'መውጫ ' : 'Out '}</span>
                      <span className="font-semibold text-[#101828]">
                        {r.checkOutAt ? formatTimeOnly(r.checkOutAt, lang) : '—'}
                      </span>
                    </div>
                    <div className="font-bold text-[#0F5132]">
                      {formatDurationMinutes(mins, lang)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
