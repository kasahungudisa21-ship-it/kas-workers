import type {
  AppLanguage,
  JobCategory,
  JobStatus,
  PaymentMethod,
  PaymentStatus,
  WorkLogStatus,
  WorkerRole,
} from './types';

export interface Translations {
  appName: string;
  tagline: string;
  signInTitle: string;
  signInSubtitle: string;
  signInWithGoogle: string;
  signingIn: string;
  signOut: string;
  authOnlyNotice: string;
  tabs: {
    status: string;
    jobs: string;
    log: string;
    payments: string;
    office: string;
    admin: string;
  };
  online: string;
  offline: string;
  onlineDesc: string;
  offlineDesc: string;
  switchToOnline: string;
  switchToOffline: string;
  lastUpdated: string;
  updatingStatus: string;
  todaySummary: string;
  assignedJobsCount: string;
  inProgressCount: string;
  pendingLogsCount: string;
  totalPaidLabel: string;
  approvedBalanceLabel: string;
  quickActions: string;
  logNewWork: string;
  viewAssignedJobs: string;
  viewPayments: string;
  editProfile: string;
  profileTitle: string;
  profileSubtitle: string;
  fullName: string;
  phoneNumber: string;
  roleLabel: string;
  workZone: string;
  save: string;
  saving: string;
  cancel: string;
  delete: string;
  close: string;
  edit: string;
  all: string;
  noJobsTitle: string;
  noJobsDesc: string;
  startJob: string;
  completeJob: string;
  saveNote: string;
  workerNotePlaceholder: string;
  workerNoteLabel: string;
  dueLabel: string;
  agreedPay: string;
  noLogsTitle: string;
  noLogsDesc: string;
  submitLog: string;
  submitting: string;
  logFormTitle: string;
  editLogTitle: string;
  taskTitle: string;
  taskTitlePlaceholder: string;
  category: string;
  linkedJobOptional: string;
  noLinkedJob: string;
  quantity: string;
  hoursWorked: string;
  requestedAmount: string;
  location: string;
  locationPlaceholder: string;
  workDate: string;
  notes: string;
  notesPlaceholder: string;
  adminNoteLabel: string;
  logSaved: string;
  logDeleted: string;
  noPaymentsTitle: string;
  noPaymentsDesc: string;
  totalReceived: string;
  processingPayments: string;
  approvedUnpaidEstimate: string;
  reference: string;
  method: string;
  period: string;
  date: string;
  recentJobs: string;
  recentLogs: string;
  adminPanelTitle: string;
  adminSubtabs: {
    workers: string;
    jobs: string;
    logs: string;
    payments: string;
  };
  onlineWorkers: string;
  totalWorkers: string;
  pendingApprovals: string;
  assignJob: string;
  assignNewJob: string;
  selectWorker: string;
  jobTitle: string;
  jobDescription: string;
  payoutAmount: string;
  dueDate: string;
  approve: string;
  reject: string;
  recordPayment: string;
  recordNewPayment: string;
  paymentAmount: string;
  paymentReference: string;
  paymentPeriod: string;
  paymentStatus: string;
  paymentNote: string;
  cancelJob: string;
  adminFeedbackOptional: string;
  noWorkersYet: string;
  noWorkersDesc: string;
  confirmDelete: string;
  syncLive: string;
  offlineWarning: string;
  errorTitle: string;
  errorRetry: string;
  quotaExceededMsg: string;
  openQuotaLink: string;
  allDepartments: string;
  departmentFilterLabel: string;
  approvalStatuses: Record<'pending' | 'approved' | 'rejected' | 'suspended', string>;
  adminOnlyProfileNote: string;
  viewProfile: string;
  pendingGateTitle: string;
  pendingGateUnregistered: string;
  pendingGatePending: string;
  pendingGateRejected: string;
  pendingGateSuspended: string;
  signedInAs: string;
  submitForAdminApproval: string;
  adminApprovesFinal: string;
  registerWorkerTitle: string;
  registerWorkerEmail: string;
  registerWorkerBtn: string;
  publishNotice: string;
  hideNotice: string;
  draftNotice: string;
  publishedNotice: string;
  suspendWorker: string;
  activateWorker: string;
  roles: Record<WorkerRole, string>;
  categories: Record<JobCategory, string>;
  jobStatuses: Record<JobStatus, string>;
  logStatuses: Record<WorkLogStatus, string>;
  paymentMethods: Record<PaymentMethod, string>;
  paymentStatuses: Record<PaymentStatus, string>;
}

const am: Translations = {
  appName: 'Kas Workers',
  tagline: 'የሰራተኞች የስራ እና የክፍያ መቆጣጠሪያ',
  signInTitle: 'ወደ Kas Workers ይግቡ',
  signInSubtitle:
    'Online/Offline ሁኔታዎን ለመቀየር፣ የተሰጡ ስራዎችን ለማየት፣ ስራ ለመመዝገብ እና የክፍያ ታሪክዎን ለመከታተል በGoogle መለያዎ ይግቡ።',
  signInWithGoogle: 'በGoogle ይግቡ',
  signingIn: 'በመግባት ላይ...',
  signOut: 'ውጣ',
  authOnlyNotice: 'መረጃዎ በቅጽበት ከKas Market Admin ጋር ይመሳሰላል።',
  tabs: {
    status: 'ሁኔታ',
    jobs: 'ስራዎች',
    log: 'መመዝገቢያ',
    payments: 'ክፍያ',
    office: 'ቢሮ',
    admin: 'አስተዳዳሪ',
  },
  online: 'Online',
  offline: 'Offline',
  onlineDesc: 'ስራ ለመቀበል ዝግጁ ነዎት። በKas Market Admin ላይ Online ሆነው ይታያሉ።',
  offlineDesc: 'አሁን እረፍት ላይ ነዎት። ስራ ሲጀምሩ Online ያድርጉ።',
  switchToOnline: 'Online አድርግ',
  switchToOffline: 'Offline አድርግ',
  lastUpdated: 'የመጨረሻ ለውጥ',
  updatingStatus: 'በማዘመን ላይ...',
  todaySummary: 'የስራ ማጠቃለያ',
  assignedJobsCount: 'የተመደቡ ስራዎች',
  inProgressCount: 'በሂደት ላይ',
  pendingLogsCount: 'ግምገማ የሚጠብቁ',
  totalPaidLabel: 'ጠቅላላ የተከፈለ',
  approvedBalanceLabel: 'የጸደቀ ስራ መጠን',
  quickActions: 'ፈጣን ተግባራት',
  logNewWork: 'ስራ መዝግብ',
  viewAssignedJobs: 'የተሰጡ ስራዎችን እይ',
  viewPayments: 'የክፍያ ታሪክ እይ',
  editProfile: 'መገለጫ አስተካክል',
  profileTitle: 'የሰራተኛ መገለጫ',
  profileSubtitle: 'ይህ መረጃ ለKas Market Admin ብቻ ይታያል።',
  fullName: 'ሙሉ ስም',
  phoneNumber: 'ስልክ ቁጥር',
  roleLabel: 'የስራ መደብ',
  workZone: 'የስራ አካባቢ / ዞን',
  save: 'አስቀምጥ',
  saving: 'በማስቀመጥ ላይ...',
  cancel: 'ተወው',
  delete: 'ሰርዝ',
  close: 'ዝጋ',
  edit: 'አስተካክል',
  all: 'ሁሉም',
  noJobsTitle: 'የተሰጠ ስራ የለም',
  noJobsDesc: 'Kas Market Admin አዲስ ስራ ሲመድብልዎ እዚህ በቅጽበት ይታያል።',
  startJob: 'ስራ ጀምር',
  completeJob: 'ተጠናቅቋል በል',
  saveNote: 'ማስታወሻ አስቀምጥ',
  workerNotePlaceholder: 'የስራ ሁኔታ ወይም ማስታወሻ ይጻፉ...',
  workerNoteLabel: 'የሰራተኛ ማስታወሻ',
  dueLabel: 'ማጠናቀቂያ ቀን',
  agreedPay: 'ስምምነት ክፍያ',
  noLogsTitle: 'የተመዘገበ ስራ የለም',
  noLogsDesc: 'የሰሩትን ስራ በመመዝገብ የክፍያ ማጽደቂያ ይላኩ።',
  submitLog: 'ስራ መዝግብ',
  submitting: 'በመላክ ላይ...',
  logFormTitle: 'አዲስ ስራ መመዝገቢያ',
  editLogTitle: 'የስራ ምዝገባ አስተካክል',
  taskTitle: 'የስራ ርዕስ',
  taskTitlePlaceholder: 'ምሳሌ፡ ቦሌ አካባቢ 5 ትዕዛዞች ማድረስ',
  category: 'የስራ ዓይነት',
  linkedJobOptional: 'የተያያዘ ስራ (አማራጭ)',
  noLinkedJob: 'ራሱን የቻለ ስራ',
  quantity: 'ብዛት / ቁጥር',
  hoursWorked: 'የስራ ሰዓት',
  requestedAmount: 'የሚጠየቅ ክፍያ (ብር)',
  location: 'ቦታ / አካባቢ',
  locationPlaceholder: 'ምሳሌ፡ መገናኛ - ቦሌ',
  workDate: 'የስራ ቀን',
  notes: 'ተጨማሪ ማብራሪያ',
  notesPlaceholder: 'የተሰራውን ስራ በአጭሩ ይግለጹ...',
  adminNoteLabel: 'የAdmin ማስታወሻ',
  logSaved: 'ስራው በተሳካ ሁኔታ ተመዝግቧል።',
  logDeleted: 'ምዝገባው ተሰርዟል።',
  noPaymentsTitle: 'የክፍያ ታሪክ የለም',
  noPaymentsDesc: 'Kas Market Admin ክፍያ ሲመዘግብ ሁሉም ዝርዝር እዚህ ይታያል።',
  totalReceived: 'ጠቅላላ የተከፈለ',
  processingPayments: 'በሂደት ላይ ያለ',
  approvedUnpaidEstimate: 'የጸደቀ ምዝገባ ድምር',
  reference: 'ማመሳከሪያ ቁጥር',
  method: 'የክፍያ መንገድ',
  period: 'የክፍያ ጊዜ',
  date: 'ቀን',
  recentJobs: 'የቅርብ ስራዎች',
  recentLogs: 'የቅርብ ምዝገባዎች',
  adminPanelTitle: 'Kas Market Admin — የሰራተኞች መቆጣጠሪያ',
  adminSubtabs: {
    workers: 'ሰራተኞች',
    jobs: 'ስራ መመደብ',
    logs: 'ግምገማ',
    payments: 'ክፍያዎች',
  },
  onlineWorkers: 'Online ሰራተኞች',
  totalWorkers: 'ጠቅላላ ሰራተኞች',
  pendingApprovals: 'ግምገማ የሚጠብቁ',
  assignJob: 'ስራ መድብ',
  assignNewJob: 'አዲስ ስራ መድብ',
  selectWorker: 'ሰራተኛ ይምረጡ',
  jobTitle: 'የስራ ርዕስ',
  jobDescription: 'ዝርዝር መግለጫ',
  payoutAmount: 'ክፍያ (ብር)',
  dueDate: 'ማጠናቀቂያ ቀን',
  approve: 'አጽድቅ',
  reject: 'መልስ',
  recordPayment: 'ክፍያ መዝግብ',
  recordNewPayment: 'አዲስ ክፍያ መዝግብ',
  paymentAmount: 'መጠን (ብር)',
  paymentReference: 'ማመሳከሪያ / ደረሰኝ ቁጥር',
  paymentPeriod: 'የክፍያ ጊዜ / ወቅት',
  paymentStatus: 'የክፍያ ሁኔታ',
  paymentNote: 'ማስታወሻ',
  cancelJob: 'ስራ ሰርዝ',
  adminFeedbackOptional: 'ማስታወሻ (አማራጭ)',
  noWorkersYet: 'እስካሁን የተመዘገበ ሰራተኛ የለም',
  noWorkersDesc: 'ሰራተኞች በGoogle ሲገቡ እዚህ በቅጽበት ይታያሉ።',
  confirmDelete: 'መሰረዝዎን እርግጠኛ ነዎት?',
  syncLive: 'በቅጽበት ከAdmin ጋር የተገናኘ',
  offlineWarning: 'የኢንተርኔት ግንኙነት የለም። እባክዎ ኮኔክሽንዎን ያረጋግጡ።',
  errorTitle: 'ችግር አጋጥሟል',
  errorRetry: 'እንደገና ሞክር',
  quotaExceededMsg: 'የዛሬው የዳታቤዝ አጠቃቀም ገደብ ተሞልቷል። ነገ ዳግም ይከፈታል።',
  openQuotaLink: 'ዳታቤዝ ገጽ ክፈት',
  allDepartments: 'ሁሉም የስራ መደቦች',
  departmentFilterLabel: 'የስራ መደብ',
  approvalStatuses: {
    pending: 'በAdmin ፈቃድ ላይ',
    approved: 'ጸድቋል',
    rejected: 'ተመልሷል',
    suspended: 'ታግዷል',
  },
  adminOnlyProfileNote: 'የሰራተኛ መገለጫ የሚመዘገበው እና የሚስተካከለው በAdmin ብቻ ነው።',
  viewProfile: 'መገለጫ እይ',
  pendingGateTitle: 'የAdmin ፈቃድ በመጠበቅ ላይ',
  pendingGateUnregistered:
    'ይህ የGoogle መለያ በKas Workers ውስጥ በAdmin ገና አልተመዘገበም ወይም አልጸደቀም። እባክዎ Admin ወይም ቢሮ እንዲመዘግብዎት ያነጋግሩ።',
  pendingGatePending:
    'የሰራተኛ ምዝገባዎ በቢሮ ወይም በAdmin ቀርቦ የAdmin ማረጋገጫ በመጠበቅ ላይ ነው። ሲጸድቅ አፑ በራሱ ይከፈታል።',
  pendingGateRejected:
    'የምዝገባ ጥያቄዎ በAdmin ተመልሷል። እባክዎ ለበለጠ መረጃ Admin ያነጋግሩ።',
  pendingGateSuspended:
    'መለያዎ በAdmin ለጊዜው ታግዷል። ስራ ለመቀጠል Admin ያነጋግሩ።',
  signedInAs: 'የገቡበት መለያ',
  submitForAdminApproval: 'ለAdmin ፈቃድ ላክ',
  adminApprovesFinal: 'የመጨረሻ ማጽደቂያ የሚሰጠው በAdmin ብቻ ነው',
  registerWorkerTitle: 'አዲስ ሰራተኛ መዝግብ',
  registerWorkerEmail: 'የሰራተኛ Google ኢሜይል',
  registerWorkerBtn: 'ሰራተኛ መዝግብ',
  publishNotice: 'አሳትም',
  hideNotice: 'ደብቅ',
  draftNotice: 'ረቂቅ (Admin ይጠብቃል)',
  publishedNotice: 'ታትሟል',
  suspendWorker: 'አግድ',
  activateWorker: 'አጽድቅ / ክፈት',
  roles: {
    house_rental: 'ቤት ማከራየት',
    delivery: 'ዴሊቨሪ (Delivery)',
    product_sales: 'እቃዎችን መሸጥ',
    apartment: 'አፓርትመንት',
    condominium: 'ኮንዶሚኒየም',
    land: 'መሬት',
    car_sales: 'መኪና መሸጥ',
    car_rental: 'መኪና ማከራየት',
    packer: 'አሻጊ',
    warehouse: 'መጋዘን',
    driver: 'ሹፌር',
    assistant: 'ረዳት ሰራተኛ',
  },
  categories: {
    house_rental: 'ቤት ማከራየት',
    delivery: 'ዴሊቨሪ',
    product_sales: 'እቃዎችን መሸጥ',
    apartment: 'አፓርትመንት',
    condominium: 'ኮንዶሚኒየም',
    land: 'መሬት',
    car_sales: 'መኪና መሸጥ',
    car_rental: 'መኪና ማከራየት',
    pickup: 'መረከብ',
    packing: 'ማሸግ',
    loading: 'መጫን/ማውረድ',
    other: 'ሌላ',
  },
  jobStatuses: {
    assigned: 'የተመደበ',
    in_progress: 'በሂደት ላይ',
    completed: 'ተጠናቅቋል',
    cancelled: 'ተሰርዟል',
  },
  logStatuses: {
    pending: 'በግምገማ ላይ',
    approved: 'ጸድቋል',
    rejected: 'ተመልሷል',
  },
  paymentMethods: {
    telebirr: 'ቴሌብር (Telebirr)',
    cbe_birr: 'CBE ብር',
    bank_transfer: 'ባንክ ማስተላለፍ',
    cash: 'ጥሬ ገንዘብ',
  },
  paymentStatuses: {
    paid: 'ተከፍሏል',
    processing: 'በሂደት ላይ',
  },
};

const en: Translations = {
  appName: 'Kas Workers',
  tagline: 'Worker shift, jobs & payout tracker',
  signInTitle: 'Sign in to Kas Workers',
  signInSubtitle:
    'Sign in with Google to toggle Online/Offline, view assigned jobs, log completed work, and track payments.',
  signInWithGoogle: 'Sign in with Google',
  signingIn: 'Signing in...',
  signOut: 'Sign out',
  authOnlyNotice: 'Your updates sync in real time with Kas Market Admin.',
  tabs: {
    status: 'Status',
    jobs: 'Jobs',
    log: 'Work Log',
    payments: 'Payments',
    office: 'Office',
    admin: 'Admin',
  },
  online: 'Online',
  offline: 'Offline',
  onlineDesc: 'You are available for jobs and visible as Online in Kas Market Admin.',
  offlineDesc: 'You are currently off duty. Switch Online when ready to take jobs.',
  switchToOnline: 'Go Online',
  switchToOffline: 'Go Offline',
  lastUpdated: 'Last updated',
  updatingStatus: 'Updating...',
  todaySummary: 'Summary',
  assignedJobsCount: 'Assigned Jobs',
  inProgressCount: 'In Progress',
  pendingLogsCount: 'Pending Review',
  totalPaidLabel: 'Total Paid',
  approvedBalanceLabel: 'Approved Work Logs',
  quickActions: 'Quick Actions',
  logNewWork: 'Log Work',
  viewAssignedJobs: 'View Jobs',
  viewPayments: 'Payment History',
  editProfile: 'Edit Profile',
  profileTitle: 'Worker Profile',
  profileSubtitle: 'Only you and Kas Market Admin can view these details.',
  fullName: 'Full Name',
  phoneNumber: 'Phone Number',
  roleLabel: 'Role',
  workZone: 'Work Zone / Area',
  save: 'Save',
  saving: 'Saving...',
  cancel: 'Cancel',
  delete: 'Delete',
  close: 'Close',
  edit: 'Edit',
  all: 'All',
  noJobsTitle: 'No assigned jobs',
  noJobsDesc: 'New jobs assigned by Kas Market Admin will appear here immediately.',
  startJob: 'Start Job',
  completeJob: 'Mark Completed',
  saveNote: 'Save Note',
  workerNotePlaceholder: 'Add a quick update or note...',
  workerNoteLabel: 'Worker Note',
  dueLabel: 'Due Date',
  agreedPay: 'Agreed Pay',
  noLogsTitle: 'No work logs yet',
  noLogsDesc: 'Register completed work to request approval and payout.',
  submitLog: 'Submit Work Log',
  submitting: 'Submitting...',
  logFormTitle: 'Log New Work',
  editLogTitle: 'Edit Work Log',
  taskTitle: 'Work Title',
  taskTitlePlaceholder: 'e.g. Delivered 5 orders in Bole',
  category: 'Category',
  linkedJobOptional: 'Linked Job (Optional)',
  noLinkedJob: 'Standalone work',
  quantity: 'Units / Trips',
  hoursWorked: 'Hours Worked',
  requestedAmount: 'Requested Pay (ETB)',
  location: 'Location / Area',
  locationPlaceholder: 'e.g. Megenagna - Bole',
  workDate: 'Work Date',
  notes: 'Notes',
  notesPlaceholder: 'Briefly describe the work completed...',
  adminNoteLabel: 'Admin Note',
  logSaved: 'Work log saved.',
  logDeleted: 'Work log deleted.',
  noPaymentsTitle: 'No payment history',
  noPaymentsDesc: 'Payments recorded by Kas Market Admin will appear here live.',
  totalReceived: 'Total Paid',
  processingPayments: 'Processing',
  approvedUnpaidEstimate: 'Approved Logs Total',
  reference: 'Reference',
  method: 'Method',
  period: 'Period',
  date: 'Date',
  recentJobs: 'Recent Jobs',
  recentLogs: 'Recent Logs',
  adminPanelTitle: 'Kas Market Admin — Live Worker Monitor',
  adminSubtabs: {
    workers: 'Workers',
    jobs: 'Assign Jobs',
    logs: 'Approvals',
    payments: 'Payments',
  },
  onlineWorkers: 'Online Workers',
  totalWorkers: 'Total Workers',
  pendingApprovals: 'Pending Review',
  assignJob: 'Assign Job',
  assignNewJob: 'Assign New Job',
  selectWorker: 'Select Worker',
  jobTitle: 'Job Title',
  jobDescription: 'Description',
  payoutAmount: 'Payout (ETB)',
  dueDate: 'Due Date',
  approve: 'Approve',
  reject: 'Reject',
  recordPayment: 'Record Payment',
  recordNewPayment: 'Record New Payment',
  paymentAmount: 'Amount (ETB)',
  paymentReference: 'Reference / Receipt',
  paymentPeriod: 'Period Label',
  paymentStatus: 'Status',
  paymentNote: 'Note',
  cancelJob: 'Cancel Job',
  adminFeedbackOptional: 'Admin note (optional)',
  noWorkersYet: 'No workers registered yet',
  noWorkersDesc: 'Workers who sign in with Google will appear here live.',
  confirmDelete: 'Delete this entry?',
  syncLive: 'Live sync with Admin',
  offlineWarning: 'Unable to reach database. Check your internet connection.',
  errorTitle: 'Something went wrong',
  errorRetry: 'Try again',
  quotaExceededMsg: 'Daily database quota has been reached. It resets tomorrow.',
  openQuotaLink: 'Open Database Console',
  allDepartments: 'All Departments',
  departmentFilterLabel: 'Department',
  approvalStatuses: {
    pending: 'Pending Admin Approval',
    approved: 'Approved',
    rejected: 'Rejected',
    suspended: 'Suspended',
  },
  adminOnlyProfileNote: 'Worker profiles are registered and edited by Admin only.',
  viewProfile: 'View Profile',
  pendingGateTitle: 'Waiting for Admin Approval',
  pendingGateUnregistered:
    'This Google account has not been registered or approved by Admin in Kas Workers yet. Contact Admin or Office staff to register your account.',
  pendingGatePending:
    'Your worker registration has been submitted and is waiting for Admin approval. Once approved, your workspace will unlock automatically.',
  pendingGateRejected:
    'Your worker registration was rejected by Admin. Please contact Admin for more information.',
  pendingGateSuspended:
    'Your account is currently suspended by Admin. Please contact Admin to reactivate access.',
  signedInAs: 'Signed in as',
  submitForAdminApproval: 'Send for Admin Approval',
  adminApprovesFinal: 'Final approval is granted by Admin only',
  registerWorkerTitle: 'Register New Worker',
  registerWorkerEmail: 'Worker Google Email',
  registerWorkerBtn: 'Register Worker',
  publishNotice: 'Publish',
  hideNotice: 'Hide',
  draftNotice: 'Draft (Pending Admin)',
  publishedNotice: 'Published',
  suspendWorker: 'Suspend',
  activateWorker: 'Approve / Activate',
  roles: {
    house_rental: 'House Rental',
    delivery: 'Delivery',
    product_sales: 'Selling Goods',
    apartment: 'Apartment',
    condominium: 'Condominium',
    land: 'Land',
    car_sales: 'Car Sales',
    car_rental: 'Car Rental',
    packer: 'Packer',
    warehouse: 'Warehouse',
    driver: 'Driver',
    assistant: 'Field Assistant',
  },
  categories: {
    house_rental: 'House Rental',
    delivery: 'Delivery',
    product_sales: 'Selling Goods',
    apartment: 'Apartment',
    condominium: 'Condominium',
    land: 'Land',
    car_sales: 'Car Sales',
    car_rental: 'Car Rental',
    pickup: 'Pickup',
    packing: 'Packing',
    loading: 'Loading',
    other: 'Other',
  },
  jobStatuses: {
    assigned: 'Assigned',
    in_progress: 'In Progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
  },
  logStatuses: {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
  },
  paymentMethods: {
    telebirr: 'Telebirr',
    cbe_birr: 'CBE Birr',
    bank_transfer: 'Bank Transfer',
    cash: 'Cash',
  },
  paymentStatuses: {
    paid: 'Paid',
    processing: 'Processing',
  },
};

export function getCopy(lang: AppLanguage): Translations {
  return lang === 'am' ? am : en;
}
