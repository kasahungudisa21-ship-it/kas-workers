import type { Timestamp } from 'firebase/firestore';

export type AppLanguage = 'am' | 'en';

export type WorkDepartment =
  | 'house_rental'
  | 'delivery'
  | 'product_sales'
  | 'apartment'
  | 'condominium'
  | 'land'
  | 'car_sales'
  | 'car_rental';

export const WORK_DEPARTMENTS: WorkDepartment[] = [
  'house_rental',
  'delivery',
  'product_sales',
  'apartment',
  'condominium',
  'land',
  'car_sales',
  'car_rental',
];

export type WorkerRole = WorkDepartment | 'packer' | 'warehouse' | 'driver' | 'assistant';
export type JobCategory = WorkDepartment | 'pickup' | 'packing' | 'loading' | 'other';
export type JobStatus = 'assigned' | 'in_progress' | 'completed' | 'cancelled';
export type WorkLogStatus = 'pending' | 'approved' | 'rejected';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type WorkerApprovalStatus = ApprovalStatus | 'suspended';
export type PaymentMethod = 'telebirr' | 'cbe_birr' | 'bank_transfer' | 'cash';
export type PaymentStatus = 'paid' | 'processing' | 'rejected';

export const WORKER_ROLES: WorkerRole[] = [...WORK_DEPARTMENTS];
export const JOB_CATEGORIES: JobCategory[] = [...WORK_DEPARTMENTS];
export const PAYMENT_METHODS: PaymentMethod[] = ['telebirr', 'cbe_birr', 'bank_transfer', 'cash'];

// Volumetric constraints synchronized with firebase-blueprint.json
export const FIELD_LIMITS = {
  id: 128,
  displayName: 80,
  email: 120,
  phone: 30,
  zone: 80,
  photoURL: 500,
  workerName: 80,
  title: 120,
  description: 500,
  location: 160,
  dueDate: 40,
  workerNote: 400,
  notes: 500,
  adminNote: 300,
  reference: 80,
  periodLabel: 80,
  reason: 300,
  payoutMax: 1000000,
  requestedAmountMax: 500000,
  paymentAmountMax: 5000000,
  quantityMax: 10000,
  hoursMax: 24,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export interface WorkerRegistrationRecord {
  registrationId: string;
  displayName: string;
  email: string;
  phone: string;
  roleLabel: WorkerRole;
  zone: string;
  approvalStatus: ApprovalStatus;
  adminNote: string;
  submittedBy: string;
  submittedByName: string;
  approvedBy: string;
  emailVerified?: boolean;
  emailVerifiedAt?: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WorkerProfile {
  workerId: string;
  displayName: string;
  email: string;
  phone: string;
  roleLabel: WorkerRole;
  zone: string;
  isOnline: boolean;
  photoURL: string;
  registrationId?: string;
  approvalStatus?: WorkerApprovalStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  lastStatusChangeAt: Timestamp | null;
}

export interface JobRecord {
  jobId: string;
  workerId: string;
  workerName: string;
  title: string;
  description: string;
  category: JobCategory;
  location: string;
  payoutEtb: number;
  dueDate: string;
  status: JobStatus;
  workerNote: string;
  approvalStatus?: ApprovalStatus;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  completedAt?: Timestamp | null;
}

export interface WorkLogDetails {
  pickupPoint?: string;
  dropoffPoint?: string;
  packageType?: string;
  tripDistanceKm?: number;
  propertyType?: string;
  bedrooms?: string;
  monthlyRentEtb?: number;
  dealStage?: string;
  floorLevel?: string;
  areaSqm?: number;
  furnishing?: string;
  condoSite?: string;
  blockUnit?: string;
  dealType?: string;
  titleStatus?: string;
  roadAccess?: string;
  plotPriceEtb?: number;
  productCategory?: string;
  customerName?: string;
  saleTotalEtb?: number;
  paymentCollected?: string;
  vehicleModel?: string;
  plateOrCode?: string;
  mileageKm?: number;
  vehiclePriceEtb?: number;
  rentalDays?: number;
  dailyRateEtb?: number;
  withDriver?: string;
}

export interface WorkLogRecord {
  logId: string;
  workerId: string;
  workerName: string;
  jobId: string;
  title: string;
  category: JobCategory;
  quantity: number;
  hoursWorked: number;
  requestedAmountEtb: number;
  location: string;
  notes: string;
  workDate: string;
  status: WorkLogStatus;
  adminNote: string;
  details?: WorkLogDetails;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WorkLogPrefill {
  title?: string;
  category?: JobCategory;
  jobId?: string;
  location?: string;
  requestedAmountEtb?: number;
  notes?: string;
}

export interface PaymentRecord {
  paymentId: string;
  workerId: string;
  workerName: string;
  amountEtb: number;
  method: PaymentMethod;
  reference: string;
  periodLabel: string;
  note: string;
  status: PaymentStatus;
  recordedBy: string;
  recordedByName?: string;
  approvedBy?: string;
  approvedByName?: string;
  rejectionReason?: string;
  editCount?: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PaymentRefRecord {
  refKey: string;
  paymentId: string;
  workerId: string;
  amountEtb: number;
  method: PaymentMethod;
  originalReference: string;
  createdBy: string;
  createdAt: Timestamp | null;
}

export type FinanceAuditAction =
  | 'payment_created'
  | 'payment_edited'
  | 'payment_approved'
  | 'payment_rejected'
  | 'duplicate_blocked';

export interface FinanceAuditLogRecord {
  auditId: string;
  paymentId: string;
  workerId: string;
  workerName: string;
  action: FinanceAuditAction;
  actorId: string;
  actorName: string;
  actorRole: 'admin' | 'finance';
  previousAmountEtb: number;
  newAmountEtb: number;
  method: PaymentMethod;
  reference: string;
  reason: string;
  createdAt: Timestamp | null;
}

export interface OfficeStaffRecord {
  staffId: string;
  displayName: string;
  email: string;
  grantedBy: string;
  createdAt: Timestamp | null;
}

export type OfficeAttendanceStatus = 'checked_in' | 'checked_out';

export interface OfficeAttendanceRecord {
  attendanceId: string;
  staffId: string;
  staffName: string;
  staffEmail: string;
  workDate: string;
  checkInAt: Timestamp | null;
  checkOutAt: Timestamp | null;
  status: OfficeAttendanceStatus;
  note: string;
  managerNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ManagerRecord {
  managerId: string;
  displayName: string;
  email: string;
  grantedBy: string;
  createdAt: Timestamp | null;
}

export interface FinanceStaffRecord {
  financeId: string;
  displayName: string;
  email: string;
  grantedBy: string;
  createdAt: Timestamp | null;
}

export type ManagerNotePriority = 'normal' | 'urgent';
export type ManagerNoteStatus = 'open' | 'acknowledged' | 'resolved';

export interface ManagerNoteRecord {
  noteId: string;
  staffId: string;
  staffName: string;
  department: 'all' | WorkDepartment;
  priority: ManagerNotePriority;
  title: string;
  message: string;
  authorId: string;
  authorName: string;
  status: ManagerNoteStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OfficeNoticeRecord {
  noticeId: string;
  department: 'all' | WorkDepartment;
  title: string;
  message: string;
  authorName: string;
  createdBy: string;
  active: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface KasMarketSettings {
  settingId: 'kasMarket';
  parentAppName: string;
  kasMarketUrl: string;
  embedEnabled: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export type ActiveTab =
  | 'status'
  | 'jobs'
  | 'log'
  | 'payments'
  | 'office'
  | 'manager'
  | 'finance'
  | 'admin';
