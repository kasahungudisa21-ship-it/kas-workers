import {
  ADDIS_ABABA_SUBCITIES,
  formatCanonicalZone,
  getSubCityById,
  matchWorkerLocation,
} from '../lib/addisAbaba';
import type { AppLanguage } from '../types';

interface LocationZonePickerProps {
  lang: AppLanguage;
  value: string;
  onChange: (nextZone: string) => void;
  compact?: boolean;
  label?: string;
}

export function LocationZonePicker({
  lang,
  value,
  onChange,
  compact = false,
  label,
}: LocationZonePickerProps) {
  const matched = matchWorkerLocation(value);
  const selectedSubCity = getSubCityById(matched.subCityId);
  const isCustomZone = Boolean(value.trim() && !matched.subCityId);

  const selectClass = compact
    ? 'w-full min-h-[42px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828]'
    : 'w-full min-h-[44px] px-3 rounded-xl border border-[#D0D5DD] bg-white text-sm text-[#101828]';

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-[#344054]">{label}</label>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <select
          aria-label={lang === 'am' ? 'ክፍለ ከተማ' : 'Sub-city'}
          value={matched.subCityId || ''}
          onChange={(e) => {
            const nextSubId = e.target.value;
            if (!nextSubId) {
              onChange('');
              return;
            }
            onChange(formatCanonicalZone(nextSubId));
          }}
          className={selectClass}
        >
          <option value="">
            {lang === 'am' ? 'ክፍለ ከተማ ይምረጡ...' : 'Select sub-city...'}
          </option>
          {ADDIS_ABABA_SUBCITIES.map((sc) => (
            <option key={sc.id} value={sc.id}>
              {lang === 'am' ? `${sc.am} (${sc.en})` : `${sc.en} (${sc.am})`}
            </option>
          ))}
        </select>

        <select
          aria-label={lang === 'am' ? 'ሰፈር' : 'Neighborhood'}
          disabled={!selectedSubCity}
          value={matched.neighborhoodId || ''}
          onChange={(e) => {
            if (!selectedSubCity) return;
            const nextNbId = e.target.value;
            onChange(formatCanonicalZone(selectedSubCity.id, nextNbId || undefined));
          }}
          className={`${selectClass} disabled:bg-[#F2F4F7] disabled:text-[#667085]`}
        >
          <option value="">
            {!selectedSubCity
              ? lang === 'am'
                ? 'መጀመሪያ ክፍለ ከተማ ይምረጡ'
                : 'Choose sub-city first'
              : lang === 'am'
                ? 'ሰፈር ይምረጡ...'
                : 'Select neighborhood...'}
          </option>
          {selectedSubCity?.neighborhoods.map((nb) => (
            <option key={nb.id} value={nb.id}>
              {lang === 'am' ? `${nb.am} (${nb.en})` : `${nb.en} (${nb.am})`}
            </option>
          ))}
        </select>
      </div>
      {isCustomZone && (
        <p className="text-[11px] text-[#667085]">
          {lang === 'am' ? `አሁን ያለው ቦታ፦ ${value}` : `Current zone: ${value}`}
        </p>
      )}
    </div>
  );
}
