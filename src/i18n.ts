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
    manager: string;
    finance: string;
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
  backToKasMarket: string;
  partOfKasMarket: string;
  kasMarketTab: string;
  kasMarketIntegrationTitle: string;
  kasMarketIntegrationDesc: string;
  kasMarketUrlLabel: string;
  parentAppNameLabel: string;
  embedEnabledLabel: string;
  connectionDetailsTitle: string;
  copySnippet: string;
  copied: string;
  openKasMarket: string;
  settingsSaved: string;
  deepLinksTitle: string;
  invalidUrlMsg: string;
  restrictedTitle: string;
  restrictedBadge: string;
  restrictedMessage: string;
  yourAccessId: string;
  copyId: string;
  addOfficeStaffTitle: string;
  addOfficeStaffDesc: string;
  officeStaffListTitle: string;
  staffUidLabel: string;
  grantOfficeAccess: string;
  revokeAccess: string;
  officeStaffAdded: string;
  officeStaffRevoked: string;
  invalidUidMsg: string;
  noDirectOfficeStaff: string;
  internalOnlyTag: string;
  addManagerTitle: string;
  addManagerDesc: string;
  managerListTitle: string;
  grantManagerAccess: string;
  managerAdded: string;
  managerRevoked: string;
  noManagersYet: string;
  directivesTitle: string;
  sendDirective: string;
  acknowledge: string;
  markResolved: string;
  priorityNormal: string;
  priorityUrgent: string;
  directiveSent: string;
  directiveStatuses: Record<'open' | 'acknowledged' | 'resolved', string>;
  addFinanceTitle: string;
  addFinanceDesc: string;
  grantFinanceAccess: string;
  financeAdded: string;
  financeRevoked: string;
  noFinanceStaffYet: string;
  financeOnlyMoneyNote: string;
  roles: Record<WorkerRole, string>;
  categories: Record<JobCategory, string>;
  jobStatuses: Record<JobStatus, string>;
  logStatuses: Record<WorkLogStatus, string>;
  paymentMethods: Record<PaymentMethod, string>;
  paymentStatuses: Record<PaymentStatus, string>;
}

const am: Translations = {
  appName: 'Kas Workers',
  tagline: 'የKas Market የውስጥ የአስተዳደር እና የቢሮ መቆጣጠሪያ',
  signInTitle: 'የውስጥ መቆጣጠሪያ መግቢያ',
  signInSubtitle:
    'ይህ ሲስተም ለKas Market Admin እና በAdmin ፈቃድ ለተሰጣቸው የቢሮ ሰራተኞች ብቻ ነው። ለህዝብ ክፍት አይደለም።',
  signInWithGoogle: 'በGoogle ይግቡ',
  signingIn: 'በመግባት ላይ...',
  signOut: 'ውጣ',
  authOnlyNotice: 'ፈቃድ ያልተሰጣቸው መለያዎች ወደ ውስጣዊው መረጃ መግባት አይችሉም።',
  tabs: {
    status: 'ሁኔታ',
    jobs: 'ስራዎች',
    log: 'መመዝገቢያ',
    payments: 'ክፍያ',
    office: 'ቢሮ',
    manager: 'ማናጀር',
    finance: 'ፋይናንስ',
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
  backToKasMarket: 'ወደ Kas Market ተመለስ',
  partOfKasMarket: 'Kas Market',
  kasMarketTab: 'Kas Market',
  kasMarketIntegrationTitle: 'ከKas Market ጋር ግንኙነት',
  kasMarketIntegrationDesc:
    'Kas Workers በተመሳሳይ Firebase Project (kas-market-a2862) ስር ተገናኝቷል። ዋናውን Kas Market ገጽ እና የAdmin ማስያዣ ኮድ እዚህ ያስተዳድሩ።',
  kasMarketUrlLabel: 'የዋናው Kas Market አድራሻ (URL)',
  parentAppNameLabel: 'የዋናው አፕ ስም',
  embedEnabledLabel: 'በKas Market Admin ውስጥ (iframe) መክፈት ይፈቀድ',
  connectionDetailsTitle: 'የቀጥታ Firebase ግንኙነት መረጃ',
  copySnippet: 'ኮድ ቅዳ',
  copied: 'ተቀድቷል',
  openKasMarket: 'Kas Market ክፈት',
  settingsSaved: 'የKas Market ግንኙነት መረጃ ተቀምጧል።',
  deepLinksTitle: 'ቀጥታ ማስፈንጠሪያዎች (Deep Links)',
  invalidUrlMsg: 'እባክዎ በ https:// ወይም http:// የሚጀምር ትክክለኛ URL ያስገቡ።',
  restrictedTitle: 'ፈቃድ የተገደበ ሲስተም',
  restrictedBadge: 'ለውስጥ አገልግሎት ብቻ',
  restrictedMessage:
    'ይህ መተግበሪያ ለKas Market Admin እና በAdmin ፈቃድ ለተሰጣቸው የቢሮ ሰራተኞች ብቻ ነው። ለህዝብ ወይም ፈቃድ ለሌላቸው መለያዎች አይታይም።',
  yourAccessId: 'የመዳረሻ መለያዎ (UID)',
  copyId: 'መለያ ቅዳ',
  addOfficeStaffTitle: 'የቢሮ ሰራተኛ ፈቃድ ስጥ',
  addOfficeStaffDesc:
    'የቢሮ ሰራተኛው መግቢያ ገጽ ላይ የሚታየውን Access ID (UID) እዚህ በማስገባት የቢሮ መቆጣጠሪያ ፈቃድ ይስጡ።',
  officeStaffListTitle: 'ፈቃድ ያላቸው የቢሮ ሰራተኞች',
  staffUidLabel: 'Access ID (UID)',
  grantOfficeAccess: 'ፈቃድ ስጥ',
  revokeAccess: 'ፈቃድ አንሳ',
  officeStaffAdded: 'የቢሮ መቆጣጠሪያ ፈቃድ ተሰጥቷል።',
  officeStaffRevoked: 'የቢሮ መቆጣጠሪያ ፈቃድ ተነስቷል።',
  invalidUidMsg: 'እባክዎ ትክክለኛ Access ID (UID) ያስገቡ (ፊደል፣ ቁጥር፣ _ ወይም - ብቻ)።',
  noDirectOfficeStaff: 'እስካሁን ፈቃድ የተሰጠው የቢሮ ሰራተኛ የለም።',
  internalOnlyTag: 'Admin፣ ማናጀር እና የቢሮ ሰራተኞች ብቻ',
  addManagerTitle: 'ማናጀር (Manager) ፈቃድ ስጥ',
  addManagerDesc:
    'የማናጀሩን Access ID (UID) እዚህ በማስገባት የቢሮ ሰራተኞችን የመቆጣጠር እና መመሪያ የመላክ (Read-only + Directives) ፈቃድ ይስጡ።',
  managerListTitle: 'ፈቃድ ያላቸው ማናጀሮች',
  grantManagerAccess: 'የማናጀር ፈቃድ ስጥ',
  managerAdded: 'የማናጀር ፈቃድ ተሰጥቷል።',
  managerRevoked: 'የማናጀር ፈቃድ ተነስቷል።',
  noManagersYet: 'እስካሁን ፈቃድ የተሰጠው ማናጀር የለም።',
  directivesTitle: 'የማናጀር መመሪያዎች',
  sendDirective: 'መመሪያ ላክ',
  acknowledge: 'ተቀብያለሁ',
  markResolved: 'ተፈጽሟል',
  priorityNormal: 'መደበኛ',
  priorityUrgent: 'አስቸኳይ',
  directiveSent: 'መመሪያው ለቢሮ ሰራተኞች ተልኳል።',
  directiveStatuses: {
    open: 'ክፍት',
    acknowledged: 'ታይቷል',
    resolved: 'ተፈጽሟል',
  },
  addFinanceTitle: 'የፋይናንስ ቢሮ (Finance) ፈቃድ ስጥ',
  addFinanceDesc:
    'የገንዘብ መጠን እና የክፍያ መዝገብ ማየትና መከታተል የሚችሉት የፋይናንስ ቢሮ እና Admin ብቻ ናቸው። Access ID (UID) እዚህ ያስገቡ።',
  grantFinanceAccess: 'የፋይናንስ ፈቃድ ስጥ',
  financeAdded: 'የፋይናንስ ቢሮ ፈቃድ ተሰጥቷል።',
  financeRevoked: 'የፋይናንስ ቢሮ ፈቃድ ተነስቷል።',
  noFinanceStaffYet: 'እስካሁን ፈቃድ የተሰጠው የፋይናንስ ሰራተኛ የለም።',
  financeOnlyMoneyNote: 'የገንዘብ መጠንና ክፍያ የሚታየው በፋይናንስ ቢሮ እና በAdmin ብቻ ነው።',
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
    rejected: 'ውድቅ የተደረገ',
  },
};

const en: Translations = {
  appName: 'Kas Workers',
  tagline: 'Private internal control desk for Kas Market',
  signInTitle: 'Internal Staff Sign In',
  signInSubtitle:
    'Access is strictly restricted to the Kas Market Admin and Admin-authorized Office Staff. This portal is not visible to the public.',
  signInWithGoogle: 'Sign in with Google',
  signingIn: 'Signing in...',
  signOut: 'Sign out',
  authOnlyNotice: 'Unauthorized accounts cannot view or access internal records.',
  tabs: {
    status: 'Status',
    jobs: 'Jobs',
    log: 'Work Log',
    payments: 'Payments',
    office: 'Office',
    manager: 'Manager',
    finance: 'Finance',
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
  backToKasMarket: 'Back to Kas Market',
  partOfKasMarket: 'Kas Market',
  kasMarketTab: 'Kas Market',
  kasMarketIntegrationTitle: 'Kas Market Integration',
  kasMarketIntegrationDesc:
    'Kas Workers already shares the Kas Market Firebase project (kas-market-a2862). Configure the parent Kas Market portal link and copy the live database connector below.',
  kasMarketUrlLabel: 'Main Kas Market App URL',
  parentAppNameLabel: 'Parent App Name',
  embedEnabledLabel: 'Allow embedding inside Kas Market Admin',
  connectionDetailsTitle: 'Live Firebase Connection Details',
  copySnippet: 'Copy Snippet',
  copied: 'Copied',
  openKasMarket: 'Open Kas Market',
  settingsSaved: 'Kas Market connection settings saved.',
  deepLinksTitle: 'Direct Launch Links (Deep Links)',
  invalidUrlMsg: 'Please enter a valid URL starting with https:// or http://.',
  restrictedTitle: 'Restricted Internal Portal',
  restrictedBadge: 'Private System',
  restrictedMessage:
    'This application is strictly for Kas Market Admin and Admin-authorized Office Staff. Public and unauthorized accounts cannot access it.',
  yourAccessId: 'Your Access ID (UID)',
  copyId: 'Copy ID',
  addOfficeStaffTitle: 'Authorize Office Staff',
  addOfficeStaffDesc:
    'Paste the Access ID (UID) shown on the staff member’s restricted screen to grant immediate Office Desk access.',
  officeStaffListTitle: 'Authorized Office Staff',
  staffUidLabel: 'Access ID (UID)',
  grantOfficeAccess: 'Grant Access',
  revokeAccess: 'Revoke',
  officeStaffAdded: 'Office Desk access granted.',
  officeStaffRevoked: 'Office Desk access revoked.',
  invalidUidMsg: 'Enter a valid Access ID (letters, numbers, _ or - only).',
  noDirectOfficeStaff: 'No Office Staff accounts authorized yet.',
  internalOnlyTag: 'Admin, Managers & Authorized Office Staff Only',
  addManagerTitle: 'Authorize Manager',
  addManagerDesc:
    'Paste a Manager’s Access ID (UID) to grant read-only Office Staff supervision and directive access. Final approvals remain Admin-only.',
  managerListTitle: 'Authorized Managers',
  grantManagerAccess: 'Grant Manager Access',
  managerAdded: 'Manager access granted.',
  managerRevoked: 'Manager access revoked.',
  noManagersYet: 'No Manager accounts authorized yet.',
  directivesTitle: 'Manager Directives',
  sendDirective: 'Send Directive',
  acknowledge: 'Acknowledge',
  markResolved: 'Mark Resolved',
  priorityNormal: 'Normal',
  priorityUrgent: 'Urgent',
  directiveSent: 'Directive sent to Office Staff.',
  directiveStatuses: {
    open: 'Open',
    acknowledged: 'Acknowledged',
    resolved: 'Resolved',
  },
  addFinanceTitle: 'Authorize Finance Office Staff',
  addFinanceDesc:
    'Only Admin and authorized Finance Office staff can view money amounts and track payments. Paste the staff member’s Access ID (UID).',
  grantFinanceAccess: 'Grant Finance Access',
  financeAdded: 'Finance Office access granted.',
  financeRevoked: 'Finance Office access revoked.',
  noFinanceStaffYet: 'No Finance Office accounts authorized yet.',
  financeOnlyMoneyNote: 'Money amounts and payments are restricted to Finance Office & Admin.',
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
    rejected: 'Rejected',
  },
};

export function getCopy(lang: AppLanguage): Translations {
  return lang === 'am' ? am : en;
}
