import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  MapPin,
  Phone,
  Search,
  Send,
  Users,
} from 'lucide-react';
import type { Translations } from '../i18n';
import {
  buildLocationDirectory,
  formatCanonicalZone,
} from '../lib/addisAbaba';
import { DEPARTMENT_CONFIGS, resolveDepartment } from '../lib/departments';
import { getInitials } from '../lib/format';
import type { AppLanguage, WorkDepartment, WorkerProfile } from '../types';

interface LocationWorkerDirectoryProps {
  t: Translations;
  lang: AppLanguage;
  workers: WorkerProfile[];
  deptFilter?: 'all' | WorkDepartment;
  accentClass?: string;
  selectedWorkerId?: string;
  actionLabel?: string;
  locationButtonLabel?: string;
  onSelectWorker: (worker: WorkerProfile, canonicalLocation: string) => void;
  onSelectLocationOnly: (canonicalLocation: string) => void;
}

export function LocationWorkerDirectory({
  t,
  lang,
  workers,
  deptFilter = 'all',
  accentClass = 'bg-[#1E293B] hover:bg-[#0F172A]',
  selectedWorkerId,
  actionLabel,
  locationButtonLabel,
  onSelectWorker,
  onSelectLocationOnly,
}: LocationWorkerDirectoryProps) {
  const [areaSearch, setAreaSearch] = useState('');
  const [withWorkersOnly, setWithWorkersOnly] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [expandedSubCities, setExpandedSubCities] = useState<Set<string>>(new Set());
  const [expandedNeighborhoods, setExpandedNeighborhoods] = useState<Set<string>>(new Set());
  const [showUnassigned, setShowUnassigned] = useState(false);

  const eligibleWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (deptFilter !== 'all' && w.roleLabel !== deptFilter) return false;
      if (onlineOnly && !w.isOnline) return false;
      return true;
    });
  }, [workers, deptFilter, onlineOnly]);

  const directory = useMemo(
    () => buildLocationDirectory(eligibleWorkers),
    [eligibleWorkers]
  );

  const q = areaSearch.trim().toLowerCase();

  const filteredSubCities = useMemo(() => {
    return directory.subCities
      .map((scGroup) => {
        const subNameMatch =
          !q ||
          scGroup.subCity.en.toLowerCase().includes(q) ||
          scGroup.subCity.am.toLowerCase().includes(q) ||
          (scGroup.subCity.aliases || []).some((a) => a.toLowerCase().includes(q));

        const matchingNeighborhoods = scGroup.neighborhoods.filter((nbGroup) => {
          if (withWorkersOnly && nbGroup.workers.length === 0) return false;
          if (!q || subNameMatch) return true;
          const nbMatch =
            nbGroup.neighborhood.en.toLowerCase().includes(q) ||
            nbGroup.neighborhood.am.toLowerCase().includes(q) ||
            (nbGroup.neighborhood.aliases || []).some((a) => a.toLowerCase().includes(q));
          const workerMatch = nbGroup.workers.some((w) =>
            `${w.displayName} ${w.phone} ${t.roles[w.roleLabel]}`.toLowerCase().includes(q)
          );
          return nbMatch || workerMatch;
        });

        const matchingSubOnlyWorkers = scGroup.subCityOnlyWorkers.filter((w) => {
          if (!q || subNameMatch) return true;
          return `${w.displayName} ${w.phone} ${w.zone}`.toLowerCase().includes(q);
        });

        const hasMatch =
          (q ? matchingNeighborhoods.length > 0 || matchingSubOnlyWorkers.length > 0 || subNameMatch : true) &&
          (!withWorkersOnly || scGroup.totalWorkers > 0);

        return {
          ...scGroup,
          neighborhoods: matchingNeighborhoods,
          subCityOnlyWorkers: matchingSubOnlyWorkers,
          hasMatch,
        };
      })
      .filter((sc) => sc.hasMatch);
  }, [directory.subCities, q, withWorkersOnly, t]);

  const filteredUnassigned = useMemo(() => {
    if (!q) return directory.unassignedWorkers;
    return directory.unassignedWorkers.filter((w) =>
      `${w.displayName} ${w.phone} ${w.zone} ${t.roles[w.roleLabel]}`.toLowerCase().includes(q)
    );
  }, [directory.unassignedWorkers, q, t]);

  function toggleSubCity(id: string) {
    setExpandedSubCities((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleNeighborhood(key: string) {
    setExpandedNeighborhoods((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const totalOnline = eligibleWorkers.filter((w) => w.isOnline).length;

  return (
    <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
      <div className="p-4 sm:px-5 sm:py-4 border-b border-[#E4E7EC] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E9F5EE] text-[#0F5132] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#101828] leading-snug">
                {lang === 'am'
                  ? 'የአዲስ አበባ ክፍለ ከተሞች፣ ሰፈሮች እና በአካባቢው ያሉ ሰራተኞች'
                  : 'Addis Ababa Sub-cities, Neighborhoods & Nearby Workers'}
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                {lang === 'am'
                  ? `11 ክፍለ ከተሞች · ${eligibleWorkers.length} ሰራተኞች (${totalOnline} ኦንላይን) — ሰራተኛውን ሲጫኑ ስምና አካባቢ በራስ-ሰር ይሞላል`
                  : `11 sub-cities · ${eligibleWorkers.length} workers (${totalOnline} online) — click a worker to pre-fill dispatch`}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={areaSearch}
              onChange={(e) => setAreaSearch(e.target.value)}
              placeholder={
                lang === 'am'
                  ? 'ክፍለ ከተማ፣ ሰፈር ወይም የሰራተኛ ስም ፈልግ...'
                  : 'Search sub-city, neighborhood, or worker...'
              }
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D0D5DD] bg-[#F8F9FA] focus:bg-white text-xs sm:text-sm"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWithWorkersOnly((v) => !v)}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors ${
                withWorkersOnly
                  ? 'bg-[#0F5132] border-[#0F5132] text-white'
                  : 'bg-white border-[#D0D5DD] text-[#344054] hover:bg-[#F6F7F8]'
              }`}
            >
              {lang === 'am' ? 'ሰራተኛ ያላቸው ብቻ' : 'With workers'}
            </button>
            <button
              type="button"
              onClick={() => setOnlineOnly((v) => !v)}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors ${
                onlineOnly
                  ? 'bg-[#0F5132] border-[#0F5132] text-white'
                  : 'bg-white border-[#D0D5DD] text-[#344054] hover:bg-[#F6F7F8]'
              }`}
            >
              {lang === 'am' ? 'ኦንላይን ብቻ' : 'Online only'}
            </button>
          </div>
        </div>
      </div>

      <div className="divide-y divide-[#F2F4F7] max-h-[520px] overflow-y-auto">
        {filteredSubCities.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#667085]">
            {lang === 'am'
              ? 'ከፍለጋዎ ጋር የሚዛመድ ክፍለ ከተማ ወይም ሰራተኛ አልተገኘም።'
              : 'No matching sub-city or worker found.'}
          </div>
        ) : (
          filteredSubCities.map((scGroup) => {
            const subOpen = expandedSubCities.has(scGroup.subCity.id) || Boolean(q);
            return (
              <div key={scGroup.subCity.id}>
                {/* Level 1: Sub-city */}
                <button
                  type="button"
                  onClick={() => toggleSubCity(scGroup.subCity.id)}
                  className={`w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                    subOpen ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {subOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#475467] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#667085] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-[#101828]">
                        {lang === 'am' ? scGroup.subCity.am : scGroup.subCity.en}
                      </span>
                      <span className="text-xs text-[#667085] ml-2">
                        {lang === 'am' ? scGroup.subCity.en : scGroup.subCity.am}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums shrink-0">
                    <span className="text-[#667085]">
                      {scGroup.neighborhoods.length}{' '}
                      {lang === 'am' ? 'ሰፈሮች' : 'areas'}
                    </span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-lg ${
                        scGroup.totalWorkers > 0
                          ? 'bg-[#E9F5EE] text-[#0F5132]'
                          : 'bg-[#F2F4F7] text-[#667085]'
                      }`}
                    >
                      {scGroup.totalWorkers} {lang === 'am' ? 'ሰራተኞች' : 'workers'}
                    </span>
                    {scGroup.onlineCount > 0 && (
                      <span className="hidden sm:inline font-semibold text-[#0F5132]">
                        · {scGroup.onlineCount} On
                      </span>
                    )}
                  </div>
                </button>

                {/* Level 2: Neighborhoods under Sub-city */}
                {subOpen && (
                  <div className="bg-[#FAFBFB] border-t border-[#F2F4F7] pl-4 sm:pl-8 pr-3 sm:pr-5 py-2 space-y-1.5">
                    {scGroup.neighborhoods.map((nbGroup) => {
                      const nbKey = `${scGroup.subCity.id}::${nbGroup.neighborhood.id}`;
                      const nbOpen =
                        expandedNeighborhoods.has(nbKey) ||
                        Boolean(q) ||
                        (withWorkersOnly && nbGroup.workers.length > 0);
                      const canonicalLoc = formatCanonicalZone(
                        scGroup.subCity.id,
                        nbGroup.neighborhood.id
                      );

                      return (
                        <div
                          key={nbKey}
                          className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden"
                        >
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <button
                              type="button"
                              onClick={() => toggleNeighborhood(nbKey)}
                              className="flex-1 min-h-[38px] flex items-center gap-2 text-left min-w-0"
                            >
                              {nbOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 text-[#475467] shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" />
                              )}
                              <span className="text-xs sm:text-sm font-medium text-[#101828] truncate">
                                {lang === 'am' ? nbGroup.neighborhood.am : nbGroup.neighborhood.en}
                              </span>
                              <span className="text-[11px] text-[#667085] hidden sm:inline truncate">
                                {lang === 'am' ? nbGroup.neighborhood.en : nbGroup.neighborhood.am}
                              </span>
                            </button>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[11px] font-semibold tabular-nums ${
                                  nbGroup.workers.length > 0 ? 'text-[#0F5132]' : 'text-[#98A2B3]'
                                }`}
                              >
                                {nbGroup.workers.length}
                                {nbGroup.onlineCount > 0 ? ` (${nbGroup.onlineCount} On)` : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() => onSelectLocationOnly(canonicalLoc)}
                                className="min-h-[32px] px-2.5 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F8] text-[11px] font-medium text-[#344054] whitespace-nowrap"
                              >
                                {locationButtonLabel || (lang === 'am' ? 'ቦታ ምረጥ' : 'Use area')}
                              </button>
                            </div>
                          </div>

                          {/* Level 3: Workers in this Neighborhood */}
                          {nbOpen && (
                            <div className="border-t border-[#F2F4F7] bg-[#F9FAFB] divide-y divide-[#F2F4F7]">
                              {nbGroup.workers.length === 0 ? (
                                <div className="px-4 py-3 text-xs text-[#667085] flex items-center justify-between gap-2">
                                  <span>
                                    {lang === 'am'
                                      ? 'በዚህ ሰፈር የተመዘገበ ሰራተኛ የለም።'
                                      : 'No workers registered in this neighborhood yet.'}
                                  </span>
                                </div>
                              ) : (
                                nbGroup.workers.map((w) => {
                                  const cfg = DEPARTMENT_CONFIGS[resolveDepartment(w.roleLabel)];
                                  const isSelected = selectedWorkerId === w.workerId;
                                  return (
                                    <div
                                      key={w.workerId}
                                      className={`px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                        isSelected ? 'bg-[#E9F5EE]/60' : ''
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                          className={`w-8 h-8 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${cfg.softBgClass} ${cfg.textAccentClass}`}
                                        >
                                          {getInitials(w.displayName)}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-xs sm:text-sm font-semibold text-[#101828] truncate">
                                              {w.displayName}
                                            </span>
                                            <span
                                              className={`text-[11px] font-semibold ${
                                                w.isOnline ? 'text-[#0F5132]' : 'text-[#667085]'
                                              }`}
                                            >
                                              · {w.isOnline ? t.online : t.offline}
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-[#667085] truncate">
                                            {t.roles[w.roleLabel]}
                                            {w.phone ? ` · ${w.phone}` : ''}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {w.phone && (
                                          <a
                                            href={`tel:${w.phone}`}
                                            aria-label={w.phone}
                                            className="min-h-[34px] min-w-[34px] rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F2F4F7] text-[#344054] inline-flex items-center justify-center"
                                          >
                                            <Phone className="w-3.5 h-3.5" />
                                          </a>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => onSelectWorker(w, canonicalLoc)}
                                          className={`min-h-[34px] px-3 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${accentClass}`}
                                        >
                                          <Send className="w-3 h-3" />
                                          <span>
                                            {actionLabel || (lang === 'am' ? 'ስራ ላክ' : 'Select')}
                                          </span>
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* Workers matched to Sub-city only (no specific neighborhood saved yet) */}
                    {scGroup.subCityOnlyWorkers.length > 0 && (
                      <div className="border border-dashed border-[#D0D5DD] rounded-xl bg-white overflow-hidden">
                        <div className="px-3 py-2 text-[11px] font-semibold text-[#475467] bg-[#F6F7F8]">
                          {lang === 'am'
                            ? `${scGroup.subCity.am} — ሰፈር ያልተገለጸ (${scGroup.subCityOnlyWorkers.length})`
                            : `${scGroup.subCity.en} — Neighborhood not specified (${scGroup.subCityOnlyWorkers.length})`}
                        </div>
                        <div className="divide-y divide-[#F2F4F7]">
                          {scGroup.subCityOnlyWorkers.map((w) => {
                            const cfg = DEPARTMENT_CONFIGS[resolveDepartment(w.roleLabel)];
                            const canonicalLoc = formatCanonicalZone(scGroup.subCity.id);
                            return (
                              <div
                                key={w.workerId}
                                className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-8 h-8 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${cfg.softBgClass} ${cfg.textAccentClass}`}
                                  >
                                    {getInitials(w.displayName)}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-semibold text-[#101828] truncate">
                                      {w.displayName}
                                      <span
                                        className={`ml-1.5 text-[11px] font-semibold ${
                                          w.isOnline ? 'text-[#0F5132]' : 'text-[#667085]'
                                        }`}
                                      >
                                        · {w.isOnline ? t.online : t.offline}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#667085] truncate">
                                      {t.roles[w.roleLabel]}
                                      {w.zone ? ` · ${w.zone}` : ''}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onSelectWorker(w, canonicalLoc)}
                                  className={`min-h-[34px] px-3 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${accentClass}`}
                                >
                                  <Send className="w-3 h-3" />
                                  <span>
                                    {actionLabel || (lang === 'am' ? 'ስራ ላክ' : 'Select')}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Unassigned / other zone workers so no real worker is ever hidden */}
        {filteredUnassigned.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowUnassigned((v) => !v)}
              className="w-full min-h-[48px] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 bg-[#FFFBEB] hover:bg-amber-50 text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                {showUnassigned ? (
                  <ChevronDown className="w-4 h-4 text-amber-800 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-amber-800 shrink-0" />
                )}
                <Users className="w-4 h-4 text-amber-800 shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-amber-950 truncate">
                  {lang === 'am'
                    ? 'ክፍለ ከተማ / ሰፈር ያልተመዘገበላቸው ሰራተኞች'
                    : 'Workers without Addis Ababa area assigned'}
                </span>
              </div>
              <span className="text-xs font-semibold text-amber-900 tabular-nums shrink-0">
                {filteredUnassigned.length}
              </span>
            </button>

            {(showUnassigned || Boolean(q)) && (
              <div className="divide-y divide-[#F2F4F7] bg-white border-t border-amber-100">
                {filteredUnassigned.map((w) => {
                  const cfg = DEPARTMENT_CONFIGS[resolveDepartment(w.roleLabel)];
                  return (
                    <div
                      key={w.workerId}
                      className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${cfg.softBgClass} ${cfg.textAccentClass}`}
                        >
                          {getInitials(w.displayName)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#101828] truncate">
                            {w.displayName}
                            <span
                              className={`ml-1.5 text-[11px] font-semibold ${
                                w.isOnline ? 'text-[#0F5132]' : 'text-[#667085]'
                              }`}
                            >
                              · {w.isOnline ? t.online : t.offline}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#667085] truncate">
                            {t.roles[w.roleLabel]}
                            {w.zone ? ` · ${w.zone}` : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectWorker(w, w.zone || '')}
                        className={`min-h-[34px] px-3 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${accentClass}`}
                      >
                        <Send className="w-3 h-3" />
                        <span>
                          {actionLabel || (lang === 'am' ? 'ስራ ላክ' : 'Select')}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
