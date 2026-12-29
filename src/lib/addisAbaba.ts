import type { AppLanguage, WorkerProfile } from '../types';

export interface NeighborhoodItem {
  id: string;
  en: string;
  am: string;
  aliases?: string[];
}

export interface SubCityItem {
  id: string;
  en: string;
  am: string;
  aliases?: string[];
  neighborhoods: NeighborhoodItem[];
}

export const ADDIS_ABABA_SUBCITIES: SubCityItem[] = [
  {
    id: 'addis_ketema',
    en: 'Addis Ketema',
    am: 'አዲስ ከተማ',
    aliases: ['addis ketema', 'addisketema', 'አዲስ ከተማ'],
    neighborhoods: [
      { id: 'merkato', en: 'Merkato', am: 'መርካቶ', aliases: ['mercato', 'merkato', 'መርካቶ'] },
      { id: 'autobis_tera', en: 'Autobis Tera', am: 'አውቶቢስ ተራ', aliases: ['autobis', 'bus station', 'አውቶቢስ ተራ'] },
      { id: 'gojam_berenda', en: 'Gojam Berenda', am: 'ጎጃም በረንዳ', aliases: ['gojam', 'ጎጃም'] },
      { id: 'abinet', en: 'Abinet', am: 'አብነት', aliases: ['abnet', 'abinet', 'አብነት'] },
      { id: 'teklehaimanot', en: 'Teklehaimanot', am: 'ተክለሃይማኖት', aliases: ['tekle', 'ተክለሃይማኖት', 'ተክለ'] },
      { id: 'geja_sefer', en: 'Geja Sefer', am: 'ገጃ ሰፈር', aliases: ['geja', 'ገጃ'] },
      { id: 'kolfe_ring', en: '18 Mazoria', am: '18 ማዞሪያ', aliases: ['18', 'asra simint', 'ማዞሪያ'] },
      { id: 'ras_desta', en: 'Ras Desta', am: 'ራስ ደስታ', aliases: ['ras desta', 'ራስ ደስታ'] },
      { id: 'sebategna', en: 'Sebategna', am: 'ሰባተኛ', aliases: ['7gna', 'sebategna', 'ሰባተኛ'] },
      { id: 'mesalemia', en: 'Mesalemia', am: 'መሳለሚያ', aliases: ['mesalemia', 'መሳለሚያ'] },
    ],
  },
  {
    id: 'akaky_kaliti',
    en: 'Akaky Kaliti',
    am: 'አቃቂ ቃሊቲ',
    aliases: ['akaki', 'akaky', 'kaliti', 'አቃቂ', 'ቃሊቲ'],
    neighborhoods: [
      { id: 'kaliti', en: 'Kaliti', am: 'ቃሊቲ', aliases: ['kality', 'kaliti', 'ቃሊቲ'] },
      { id: 'akaki', en: 'Akaki', am: 'አቃቂ', aliases: ['akaki', 'akaky', 'አቃቂ'] },
      { id: 'tulu_dimtu', en: 'Tulu Dimtu', am: 'ቱሉ ዲምቱ', aliases: ['tulu dimtu', 'tuludimtu', 'ቱሉ ዲምቱ'] },
      { id: 'koye_feche', en: 'Koye Feche', am: 'ኮዬ ፈጬ', aliases: ['koye', 'feche', 'ኮዬ'] },
      { id: 'kilinto', en: 'Kilinto', am: 'ቂሊንጦ', aliases: ['kilinto', 'ቂሊንጦ'] },
      { id: 'gelan', en: 'Gelan', am: 'ገላን', aliases: ['gelan', 'ገላን'] },
      { id: 'saris_kaliti', en: 'Worku Sefer', am: 'ወርቁ ሰፈር', aliases: ['worku sefer', 'ወርቁ'] },
      { id: 'kality_maseltegna', en: 'Maseltegna', am: 'ማሰልጠኛ', aliases: ['maseltegna', 'ማሰልጠኛ'] },
    ],
  },
  {
    id: 'arada',
    en: 'Arada',
    am: 'አራዳ',
    aliases: ['arada', 'አራዳ'],
    neighborhoods: [
      { id: 'piassa', en: 'Piassa', am: 'ፒያሳ', aliases: ['piassa', 'piazza', 'ፒያሳ'] },
      { id: 'arat_kilo', en: 'Arat Kilo', am: 'አራት ኪሎ', aliases: ['4 kilo', '4kilo', 'arat kilo', 'አራት ኪሎ'] },
      { id: 'sidist_kilo', en: 'Sidist Kilo', am: 'ስድስት ኪሎ', aliases: ['6 kilo', '6kilo', 'sidist kilo', 'ስድስት ኪሎ'] },
      { id: 'aware', en: 'Aware', am: 'አዋሬ', aliases: ['aware', 'አዋሬ'] },
      { id: 'giorgis', en: 'Giorgis', am: 'ጊዮርጊስ', aliases: ['giorgis', 'st george', 'ጊዮርጊስ'] },
      { id: 'eri_bekentu', en: 'Eri Bekentu', am: 'ኤሪ በከንቱ', aliases: ['eri bekentu', 'ኤሪ በከንቱ'] },
      { id: 'semen_hotel', en: 'Semen Hotel', am: 'ሰሜን ሆቴል', aliases: ['semen', 'ሰሜን'] },
      { id: 'ras_mekonnen', en: 'Ras Mekonnen', am: 'ራስ መኮንን', aliases: ['ras mekonnen', 'ራስ መኮንን'] },
      { id: 'amist_kilo', en: 'Amist Kilo', am: 'አምስት ኪሎ', aliases: ['5 kilo', '5kilo', 'amist kilo', 'አምስት ኪሎ'] },
    ],
  },
  {
    id: 'bole',
    en: 'Bole',
    am: 'ቦሌ',
    aliases: ['bole', 'ቦሌ'],
    neighborhoods: [
      { id: 'bole_medhanialem', en: 'Bole Medhanialem', am: 'ቦሌ መድኃኔዓለም', aliases: ['medhanialem', 'edna mall', 'መድኃኔዓለም', 'መድሀኒአለም'] },
      { id: 'bole_michael', en: 'Bole Michael', am: 'ቦሌ ሚካኤል', aliases: ['michael', 'ሚካኤል'] },
      { id: 'bole_bulbula', en: 'Bole Bulbula', am: 'ቦሌ ቡልቡላ', aliases: ['bulbula', 'ቡልቡላ'] },
      { id: 'bole_brass', en: 'Bole Brass', am: 'ቦሌ ብራስ', aliases: ['brass', 'ብራስ'] },
      { id: 'rwanda', en: 'Rwanda', am: 'ሩዋንዳ', aliases: ['rwanda', 'ሩዋንዳ'] },
      { id: 'atlas', en: 'Atlas', am: 'አትላስ', aliases: ['atlas', 'አትላስ'] },
      { id: 'gerji', en: 'Gerji', am: 'ገርጂ', aliases: ['gerji', 'ገርጂ'] },
      { id: 'imperial', en: 'Imperial', am: 'ኢምፔሪያል', aliases: ['imperial', 'ኢምፔሪያል'] },
      { id: 'jackros', en: 'Jackros', am: 'ጃክሮስ', aliases: ['jackros', 'jakros', 'ጃክሮስ'] },
      { id: 'megenagna_bole', en: 'Megenagna', am: 'መገናኛ', aliases: ['megenagna', 'መገናኛ'] },
      { id: 'hayahulet_bole', en: '22 Mazoria', am: '22 ማዞሪያ', aliases: ['22', 'hayahulet', 'ሀያሁለት', 'ሃያ ሁለት'] },
      { id: 'bole_arabsa', en: 'Bole Arabsa', am: 'ቦሌ አራብሳ', aliases: ['arabsa', 'አራብሳ'] },
      { id: 'summit_bole', en: 'Summit', am: 'ሰሚት', aliases: ['summit', 'ሰሚት'] },
      { id: 'cmc_bole', en: 'CMC', am: 'ሲኤምሲ', aliases: ['cmc', 'ሲኤምሲ'] },
      { id: 'goro', en: 'Goro', am: 'ጎሮ', aliases: ['goro', 'ጎሮ'] },
    ],
  },
  {
    id: 'gullele',
    en: 'Gullele',
    am: 'ጉለሌ',
    aliases: ['gullele', 'gulele', 'ጉለሌ'],
    neighborhoods: [
      { id: 'shiro_meda', en: 'Shiro Meda', am: 'ሽሮ ሜዳ', aliases: ['shiro meda', 'shiromeda', 'ሽሮ ሜዳ'] },
      { id: 'addisu_gebeya', en: 'Addisu Gebeya', am: 'አዲሱ ገበያ', aliases: ['addisu gebeya', 'adisu gebeya', 'አዲሱ ገበያ'] },
      { id: 'shegole', en: 'Shegole', am: 'ሸጎሌ', aliases: ['shegole', 'ሸጎሌ'] },
      { id: 'rufael', en: 'Rufael', am: 'ሩፋኤል', aliases: ['rufael', 'ሩፋኤል'] },
      { id: 'entoto', en: 'Entoto', am: 'እንጦጦ', aliases: ['entoto', 'እንጦጦ'] },
      { id: 'kuskuam', en: 'Kuskuam', am: 'ቁስቋም', aliases: ['kuskuam', 'ቁስቋም'] },
      { id: 'asko', en: 'Asko', am: 'አስኮ', aliases: ['asko', 'አስኮ'] },
      { id: 'lazanch', en: 'Lazanch / Kechene', am: 'ቀጨኔ', aliases: ['kechene', 'ቀጨኔ'] },
    ],
  },
  {
    id: 'kirkos',
    en: 'Kirkos',
    am: 'ቂርቆስ',
    aliases: ['kirkos', 'ቂርቆስ'],
    neighborhoods: [
      { id: 'kazanchis', en: 'Kazanchis', am: 'ካዛንቺስ', aliases: ['kazanchis', 'casanchis', 'ካዛንቺስ'] },
      { id: 'meskel_square', en: 'Meskel Square', am: 'መስቀል አደባባይ', aliases: ['meskel', 'መስቀል'] },
      { id: 'bambis', en: 'Bambis', am: 'ባምቢስ', aliases: ['bambis', 'ባምቢስ'] },
      { id: 'urael', en: 'Urael', am: 'ኡራኤል', aliases: ['urael', 'ኡራኤል'] },
      { id: 'olympia', en: 'Olympia', am: 'ኦሎምፒያ', aliases: ['olympia', 'ኦሎምፒያ'] },
      { id: 'gotera', en: 'Gotera', am: 'ጎተራ', aliases: ['gotera', 'ጎተራ'] },
      { id: 'meshualekia', en: 'Meshualekia', am: 'መሿለኪያ', aliases: ['meshualekia', 'መሿለኪያ'] },
      { id: 'lancha', en: 'Lancha', am: 'ላንቻ', aliases: ['lancha', 'ላንቻ'] },
      { id: 'kera_kirkos', en: 'Kera', am: 'ቄራ', aliases: ['kera', 'ቄራ'] },
      { id: 'cherkos', en: 'Cherkos', am: 'ጨርቆስ', aliases: ['cherkos', 'ጨርቆስ'] },
      { id: 'bulgaria', en: 'Bulgaria', am: 'ቡልጋሪያ', aliases: ['bulgaria', 'ቡልጋሪያ'] },
      { id: 'flamingo', en: 'Flamingo', am: 'ፍላሚንጎ', aliases: ['flamingo', 'ፍላሚንጎ'] },
      { id: 'filwuha', en: 'Filwuha', am: 'ፍልውሃ', aliases: ['filwuha', 'ፍልውሃ'] },
    ],
  },
  {
    id: 'kolfe_keranio',
    en: 'Kolfe Keranio',
    am: 'ኮልፌ ቀራኒዮ',
    aliases: ['kolfe', 'keranio', 'ኮልፌ', 'ቀራኒዮ'],
    neighborhoods: [
      { id: 'tor_hailoch', en: 'Tor Hailoch', am: 'ጦር ኃይሎች', aliases: ['tor hailoch', 'torhailoch', 'ጦር ኃይሎች', 'ጦር ሀይሎች'] },
      { id: 'bethel', en: 'Bethel', am: 'ቤተል', aliases: ['bethel', 'ቤተል'] },
      { id: 'ayer_tena', en: 'Ayer Tena', am: 'አየር ጤና', aliases: ['ayer tena', 'ayertena', 'አየር ጤና'] },
      { id: 'zenebework', en: 'Zenebework', am: 'ዘነበወርቅ', aliases: ['zenebework', 'ዘነበወርቅ'] },
      { id: 'kolfe', en: 'Kolfe', am: 'ኮልፌ', aliases: ['kolfe', 'ኮልፌ'] },
      { id: 'keranio', en: 'Keranio', am: 'ቀራኒዮ', aliases: ['keranio', 'ቀራኒዮ'] },
      { id: 'winget', en: 'Winget', am: 'ዊንጌት', aliases: ['winget', 'ዊንጌት'] },
      { id: 'alert', en: 'Alert', am: 'አለርት', aliases: ['alert', 'አለርት'] },
      { id: 'lukanda', en: 'Lukanda', am: 'ሉካንዳ', aliases: ['lukanda', 'ሉካንዳ'] },
      { id: 'ashewameda', en: 'Ashewa Meda', am: 'አሸዋ ሜዳ', aliases: ['ashewa', 'አሸዋ'] },
      { id: 'total', en: 'Total (3 Kuter Mazoria)', am: 'ቶታል (3 ቁጥር ማዞሪያ)', aliases: ['total', '3 kuter', 'ቶታል'] },
    ],
  },
  {
    id: 'lemi_kura',
    en: 'Lemi Kura',
    am: 'ለሚ ኩራ',
    aliases: ['lemi kura', 'lemikura', 'ለሚ ኩራ'],
    neighborhoods: [
      { id: 'ayat_lemi', en: 'Ayat', am: 'አያት', aliases: ['ayat', 'አያት'] },
      { id: 'cmc_lemi', en: 'CMC', am: 'ሲኤምሲ', aliases: ['cmc', 'ሲኤምሲ'] },
      { id: 'summit_lemi', en: 'Summit', am: 'ሰሚት', aliases: ['summit', 'ሰሚት'] },
      { id: 'meri', en: 'Meri', am: 'መሪ', aliases: ['meri', 'መሪ'] },
      { id: 'yeka_abado_lemi', en: 'Yeka Abado', am: 'የካ አባዶ', aliases: ['abado', 'አባዶ'] },
      { id: 'figa_lemi', en: 'Figa', am: 'ፊጋ', aliases: ['figa', 'ፊጋ'] },
      { id: 'tafo', en: 'Tafo', am: 'ጣፎ', aliases: ['tafo', 'ጣፎ'] },
      { id: 'arabsa_lemi', en: 'Bole Arabsa', am: 'ቦሌ አራብሳ', aliases: ['arabsa', 'አራብሳ'] },
      { id: 'kara_alo', en: 'Kara Alo', am: 'ካራ አሎ', aliases: ['kara alo', 'ካራ አሎ'] },
      { id: 'lemi', en: 'Lemi', am: 'ለሚ', aliases: ['lemi', 'ለሚ'] },
    ],
  },
  {
    id: 'lideta',
    en: 'Lideta',
    am: 'ልደታ',
    aliases: ['lideta', 'ልደታ'],
    neighborhoods: [
      { id: 'lideta_center', en: 'Lideta', am: 'ልደታ', aliases: ['lideta', 'ልደታ'] },
      { id: 'mexico', en: 'Mexico', am: 'ሜክሲኮ', aliases: ['mexico', 'ሜክሲኮ'] },
      { id: 'sengatera', en: 'Sengatera', am: 'ሰንጋተራ', aliases: ['sengatera', 'ሰንጋተራ'] },
      { id: 'pushkin', en: 'Pushkin', am: 'ፑሽኪን', aliases: ['pushkin', 'ፑሽኪን'] },
      { id: 'balcha', en: 'Balcha Hospital', am: 'ባልቻ', aliases: ['balcha', 'ባልቻ'] },
      { id: 'sarbet_lideta', en: 'Sarbet', am: 'ሳርቤት', aliases: ['sarbet', 'ሳርቤት'] },
      { id: 'geja_lideta', en: 'Geja Sefer', am: 'ገጃ ሰፈር', aliases: ['geja', 'ገጃ'] },
      { id: 'kera_lideta', en: 'Darmar', am: 'ዳርማር', aliases: ['darmar', 'ዳርማር'] },
    ],
  },
  {
    id: 'nifas_silk_lafto',
    en: 'Nifas Silk-Lafto',
    am: 'ንፋስ ስልክ ላፍቶ',
    aliases: ['nifas silk', 'lafto', 'nefas silk', 'ንፋስ ስልክ', 'ላፍቶ'],
    neighborhoods: [
      { id: 'saris', en: 'Saris', am: 'ሳሪስ', aliases: ['saris', 'ሳሪስ'] },
      { id: 'saris_abo', en: 'Saris Abo', am: 'ሳሪስ አቦ', aliases: ['saris abo', 'abo', 'አቦ'] },
      { id: 'lebu', en: 'Lebu', am: 'ለቡ', aliases: ['lebu', 'ለቡ'] },
      { id: 'lafto', en: 'Lafto', am: 'ላፍቶ', aliases: ['lafto', 'ላፍቶ'] },
      { id: 'mebrat_hail', en: 'Mebrat Hail', am: 'መብራት ኃይል', aliases: ['mebrat hail', 'መብራት ኃይል', 'መብራት ሀይል'] },
      { id: 'jemo_1', en: 'Jemo 1', am: 'ጀሞ 1', aliases: ['jemo 1', 'jemo1', 'ጀሞ 1', 'ጀሞ1'] },
      { id: 'jemo_2', en: 'Jemo 2', am: 'ጀሞ 2', aliases: ['jemo 2', 'jemo2', 'ጀሞ 2', 'ጀሞ2'] },
      { id: 'jemo_3', en: 'Jemo 3', am: 'ጀሞ 3', aliases: ['jemo 3', 'jemo3', 'ጀሞ 3', 'ጀሞ3'] },
      { id: 'hana_mariam', en: 'Hana Mariam', am: 'ሃና ማርያም', aliases: ['hana', 'ሃና', 'ሀና'] },
      { id: 'gofa', en: 'Gofa', am: 'ጎፋ', aliases: ['gofa', 'ጎፋ'] },
      { id: 'mekanisa', en: 'Mekanisa', am: 'መካኒሳ', aliases: ['mekanisa', 'መካኒሳ'] },
      { id: 'bisrate_gabriel', en: 'Bisrate Gabriel', am: 'ብስራተ ገብርኤል', aliases: ['bisrate', 'gabriel', 'ብስራተ'] },
      { id: 'sarbet', en: 'Sarbet', am: 'ሳርቤት', aliases: ['sarbet', 'ሳርቤት'] },
      { id: 'haile_garment', en: 'Haile Garment', am: 'ኃይሌ ጋርመንት', aliases: ['garment', 'ጋርመንት'] },
      { id: 'adey_abeba', en: 'Adey Abeba', am: 'አደይ አበባ', aliases: ['adey abeba', 'አደይ አበባ'] },
    ],
  },
  {
    id: 'yeka',
    en: 'Yeka',
    am: 'የካ',
    aliases: ['yeka', 'የካ'],
    neighborhoods: [
      { id: 'megenagna_yeka', en: 'Megenagna', am: 'መገናኛ', aliases: ['megenagna', 'መገናኛ'] },
      { id: 'shola', en: 'Shola', am: 'ሾላ', aliases: ['shola', 'ሾላ'] },
      { id: 'kotebe', en: 'Kotebe', am: 'ኮተቤ', aliases: ['kotebe', 'ኮተቤ'] },
      { id: 'kara', en: 'Kara', am: 'ካራ', aliases: ['kara', 'ካራ'] },
      { id: 'signal', en: 'Signal', am: 'ሲግናል', aliases: ['signal', 'ሲግናል'] },
      { id: 'lem_hotel', en: 'Lem Hotel', am: 'ለም ሆቴል', aliases: ['lem hotel', 'ለም ሆቴል'] },
      { id: 'ferensay', en: 'Ferensay Legasion', am: 'ፈረንሳይ ለጋሲዮን', aliases: ['ferensay', 'ፈረንሳይ'] },
      { id: 'kebena', en: 'Kebena', am: 'ቀበና', aliases: ['kebena', 'ቀበና'] },
      { id: 'wosen', en: 'Wosen', am: 'ወሰን', aliases: ['wosen', 'ወሰን'] },
      { id: 'gurd_shola', en: 'Gurd Shola', am: 'ጉርድ ሾላ', aliases: ['gurd shola', 'ጉርድ ሾላ'] },
      { id: 'hayat', en: 'Hayat', am: 'ሃያት', aliases: ['hayat', 'ሃያት', 'ሀያት'] },
      { id: 'misrak', en: 'Misrak', am: 'ምስራቅ', aliases: ['misrak', 'ምስራቅ'] },
    ],
  },
];

export function getSubCityById(subCityId: string | null | undefined): SubCityItem | undefined {
  if (!subCityId) return undefined;
  return ADDIS_ABABA_SUBCITIES.find((sc) => sc.id === subCityId);
}

export function getNeighborhoodById(
  subCityId: string | null | undefined,
  neighborhoodId: string | null | undefined
): NeighborhoodItem | undefined {
  const sc = getSubCityById(subCityId);
  if (!sc || !neighborhoodId) return undefined;
  return sc.neighborhoods.find((n) => n.id === neighborhoodId);
}

export function formatCanonicalZone(subCityId: string, neighborhoodId?: string): string {
  const sc = getSubCityById(subCityId);
  if (!sc) return '';
  if (!neighborhoodId) return sc.en;
  const nb = sc.neighborhoods.find((n) => n.id === neighborhoodId);
  if (!nb) return sc.en;
  return `${sc.en} / ${nb.en}`;
}

export function formatZoneDisplay(zone: string, lang: AppLanguage): string {
  const matched = matchWorkerLocation(zone);
  if (matched.subCityId) {
    const sc = getSubCityById(matched.subCityId);
    if (sc) {
      const scLabel = lang === 'am' ? sc.am : sc.en;
      if (matched.neighborhoodId) {
        const nb = sc.neighborhoods.find((n) => n.id === matched.neighborhoodId);
        if (nb) {
          return `${scLabel} · ${lang === 'am' ? nb.am : nb.en}`;
        }
      }
      return scLabel;
    }
  }
  return zone;
}

export interface MatchedLocation {
  subCityId: string | null;
  neighborhoodId: string | null;
}

export function matchWorkerLocation(rawZone: string | null | undefined): MatchedLocation {
  const cleaned = (rawZone || '').trim().toLowerCase();
  if (!cleaned) return { subCityId: null, neighborhoodId: null };

  // 1. Canonical "SubCity / Neighborhood" exact check first (disambiguates shared names like CMC, Ayat, Summit)
  const parts = cleaned.split('/').map((p) => p.trim());
  if (parts.length >= 2) {
    const subPart = parts[0];
    const nbPart = parts[1];
    const sc = ADDIS_ABABA_SUBCITIES.find(
      (s) =>
        s.en.toLowerCase() === subPart ||
        s.am.toLowerCase() === subPart ||
        s.id === subPart ||
        (s.aliases || []).some((a) => subPart.includes(a.toLowerCase()))
    );
    if (sc) {
      const nb = sc.neighborhoods.find(
        (n) =>
          n.en.toLowerCase() === nbPart ||
          n.am.toLowerCase() === nbPart ||
          n.id === nbPart ||
          (n.aliases || []).some((a) => nbPart.includes(a.toLowerCase()))
      );
      return { subCityId: sc.id, neighborhoodId: nb ? nb.id : null };
    }
  }

  // 2. Match explicit sub-city first, then check neighborhoods within it
  for (const sc of ADDIS_ABABA_SUBCITIES) {
    const matchesSub =
      cleaned.includes(sc.en.toLowerCase()) ||
      cleaned.includes(sc.am.toLowerCase()) ||
      (sc.aliases || []).some((a) => cleaned.includes(a.toLowerCase()));
    if (matchesSub) {
      const nb = sc.neighborhoods.find(
        (n) =>
          cleaned.includes(n.en.toLowerCase()) ||
          cleaned.includes(n.am.toLowerCase()) ||
          (n.aliases || []).some((a) => cleaned.includes(a.toLowerCase()))
      );
      return { subCityId: sc.id, neighborhoodId: nb ? nb.id : null };
    }
  }

  // 3. Fallback: match by neighborhood name alone (handles free-text like "Megenagna", "CMC", "Jemo 1", "ፒያሳ")
  for (const sc of ADDIS_ABABA_SUBCITIES) {
    const nb = sc.neighborhoods.find(
      (n) =>
        cleaned.includes(n.en.toLowerCase()) ||
        cleaned.includes(n.am.toLowerCase()) ||
        (n.aliases || []).some((a) => cleaned.includes(a.toLowerCase()))
    );
    if (nb) {
      return { subCityId: sc.id, neighborhoodId: nb.id };
    }
  }

  return { subCityId: null, neighborhoodId: null };
}

export interface DirectoryNeighborhoodGroup {
  neighborhood: NeighborhoodItem;
  workers: WorkerProfile[];
  onlineCount: number;
}

export interface DirectorySubCityGroup {
  subCity: SubCityItem;
  neighborhoods: DirectoryNeighborhoodGroup[];
  subCityOnlyWorkers: WorkerProfile[];
  totalWorkers: number;
  onlineCount: number;
}

export interface LocationDirectoryResult {
  subCities: DirectorySubCityGroup[];
  unassignedWorkers: WorkerProfile[];
}

export function buildLocationDirectory(workers: WorkerProfile[]): LocationDirectoryResult {
  const nbWorkersMap = new Map<string, WorkerProfile[]>();
  const subOnlyMap = new Map<string, WorkerProfile[]>();
  const unassignedWorkers: WorkerProfile[] = [];

  for (const w of workers) {
    const match = matchWorkerLocation(w.zone);
    if (!match.subCityId) {
      unassignedWorkers.push(w);
      continue;
    }
    if (match.neighborhoodId) {
      const key = `${match.subCityId}::${match.neighborhoodId}`;
      const list = nbWorkersMap.get(key) || [];
      list.push(w);
      nbWorkersMap.set(key, list);
    } else {
      const list = subOnlyMap.get(match.subCityId) || [];
      list.push(w);
      subOnlyMap.set(match.subCityId, list);
    }
  }

  const subCities: DirectorySubCityGroup[] = ADDIS_ABABA_SUBCITIES.map((subCity) => {
    const neighborhoods: DirectoryNeighborhoodGroup[] = subCity.neighborhoods.map((neighborhood) => {
      const key = `${subCity.id}::${neighborhood.id}`;
      const list = [...(nbWorkersMap.get(key) || [])].sort(
        (a, b) => Number(b.isOnline) - Number(a.isOnline) || a.displayName.localeCompare(b.displayName)
      );
      return {
        neighborhood,
        workers: list,
        onlineCount: list.filter((w) => w.isOnline).length,
      };
    });

    const subCityOnlyWorkers = [...(subOnlyMap.get(subCity.id) || [])].sort(
      (a, b) => Number(b.isOnline) - Number(a.isOnline) || a.displayName.localeCompare(b.displayName)
    );

    const totalWorkers =
      neighborhoods.reduce((sum, g) => sum + g.workers.length, 0) + subCityOnlyWorkers.length;
    const onlineCount =
      neighborhoods.reduce((sum, g) => sum + g.onlineCount, 0) +
      subCityOnlyWorkers.filter((w) => w.isOnline).length;

    return {
      subCity,
      neighborhoods,
      subCityOnlyWorkers,
      totalWorkers,
      onlineCount,
    };
  });

  return {
    subCities,
    unassignedWorkers: [...unassignedWorkers].sort(
      (a, b) => Number(b.isOnline) - Number(a.isOnline) || a.displayName.localeCompare(b.displayName)
    ),
  };
}
