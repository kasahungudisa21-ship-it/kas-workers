import {
  Building2,
  Car,
  Home,
  KeyRound,
  LandPlot,
  Landmark,
  ShoppingBag,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import { clampNumber, clampText, formatEtb } from './format';
import {
  WORK_DEPARTMENTS,
  type AppLanguage,
  type JobCategory,
  type JobRecord,
  type PaymentRecord,
  type WorkDepartment,
  type WorkLogDetails,
  type WorkLogRecord,
  type WorkerRole,
} from '../types';

export type DetailKey = keyof WorkLogDetails;

export interface DepartmentFieldOption {
  value: string;
  am: string;
  en: string;
}

export interface DepartmentFieldDef {
  key: DetailKey;
  type: 'text' | 'number' | 'select';
  labelAm: string;
  labelEn: string;
  placeholderAm?: string;
  placeholderEn?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  options?: DepartmentFieldOption[];
}

export interface DepartmentQuickTemplate {
  titleAm: string;
  titleEn: string;
  defaultNotesAm: string;
  defaultNotesEn: string;
}

export interface DepartmentKpi {
  label: string;
  value: string;
  accent?: boolean;
}

export interface DepartmentConfig {
  id: WorkDepartment;
  icon: LucideIcon;
  accentHex: string;
  accentHoverHex: string;
  softBgClass: string;
  textAccentClass: string;
  borderAccentClass: string;
  heroTitleAm: string;
  heroTitleEn: string;
  heroSubtitleAm: string;
  heroSubtitleEn: string;
  logActionAm: string;
  logActionEn: string;
  checklistTitleAm: string;
  checklistTitleEn: string;
  checklistItemsAm: string[];
  checklistItemsEn: string[];
  templates: DepartmentQuickTemplate[];
  fields: DepartmentFieldDef[];
}

export const DEPARTMENT_CONFIGS: Record<WorkDepartment, DepartmentConfig> = {
  delivery: {
    id: 'delivery',
    icon: Truck,
    accentHex: '#0F5132',
    accentHoverHex: '#0B3E26',
    softBgClass: 'bg-[#ECFDF3]',
    textAccentClass: 'text-[#0F5132]',
    borderAccentClass: 'border-[#ABEFC6]',
    heroTitleAm: 'የዴሊቨሪ ዳሽቦርድ',
    heroTitleEn: 'Delivery Workspace',
    heroSubtitleAm: 'መነሻ እና መድረሻ፣ የእቃ ዓይነት፣ ርቀት እና የቀን ማድረስ ቁጥጥር።',
    heroSubtitleEn: 'Track pickups, drop-offs, package types, distance, and daily drops.',
    logActionAm: 'ማድረስ መዝግብ',
    logActionEn: 'Log Delivery',
    checklistTitleAm: 'የዛሬ የዴሊቨሪ ቅደም ተከተል',
    checklistTitleEn: 'Today’s Delivery Routine',
    checklistItemsAm: [
      'እቃውን እና የደንበኛውን ስልክ ቁጥር አረጋግጥ',
      'መነሻ እና መድረሻ መስመርን አቅድ',
      'ርክክብ ሲፈጸም የክፍያ ወይም የፊርማ ማረጋገጫ ያዝ',
    ],
    checklistItemsEn: [
      'Confirm package and customer phone number',
      'Plan pickup and drop-off route',
      'Capture handover confirmation upon delivery',
    ],
    templates: [
      {
        titleAm: 'ፈጣን እቃ ማድረስ',
        titleEn: 'Express order drop',
        defaultNotesAm: 'እቃው በሰዓቱ ለደንበኛው ተሰጥቷል።',
        defaultNotesEn: 'Delivered on time to customer.',
      },
      {
        titleAm: 'ከመጋዘን እቃ መረከብ እና ማድረስ',
        titleEn: 'Warehouse pickup & delivery',
        defaultNotesAm: 'ከመጋዘን ተረክቤ ለተቀባዩ አስረክቤያለሁ።',
        defaultNotesEn: 'Picked up from warehouse and handed over.',
      },
      {
        titleAm: 'በርካታ ትዕዛዞች ዙር',
        titleEn: 'Multi-stop delivery route',
        defaultNotesAm: 'ሁሉም የመስመሩ ትዕዛዞች ተጠናቀዋል።',
        defaultNotesEn: 'Completed all route stops.',
      },
    ],
    fields: [
      {
        key: 'pickupPoint',
        type: 'text',
        labelAm: 'መነሻ ቦታ',
        labelEn: 'Pickup Point',
        placeholderAm: 'ምሳሌ፡ መርካቶ / መጋዘን',
        placeholderEn: 'e.g. Merkato / Warehouse',
        maxLength: 100,
      },
      {
        key: 'dropoffPoint',
        type: 'text',
        labelAm: 'መድረሻ ቦታ',
        labelEn: 'Drop-off Point',
        placeholderAm: 'ምሳሌ፡ ቦሌ ሜዳኒያለም',
        placeholderEn: 'e.g. Bole Medhanialem',
        maxLength: 100,
      },
      {
        key: 'packageType',
        type: 'select',
        labelAm: 'የእቃ ዓይነት',
        labelEn: 'Package Type',
        options: [
          { value: 'small', am: 'ትንሽ እቃ', en: 'Small parcel' },
          { value: 'medium', am: 'መካከለኛ እቃ', en: 'Medium box' },
          { value: 'heavy', am: 'ከባድ እቃ', en: 'Heavy cargo' },
          { value: 'fragile', am: 'ተሰባሪ እቃ', en: 'Fragile' },
          { value: 'document', am: 'ሰነድ', en: 'Document' },
        ],
      },
      {
        key: 'tripDistanceKm',
        type: 'number',
        labelAm: 'ርቀት (ኪ.ሜ)',
        labelEn: 'Distance (km)',
        min: 0,
        max: 5000,
      },
    ],
  },

  house_rental: {
    id: 'house_rental',
    icon: Home,
    accentHex: '#1E40AF',
    accentHoverHex: '#1E3A8A',
    softBgClass: 'bg-[#EFF6FF]',
    textAccentClass: 'text-[#1E40AF]',
    borderAccentClass: 'border-[#BFDBFE]',
    heroTitleAm: 'የቤት ማከራየት ዳሽቦርድ',
    heroTitleEn: 'House Rental Workspace',
    heroSubtitleAm: 'የቤት ዓይነት፣ የመኝታ ክፍሎች፣ ወርሃዊ ኪራይ እና የድርድር ደረጃ መከታተያ።',
    heroSubtitleEn: 'Manage property viewings, bedrooms, monthly rent, and rental closings.',
    logActionAm: 'የቤት ኪራይ ስራ መዝግብ',
    logActionEn: 'Log Rental Activity',
    checklistTitleAm: 'የቤት ማከራየት ሂደት',
    checklistTitleEn: 'Rental Agent Checklist',
    checklistItemsAm: [
      'የቤቱን ፎቶ፣ መኝታ ክፍል እና የውሃ/መብራት ሁኔታ አረጋግጥ',
      'ከባለቤቱ የወርሃዊ ኪራይ እና የኮሚሽን ስምምነት ያዝ',
      'የተከራይ ጉብኝት እና የውል ደረጃን መዝግብ',
    ],
    checklistItemsEn: [
      'Verify photos, rooms, and utilities status',
      'Confirm monthly rent and commission with owner',
      'Log tenant viewing and contract stage',
    ],
    templates: [
      {
        titleAm: 'ለተከራይ ቤት ማሳየት',
        titleEn: 'Client house viewing',
        defaultNotesAm: 'ደንበኛው ቤቱን አይቶ ውሳኔ እየጠበቅን ነው።',
        defaultNotesEn: 'Showed property to prospective tenant.',
      },
      {
        titleAm: 'አዲስ ኪራይ ቤት መመዝገብ',
        titleEn: 'New rental house intake',
        defaultNotesAm: 'የቤቱ መረጃ እና የኪራይ ዋጋ ተረጋግጧል።',
        defaultNotesEn: 'Verified house details and owner asking rent.',
      },
      {
        titleAm: 'የኪራይ ውል መፈጸም',
        titleEn: 'Rental agreement signed',
        defaultNotesAm: 'ውሉ ተፈርሞ ቁልፍ ርክክብ ተዘጋጅቷል።',
        defaultNotesEn: 'Lease finalized and handover scheduled.',
      },
    ],
    fields: [
      {
        key: 'propertyType',
        type: 'select',
        labelAm: 'የቤት ዓይነት',
        labelEn: 'Property Type',
        options: [
          { value: 'villa', am: 'ቪላ', en: 'Villa' },
          { value: 'g_plus', am: 'G+ ቤት', en: 'G+ House' },
          { value: 'compound', am: 'ግቢ ቤት', en: 'Compound house' },
          { value: 'service', am: 'ሰርቪስ', en: 'Service quarter' },
          { value: 'commercial', am: 'የንግድ ቤት', en: 'Commercial' },
        ],
      },
      {
        key: 'bedrooms',
        type: 'text',
        labelAm: 'መኝታ ክፍል',
        labelEn: 'Bedrooms',
        placeholderAm: 'ምሳሌ፡ 3 መኝታ',
        placeholderEn: 'e.g. 3 BR',
        maxLength: 30,
      },
      {
        key: 'monthlyRentEtb',
        type: 'number',
        labelAm: 'ወርሃዊ ኪራይ (ብር)',
        labelEn: 'Monthly Rent (ETB)',
        min: 0,
        max: 10000000,
      },
      {
        key: 'dealStage',
        type: 'select',
        labelAm: 'የስራ ደረጃ',
        labelEn: 'Deal Stage',
        options: [
          { value: 'listing', am: 'ምዝገባ', en: 'Listing' },
          { value: 'viewing', am: 'ማሳየት', en: 'Viewing' },
          { value: 'negotiation', am: 'ድርድር', en: 'Negotiation' },
          { value: 'signed', am: 'ውል ተፈርሟል', en: 'Signed' },
        ],
      },
    ],
  },

  apartment: {
    id: 'apartment',
    icon: Building2,
    accentHex: '#0F766E',
    accentHoverHex: '#115E59',
    softBgClass: 'bg-[#F0FDFA]',
    textAccentClass: 'text-[#0F766E]',
    borderAccentClass: 'border-[#99F6E4]',
    heroTitleAm: 'የአፓርትመንት ዳሽቦርድ',
    heroTitleEn: 'Apartment Workspace',
    heroSubtitleAm: 'ፎቅ፣ የቤት ስፋት (ካ.ሜ)፣ መኝታ ክፍሎች እና የእቃ መሟላት ሁኔታ።',
    heroSubtitleEn: 'Track floor levels, floor area (m²), bedrooms, and furnishing status.',
    logActionAm: 'የአፓርትመንት ስራ መዝግብ',
    logActionEn: 'Log Apartment Work',
    checklistTitleAm: 'የአፓርትመንት ቁጥጥር',
    checklistTitleEn: 'Apartment Field Steps',
    checklistItemsAm: [
      'ሊፍት፣ ፓርኪንግ እና ጀነሬተር መኖሩን አረጋግጥ',
      'ትክክለኛ ካሬ ሜትር እና ፎቅ ቁጥር መዝግብ',
      'የተሟላ/ባዶ ሁኔታን እና ዋጋን አዘምን',
    ],
    checklistItemsEn: [
      'Confirm elevator, parking, and backup generator',
      'Verify exact floor level and area (m²)',
      'Update furnishing status and asking price',
    ],
    templates: [
      {
        titleAm: 'የአፓርትመንት ጉብኝት',
        titleEn: 'Apartment tour',
        defaultNotesAm: 'ለደንበኛ አፓርትመንቱን አሳይቻለሁ።',
        defaultNotesEn: 'Conducted client apartment tour.',
      },
      {
        titleAm: 'አዲስ አፓርትመንት መረከብ',
        titleEn: 'New apartment listing',
        defaultNotesAm: 'ፎቅ፣ ስፋት እና ዋጋ ተረጋግጧል።',
        defaultNotesEn: 'Documented floor, area, and price.',
      },
      {
        titleAm: 'የአፓርትመንት ሽያጭ/ኪራይ መዝጋት',
        titleEn: 'Close apartment deal',
        defaultNotesAm: 'የመጨረሻ ስምምነት ተደርሷል።',
        defaultNotesEn: 'Completed final client agreement.',
      },
    ],
    fields: [
      {
        key: 'floorLevel',
        type: 'text',
        labelAm: 'ፎቅ',
        labelEn: 'Floor Level',
        placeholderAm: 'ምሳሌ፡ 4ኛ ፎቅ',
        placeholderEn: 'e.g. 4th floor',
        maxLength: 30,
      },
      {
        key: 'areaSqm',
        type: 'number',
        labelAm: 'ስፋት (ካ.ሜ)',
        labelEn: 'Area (m²)',
        min: 0,
        max: 1000000,
      },
      {
        key: 'bedrooms',
        type: 'text',
        labelAm: 'መኝታ ክፍል',
        labelEn: 'Bedrooms',
        placeholderAm: 'ምሳሌ፡ 2 መኝታ',
        placeholderEn: 'e.g. 2 BR',
        maxLength: 30,
      },
      {
        key: 'furnishing',
        type: 'select',
        labelAm: 'የእቃ ሁኔታ',
        labelEn: 'Furnishing',
        options: [
          { value: 'furnished', am: 'የተሟላ እቃ', en: 'Furnished' },
          { value: 'semi', am: 'በከፊል የተሟላ', en: 'Semi-furnished' },
          { value: 'unfurnished', am: 'ባዶ', en: 'Unfurnished' },
        ],
      },
    ],
  },

  condominium: {
    id: 'condominium',
    icon: Landmark,
    accentHex: '#3730A3',
    accentHoverHex: '#312E81',
    softBgClass: 'bg-[#EEF2FF]',
    textAccentClass: 'text-[#3730A3]',
    borderAccentClass: 'border-[#C7D2FE]',
    heroTitleAm: 'የኮንዶሚኒየም ዳሽቦርድ',
    heroTitleEn: 'Condominium Workspace',
    heroSubtitleAm: 'ሳይት፣ ብሎክ/ቤት ቁጥር፣ የቤት አይነት እና የሽያጭ ወይም የኪራይ ሂደት።',
    heroSubtitleEn: 'Track condo sites, block/unit numbers, unit types, and sale or rent deals.',
    logActionAm: 'የኮንዶሚኒየም ስራ መዝግብ',
    logActionEn: 'Log Condo Activity',
    checklistTitleAm: 'የኮንዶሚኒየም ስራ ዝርዝር',
    checklistTitleEn: 'Condo Agent Checklist',
    checklistItemsAm: [
      'የሳይት ስም፣ ብሎክ እና የቤት ቁጥር አረጋግጥ',
      'የሊብሬ/የባንክ እዳ ሁኔታን ጠይቅ',
      'ሽያጭ ወይም ኪራይ መሆኑን በትክክል መዝግብ',
    ],
    checklistItemsEn: [
      'Verify site name, block, and unit number',
      'Confirm deed/bank balance status',
      'Log clearly whether sale or rental',
    ],
    templates: [
      {
        titleAm: 'የኮንዶሚኒየም ቤት ማሳየት',
        titleEn: 'Condo unit viewing',
        defaultNotesAm: 'የቤቱ ሁኔታ እና የሳይት መረጃ ለደንበኛ ተገልጿል።',
        defaultNotesEn: 'Unit and site details shared with client.',
      },
      {
        titleAm: 'የባለቤትነትና ሰነድ ማጣራት',
        titleEn: 'Deed & bank check',
        defaultNotesAm: 'ሰነድ እና የባንክ ቀሪ እዳ ተረጋግጧል።',
        defaultNotesEn: 'Checked ownership deed and bank balance.',
      },
      {
        titleAm: 'የውል/ስም ማዛወር ሂደት',
        titleEn: 'Contract / transfer step',
        defaultNotesAm: 'የማስረከቢያ ቀጠሮ እና ሰነድ ተዘጋጅቷል።',
        defaultNotesEn: 'Prepared transfer documentation.',
      },
    ],
    fields: [
      {
        key: 'condoSite',
        type: 'text',
        labelAm: 'ሳይት',
        labelEn: 'Condo Site',
        placeholderAm: 'ምሳሌ፡ ቦሌ አራብሳ / የካ አባዶ',
        placeholderEn: 'e.g. Bole Arabsa / Jemo',
        maxLength: 80,
      },
      {
        key: 'blockUnit',
        type: 'text',
        labelAm: 'ብሎክ / ቤት ቁ.',
        labelEn: 'Block / Unit',
        placeholderAm: 'ምሳሌ፡ B-12 / #304',
        placeholderEn: 'e.g. B-12 / #304',
        maxLength: 60,
      },
      {
        key: 'bedrooms',
        type: 'select',
        labelAm: 'የቤት አይነት',
        labelEn: 'Unit Type',
        options: [
          { value: 'studio', am: 'ስቱዲዮ', en: 'Studio' },
          { value: '1br', am: '1 መኝታ', en: '1 BR' },
          { value: '2br', am: '2 መኝታ', en: '2 BR' },
          { value: '3br', am: '3 መኝታ', en: '3 BR' },
        ],
      },
      {
        key: 'dealType',
        type: 'select',
        labelAm: 'ዓይነት',
        labelEn: 'Deal Type',
        options: [
          { value: 'sale', am: 'ሽያጭ', en: 'Sale' },
          { value: 'rent', am: 'ኪራይ', en: 'Rent' },
        ],
      },
    ],
  },

  land: {
    id: 'land',
    icon: LandPlot,
    accentHex: '#3F6212',
    accentHoverHex: '#365314',
    softBgClass: 'bg-[#F7FEE7]',
    textAccentClass: 'text-[#3F6212]',
    borderAccentClass: 'border-[#D9F99D]',
    heroTitleAm: 'የመሬት ዳሽቦርድ',
    heroTitleEn: 'Land Brokerage Workspace',
    heroSubtitleAm: 'ስፋት (ካ.ሜ)፣ የካርታ ሁኔታ፣ የመንገድ መዳረሻ እና የቦታ ዋጋ መከታተያ።',
    heroSubtitleEn: 'Track plot size (m²), title deed status, road access, and plot valuation.',
    logActionAm: 'የመሬት ስራ መዝግብ',
    logActionEn: 'Log Land Inspection',
    checklistTitleAm: 'የመሬት ማረጋገጫ ሂደት',
    checklistTitleEn: 'Land Verification Checklist',
    checklistItemsAm: [
      'ዲጂታል ካርታ ወይም የይዞታ ሰነድ አረጋግጥ',
      'ትክክለኛ ካሬ ሜትር እና ድንበር ላይ ተገኝተህ እይ',
      'የመንገድ መዳረሻ እና አካባቢ ዋጋን መዝግብ',
    ],
    checklistItemsEn: [
      'Verify digital map or title deed documents',
      'Inspect physical boundaries and plot area',
      'Record road access and asking valuation',
    ],
    templates: [
      {
        titleAm: 'ቦታና ድንበር መመርመር',
        titleEn: 'Plot site inspection',
        defaultNotesAm: 'የቦታው ስፋት እና ድንበር በአካል ታይቷል።',
        defaultNotesEn: 'Verified plot boundaries on site.',
      },
      {
        titleAm: 'ለገዢ ቦታ ማሳየት',
        titleEn: 'Buyer plot visit',
        defaultNotesAm: 'ከገዢው ጋር ቦታው እና መንገዱ ታይቷል።',
        defaultNotesEn: 'Visited plot with prospective buyer.',
      },
      {
        titleAm: 'የካርታና ሰነድ ማጣራት',
        titleEn: 'Title deed verification',
        defaultNotesAm: 'የካርታ ሁኔታ በክፍለ ከተማ ተጣርቷል።',
        defaultNotesEn: 'Reviewed title status documentation.',
      },
    ],
    fields: [
      {
        key: 'areaSqm',
        type: 'number',
        labelAm: 'ስፋት (ካ.ሜ)',
        labelEn: 'Plot Size (m²)',
        min: 0,
        max: 1000000,
      },
      {
        key: 'titleStatus',
        type: 'select',
        labelAm: 'የካርታ ሁኔታ',
        labelEn: 'Title Status',
        options: [
          { value: 'digital_map', am: 'ዲጂታል ካርታ', en: 'Digital map' },
          { value: 'title_deed', am: 'ነባር ካርታ', en: 'Title deed' },
          { value: 'lease', am: 'ሊዝ', en: 'Leasehold' },
          { value: 'pending', am: 'በሂደት ላይ', en: 'Pending' },
        ],
      },
      {
        key: 'roadAccess',
        type: 'select',
        labelAm: 'የመንገድ ሁኔታ',
        labelEn: 'Road Access',
        options: [
          { value: 'asphalt', am: 'አስፋልት', en: 'Asphalt' },
          { value: 'cobble', am: 'ኮብልስቶን', en: 'Cobblestone' },
          { value: 'gravel', am: 'ጠጠር መንገድ', en: 'Gravel' },
        ],
      },
      {
        key: 'plotPriceEtb',
        type: 'number',
        labelAm: 'የቦታ ዋጋ (ብር)',
        labelEn: 'Plot Price (ETB)',
        min: 0,
        max: 500000000,
      },
    ],
  },

  product_sales: {
    id: 'product_sales',
    icon: ShoppingBag,
    accentHex: '#9A3412',
    accentHoverHex: '#7C2D12',
    softBgClass: 'bg-[#FFF7ED]',
    textAccentClass: 'text-[#9A3412]',
    borderAccentClass: 'border-[#FED7AA]',
    heroTitleAm: 'የእቃ ሽያጭ ዳሽቦርድ',
    heroTitleEn: 'Product Sales Workspace',
    heroSubtitleAm: 'የተሸጡ እቃዎች፣ የደንበኛ መረጃ፣ ጠቅላላ ሽያጭ እና የክፍያ ስብሰባ።',
    heroSubtitleEn: 'Track goods sold, customer names, order totals, and payment collection.',
    logActionAm: 'ሽያጭ መዝግብ',
    logActionEn: 'Log Sale',
    checklistTitleAm: 'የሽያጭ ስራ ቅደም ተከተል',
    checklistTitleEn: 'Daily Sales Checklist',
    checklistItemsAm: [
      'የእቃውን ስቶክ እና ዋጋ ከሽያጭ በፊት አረጋግጥ',
      'የገዢውን ስም እና ጠቅላላ ሽያጭ መጠን መዝግብ',
      'ክፍያው ሙሉ/ከፊል መሆኑን እና ደረሰኝ ያረጋግጥ',
    ],
    checklistItemsEn: [
      'Verify stock availability and unit pricing',
      'Record customer name and total sale value',
      'Confirm payment collection status and receipt',
    ],
    templates: [
      {
        titleAm: 'የችርቻሮ እቃ ሽያጭ',
        titleEn: 'Retail item sale',
        defaultNotesAm: 'እቃው ተሸጦ ክፍያ ተሰብስቧል።',
        defaultNotesEn: 'Sold items and collected payment.',
      },
      {
        titleAm: 'የጅምላ ትዕዛዝ ሽያጭ',
        titleEn: 'Bulk order sale',
        defaultNotesAm: 'የጅምላ ትዕዛዝ ተዘጋጅቶ ተሰርቷል።',
        defaultNotesEn: 'Processed bulk customer order.',
      },
      {
        titleAm: 'የደንበኛ ክትትልና ሽያጭ',
        titleEn: 'Follow-up sale closing',
        defaultNotesAm: 'የደንበኛ ክትትል ተጠናቆ ሽያጭ ተመዝግቧል።',
        defaultNotesEn: 'Closed sale after customer follow-up.',
      },
    ],
    fields: [
      {
        key: 'productCategory',
        type: 'text',
        labelAm: 'የእቃ ምድብ',
        labelEn: 'Product Type',
        placeholderAm: 'ምሳሌ፡ ኤሌክትሮኒክስ / ልብስ',
        placeholderEn: 'e.g. Electronics / Apparel',
        maxLength: 80,
      },
      {
        key: 'customerName',
        type: 'text',
        labelAm: 'የገዢ ስም',
        labelEn: 'Customer Name',
        placeholderAm: 'የደንበኛ ስም',
        placeholderEn: 'Buyer name',
        maxLength: 80,
      },
      {
        key: 'saleTotalEtb',
        type: 'number',
        labelAm: 'ጠቅላላ ሽያጭ (ብር)',
        labelEn: 'Sale Total (ETB)',
        min: 0,
        max: 50000000,
      },
      {
        key: 'paymentCollected',
        type: 'select',
        labelAm: 'የክፍያ ሁኔታ',
        labelEn: 'Payment Status',
        options: [
          { value: 'paid', am: 'ሙሉ ተከፍሏል', en: 'Paid in full' },
          { value: 'partial', am: 'ከፊል ተከፍሏል', en: 'Partial' },
          { value: 'credit', am: 'ዱቤ / በቀጠሮ', en: 'Pending / Credit' },
        ],
      },
    ],
  },

  car_sales: {
    id: 'car_sales',
    icon: Car,
    accentHex: '#1E293B',
    accentHoverHex: '#0F172A',
    softBgClass: 'bg-[#F8FAFC]',
    textAccentClass: 'text-[#1E293B]',
    borderAccentClass: 'border-[#CBD5E1]',
    heroTitleAm: 'የመኪና ሽያጭ ዳሽቦርድ',
    heroTitleEn: 'Car Sales Workspace',
    heroSubtitleAm: 'ሞዴል፣ ሰሌዳ/ኮድ፣ ኪ.ሜ ጉዞ እና የሽያጭ ዋጋ መቆጣጠሪያ።',
    heroSubtitleEn: 'Manage vehicle models, plate codes, mileage, and sale negotiations.',
    logActionAm: 'የመኪና ሽያጭ ስራ መዝግብ',
    logActionEn: 'Log Vehicle Sale',
    checklistTitleAm: 'የመኪና ሽያጭ ሂደት',
    checklistTitleEn: 'Vehicle Sales Checklist',
    checklistItemsAm: [
      'ሊብሬ፣ ኢንሹራንስ እና የሞተር/ቦዲ ሁኔታን አረጋግጥ',
      'ሰሌዳ ኮድ እና ትክክለኛ ኪ.ሜ ጉዞ መዝግብ',
      'ሙከራ ጉዞ እና የገዢ ዋጋ ስምምነትን ጻፍ',
    ],
    checklistItemsEn: [
      'Verify ownership book, insurance, and body state',
      'Record plate code and odometer mileage',
      'Log test drive outcome and buyer offer',
    ],
    templates: [
      {
        titleAm: 'ለገዢ መኪና ማሳየት',
        titleEn: 'Vehicle viewing & test drive',
        defaultNotesAm: 'መኪናው ታይቶ እና ተፈትሾ ዋጋ ተነጋግረናል።',
        defaultNotesEn: 'Completed viewing and test drive.',
      },
      {
        titleAm: 'አዲስ መኪና መመዝገብ',
        titleEn: 'New vehicle listing',
        defaultNotesAm: 'ሞዴል፣ ኪ.ሜ እና ሰነድ ተረጋግጧል።',
        defaultNotesEn: 'Captured model, mileage, and papers.',
      },
      {
        titleAm: 'የመኪና ሽያጭ ውል መዝጋት',
        titleEn: 'Vehicle sale closing',
        defaultNotesAm: 'የሽያጭ ውል እና ሊብሬ ማዛወር ተዘጋጅቷል።',
        defaultNotesEn: 'Prepared sales contract and title transfer.',
      },
    ],
    fields: [
      {
        key: 'vehicleModel',
        type: 'text',
        labelAm: 'ሞዴል እና ዓመት',
        labelEn: 'Make, Model & Year',
        placeholderAm: 'ምሳሌ፡ Toyota Corolla 2020',
        placeholderEn: 'e.g. Toyota Corolla 2020',
        maxLength: 80,
      },
      {
        key: 'plateOrCode',
        type: 'text',
        labelAm: 'ሰሌዳ / ኮድ',
        labelEn: 'Plate / Code',
        placeholderAm: 'ምሳሌ፡ ኮድ 2 - A12345',
        placeholderEn: 'e.g. Code 2 - A12345',
        maxLength: 40,
      },
      {
        key: 'mileageKm',
        type: 'number',
        labelAm: 'ኪ.ሜ ጉዞ',
        labelEn: 'Mileage (km)',
        min: 0,
        max: 2000000,
      },
      {
        key: 'vehiclePriceEtb',
        type: 'number',
        labelAm: 'የሽያጭ ዋጋ (ብር)',
        labelEn: 'Sale Price (ETB)',
        min: 0,
        max: 500000000,
      },
    ],
  },

  car_rental: {
    id: 'car_rental',
    icon: KeyRound,
    accentHex: '#9F1239',
    accentHoverHex: '#881337',
    softBgClass: 'bg-[#FFF1F2]',
    textAccentClass: 'text-[#9F1239]',
    borderAccentClass: 'border-[#FECDD3]',
    heroTitleAm: 'የመኪና ማከራየት ዳሽቦርድ',
    heroTitleEn: 'Car Rental Workspace',
    heroSubtitleAm: 'የኪራይ ቀናት፣ የቀን ዋጋ፣ ከሹፌር ጋር/ያለ ሹፌር እና ርክክብ መከታተያ።',
    heroSubtitleEn: 'Track vehicle handovers, rental days, daily rates, and driver options.',
    logActionAm: 'የመኪና ኪራይ መዝግብ',
    logActionEn: 'Log Car Rental',
    checklistTitleAm: 'የመኪና ኪራይ ርክክብ',
    checklistTitleEn: 'Car Rental Handover',
    checklistItemsAm: [
      'መኪናውን ከመስጠት በፊት ነዳጅና ቦዲ ሁኔታን አረጋግጥ',
      'የተከራይ መታወቂያ፣ መንጃ ፍቃድ እና ውል ያዝ',
      'የኪራይ ቀናት ብዛት እና የቀን ዋጋን በትክክል መዝግብ',
    ],
    checklistItemsEn: [
      'Inspect fuel level and body condition before handover',
      'Confirm renter ID, license, and signed contract',
      'Record exact rental days and daily rate',
    ],
    templates: [
      {
        titleAm: 'ለተከራይ መኪና ማስረከብ',
        titleEn: 'Vehicle rental dispatch',
        defaultNotesAm: 'መኪናው በጥሩ ሁኔታ ለተከራዩ ተሰጥቷል።',
        defaultNotesEn: 'Handed over vehicle in checked condition.',
      },
      {
        titleAm: 'የኪራይ መኪና መመለስ',
        titleEn: 'Vehicle return check',
        defaultNotesAm: 'መኪናው ተመልሶ ሁኔታው እና ነዳጁ ተፈትሿል።',
        defaultNotesEn: 'Returned vehicle inspected and logged.',
      },
      {
        titleAm: 'የኪራይ ውል ማራዘም',
        titleEn: 'Rental extension',
        defaultNotesAm: 'የኪራይ ቀናት ተራዝመው ዋጋው ተስማምቷል።',
        defaultNotesEn: 'Extended rental period and updated rate.',
      },
    ],
    fields: [
      {
        key: 'vehicleModel',
        type: 'text',
        labelAm: 'የመኪና ሞዴል',
        labelEn: 'Vehicle Model',
        placeholderAm: 'ምሳሌ፡ Hyundai Tucson',
        placeholderEn: 'e.g. Hyundai Tucson',
        maxLength: 80,
      },
      {
        key: 'rentalDays',
        type: 'number',
        labelAm: 'የኪራይ ቀናት',
        labelEn: 'Rental Days',
        min: 0,
        max: 3650,
      },
      {
        key: 'dailyRateEtb',
        type: 'number',
        labelAm: 'የቀን ዋጋ (ብር)',
        labelEn: 'Daily Rate (ETB)',
        min: 0,
        max: 500000,
      },
      {
        key: 'withDriver',
        type: 'select',
        labelAm: 'አገልግሎት',
        labelEn: 'Driver Option',
        options: [
          { value: 'with_driver', am: 'ከሹፌር ጋር', en: 'With driver' },
          { value: 'self_drive', am: 'ያለ ሹፌር', en: 'Self drive' },
        ],
      },
    ],
  },
};

export function resolveDepartment(roleOrCategory?: WorkerRole | JobCategory | string): WorkDepartment {
  if (roleOrCategory && WORK_DEPARTMENTS.includes(roleOrCategory as WorkDepartment)) {
    return roleOrCategory as WorkDepartment;
  }
  return 'delivery';
}

export function sanitizeWorkLogDetails(
  category: JobCategory,
  raw: Record<string, string>
): WorkLogDetails {
  const dept = resolveDepartment(category);
  const schema = DEPARTMENT_CONFIGS[dept].fields;
  const result: WorkLogDetails = {};

  for (const field of schema) {
    const val = raw[field.key];
    if (val === undefined || val === null || val.trim() === '') continue;

    if (field.type === 'number') {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) {
        (result as Record<string, string | number>)[field.key] = clampNumber(
          parsed,
          field.min ?? 0,
          field.max ?? 1000000
        );
      }
    } else {
      const maxLen = field.maxLength ?? 80;
      (result as Record<string, string | number>)[field.key] = clampText(val, maxLen);
    }
  }

  return result;
}

export function formatDetailEntries(
  category: JobCategory,
  details: WorkLogDetails | undefined,
  lang: AppLanguage
): string[] {
  if (!details) return [];
  const dept = resolveDepartment(category);
  const schema = DEPARTMENT_CONFIGS[dept].fields;
  const parts: string[] = [];

  for (const field of schema) {
    const val = details[field.key];
    if (val === undefined || val === null || val === '') continue;
    const label = lang === 'am' ? field.labelAm : field.labelEn;

    if (field.type === 'select' && field.options) {
      const opt = field.options.find((o) => o.value === String(val));
      parts.push(`${label}: ${opt ? (lang === 'am' ? opt.am : opt.en) : val}`);
    } else if (
      field.key === 'monthlyRentEtb' ||
      field.key === 'plotPriceEtb' ||
      field.key === 'saleTotalEtb' ||
      field.key === 'vehiclePriceEtb' ||
      field.key === 'dailyRateEtb'
    ) {
      parts.push(`${label}: ${formatEtb(Number(val), lang)}`);
    } else if (field.key === 'tripDistanceKm' || field.key === 'mileageKm') {
      parts.push(`${label}: ${Number(val).toLocaleString()} km`);
    } else if (field.key === 'areaSqm') {
      parts.push(`${label}: ${Number(val).toLocaleString()} m²`);
    } else {
      parts.push(`${label}: ${String(val)}`);
    }
  }

  return parts;
}

export function computeDepartmentKpis(
  dept: WorkDepartment,
  jobs: JobRecord[],
  logs: WorkLogRecord[],
  payments: PaymentRecord[],
  lang: AppLanguage,
  includeMoney = true
): DepartmentKpi[] {
  const deptJobs = jobs.filter((j) => resolveDepartment(j.category) === dept);
  const deptLogs = logs.filter((l) => resolveDepartment(l.category) === dept);
  const activeJobs = deptJobs.filter((j) => j.status === 'assigned' || j.status === 'in_progress').length;
  const pendingLogs = deptLogs.filter((l) => l.status === 'pending').length;
  const totalPaid = includeMoney
    ? payments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amountEtb, 0)
    : 0;
  const totalQty = deptLogs.reduce((sum, l) => sum + (l.quantity || 0), 0);
  const completedJobs = deptJobs.filter((j) => j.status === 'completed').length;

  const fourthKpi: DepartmentKpi = includeMoney
    ? {
        label:
          dept === 'house_rental' ||
          dept === 'apartment' ||
          dept === 'condominium' ||
          dept === 'land' ||
          dept === 'car_sales'
            ? lang === 'am'
              ? 'የተከፈለ ኮሚሽን'
              : 'Paid Commission'
            : lang === 'am'
              ? 'የተከፈለ'
              : 'Total Paid',
        value: formatEtb(totalPaid, lang),
        accent: true,
      }
    : {
        label: lang === 'am' ? 'የተጠናቀቁ ስራዎች' : 'Completed Jobs',
        value: String(completedJobs),
        accent: true,
      };

  switch (dept) {
    case 'delivery': {
      const totalKm = deptLogs.reduce((sum, l) => sum + (l.details?.tripDistanceKm || 0), 0);
      return [
        { label: lang === 'am' ? 'ጠቅላላ ማድረስ' : 'Total Drops', value: String(totalQty) },
        { label: lang === 'am' ? 'ጠቅላላ ርቀት' : 'Total Distance', value: `${totalKm.toLocaleString()} km` },
        { label: lang === 'am' ? 'ንቁ ትዕዛዞች' : 'Active Deliveries', value: String(activeJobs) },
        fourthKpi,
      ];
    }
    case 'house_rental': {
      const signedCount = deptLogs.filter((l) => l.details?.dealStage === 'signed').length;
      return [
        { label: lang === 'am' ? 'የታዩ ቤቶች' : 'Houses Handled', value: String(totalQty) },
        { label: lang === 'am' ? 'የተፈረሙ ውሎች' : 'Signed Leases', value: String(signedCount) },
        { label: lang === 'am' ? 'ግምገማ የሚጠብቁ' : 'Pending Review', value: String(pendingLogs) },
        fourthKpi,
      ];
    }
    case 'apartment': {
      const totalArea = deptLogs.reduce((sum, l) => sum + (l.details?.areaSqm || 0), 0);
      return [
        { label: lang === 'am' ? 'አፓርትመንቶች' : 'Units Handled', value: String(totalQty) },
        { label: lang === 'am' ? 'ጠቅላላ ስፋት' : 'Logged Area', value: `${totalArea.toLocaleString()} m²` },
        { label: lang === 'am' ? 'ንቁ ስራዎች' : 'Active Tasks', value: String(activeJobs) },
        fourthKpi,
      ];
    }
    case 'condominium': {
      const salesCount = deptLogs.filter((l) => l.details?.dealType === 'sale').length;
      return [
        { label: lang === 'am' ? 'ኮንዶሚኒየም ቤቶች' : 'Units Logged', value: String(totalQty) },
        { label: lang === 'am' ? 'የሽያጭ ሂደቶች' : 'Sale Deals', value: String(salesCount) },
        { label: lang === 'am' ? 'ግምገማ የሚጠብቁ' : 'Pending Review', value: String(pendingLogs) },
        fourthKpi,
      ];
    }
    case 'land': {
      const totalSqm = deptLogs.reduce((sum, l) => sum + (l.details?.areaSqm || 0), 0);
      return [
        { label: lang === 'am' ? 'የተመረመሩ ቦታዎች' : 'Plots Handled', value: String(totalQty) },
        { label: lang === 'am' ? 'ጠቅላላ ስፋት' : 'Total Plot Area', value: `${totalSqm.toLocaleString()} m²` },
        { label: lang === 'am' ? 'ግምገማ የሚጠብቁ' : 'Pending Review', value: String(pendingLogs) },
        fourthKpi,
      ];
    }
    case 'product_sales': {
      const totalSalesEtb = deptLogs.reduce((sum, l) => sum + (l.details?.saleTotalEtb || 0), 0);
      return [
        { label: lang === 'am' ? 'የተሸጡ እቃዎች' : 'Units Sold', value: String(totalQty) },
        includeMoney
          ? { label: lang === 'am' ? 'ጠቅላላ ሽያጭ' : 'Sales Volume', value: formatEtb(totalSalesEtb, lang) }
          : { label: lang === 'am' ? 'ንቁ ስራዎች' : 'Active Tasks', value: String(activeJobs) },
        { label: lang === 'am' ? 'ግምገማ የሚጠብቁ' : 'Pending Review', value: String(pendingLogs) },
        fourthKpi,
      ];
    }
    case 'car_sales': {
      const totalDealsValue = deptLogs.reduce(
        (sum, l) => sum + (l.details?.vehiclePriceEtb || 0),
        0
      );
      return [
        { label: lang === 'am' ? 'መኪናዎች' : 'Vehicles Handled', value: String(totalQty) },
        includeMoney
          ? { label: lang === 'am' ? 'የዋጋ ድምር' : 'Listed Volume', value: formatEtb(totalDealsValue, lang) }
          : { label: lang === 'am' ? 'ግምገማ የሚጠብቁ' : 'Pending Review', value: String(pendingLogs) },
        { label: lang === 'am' ? 'ንቁ ስራዎች' : 'Active Deals', value: String(activeJobs) },
        fourthKpi,
      ];
    }
    case 'car_rental': {
      const totalDays = deptLogs.reduce((sum, l) => sum + (l.details?.rentalDays || 0), 0);
      return [
        { label: lang === 'am' ? 'የኪራይ ስራዎች' : 'Rentals Handled', value: String(totalQty) },
        { label: lang === 'am' ? 'ጠቅላላ ቀናት' : 'Rental Days', value: `${totalDays}` },
        { label: lang === 'am' ? 'ግምገማ የሚጠብቁ' : 'Pending Review', value: String(pendingLogs) },
        fourthKpi,
      ];
    }
  }
}
