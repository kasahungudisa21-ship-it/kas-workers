import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase';
import { clampText, sanitizeWorkerName } from '../lib/format';
import {
  FIELD_LIMITS,
  type KasMarketSettings,
  type WorkerProfile,
  type WorkerRegistrationRecord,
  type WorkerRole,
} from '../types';

export type ApprovalState =
  | 'loading'
  | 'approved'
  | 'pending'
  | 'rejected'
  | 'suspended'
  | 'unregistered';

export type AccessState = 'loading' | 'authorized' | 'denied';

interface AuthContextValue {
  user: User | null;
  worker: WorkerProfile | null;
  myRegistration: WorkerRegistrationRecord | null;
  kasMarketSettings: KasMarketSettings | null;
  authReady: boolean;
  isAdmin: boolean;
  isOfficeStaff: boolean;
  isApproved: boolean;
  approvalState: ApprovalState;
  canAccessApp: boolean;
  accessState: AccessState;
  canAccessOffice: boolean;
  connectionState: 'ok' | 'offline';
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  toggleOnlineStatus: (nextOnline: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [kasMarketSettings, setKasMarketSettings] = useState<KasMarketSettings | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOfficeStaffDoc, setIsOfficeStaffDoc] = useState(false);
  const [officeStaffLoaded, setOfficeStaffLoaded] = useState(false);
  const [connectionState, setConnectionState] = useState<'ok' | 'offline'>('ok');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    void testConnection().then((res) => setConnectionState(res));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setWorker(null);
        setKasMarketSettings(null);
        setIsOfficeStaffDoc(false);
        setOfficeStaffLoaded(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;
  const userEmail = user?.email?.toLowerCase() ?? '';
  const isAdmin = Boolean(uid && emailVerified && userEmail === ADMIN_EMAIL);
  const isOfficeStaff = Boolean(uid && emailVerified && isOfficeStaffDoc);
  const canAccessApp = Boolean(isAdmin || isOfficeStaff);
  const isApproved = canAccessApp;
  const canAccessOffice = canAccessApp;

  // Verify officeStaff/{uid} authorization BEFORE granting access or flashing denied screen
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setIsOfficeStaffDoc(false);
      setOfficeStaffLoaded(true);
      return;
    }
    if (isAdmin) {
      setIsOfficeStaffDoc(false);
      setOfficeStaffLoaded(true);
      return;
    }
    setOfficeStaffLoaded(false);
    const staffRef = doc(db, 'officeStaff', uid);
    const unsubscribe = onSnapshot(
      staffRef,
      (snapshot) => {
        setIsOfficeStaffDoc(snapshot.exists());
        setOfficeStaffLoaded(true);
      },
      (error) => {
        setIsOfficeStaffDoc(false);
        setOfficeStaffLoaded(true);
        if (error instanceof Error && error.message.includes('Missing or insufficient')) {
          return;
        }
        handleFirestoreError(error, OperationType.GET, `officeStaff/${uid}`);
      }
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isAdmin]);

  const accessState: AccessState = useMemo(() => {
    if (!authReady) return 'loading';
    if (!uid) return 'denied';
    if (isAdmin) return 'authorized';
    if (!emailVerified) return 'denied';
    if (!officeStaffLoaded) return 'loading';
    return isOfficeStaff ? 'authorized' : 'denied';
  }, [authReady, uid, isAdmin, emailVerified, officeStaffLoaded, isOfficeStaff]);

  const approvalState: ApprovalState = useMemo(() => {
    if (accessState === 'loading') return 'loading';
    return accessState === 'authorized' ? 'approved' : 'unregistered';
  }, [accessState]);

  // Listen to parent Kas Market settings ONLY for authorized Admin / Office Staff
  useEffect(() => {
    if (!authReady || !uid || !canAccessApp) {
      setKasMarketSettings(null);
      return;
    }
    const settingsRef = doc(db, 'appSettings', 'kasMarket');
    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        setKasMarketSettings(snapshot.exists() ? (snapshot.data() as KasMarketSettings) : null);
      },
      () => {
        setKasMarketSettings(null);
      }
    );
    return unsubscribe;
  }, [authReady, uid, canAccessApp]);

  // Listen to own profile record ONLY for authorized Admin / Office Staff
  useEffect(() => {
    if (!authReady || !uid || !user || !canAccessApp) {
      setWorker(null);
      return;
    }
    const workerRef = doc(db, 'workers', uid);
    let adminCreateAttempted = false;

    const unsubscribe = onSnapshot(
      workerRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setWorker(snapshot.data() as WorkerProfile);
        } else {
          setWorker(null);
          if (isAdmin && !adminCreateAttempted) {
            adminCreateAttempted = true;
            const fallbackName = user.email?.split('@')[0] || 'Admin';
            const payload = {
              workerId: uid,
              displayName: sanitizeWorkerName(user.displayName || '', fallbackName),
              email: clampText((user.email || '').toLowerCase(), FIELD_LIMITS.email),
              phone: '',
              roleLabel: 'delivery' as WorkerRole,
              zone: '',
              isOnline: false,
              photoURL: clampText(user.photoURL || '', FIELD_LIMITS.photoURL),
              approvalStatus: 'approved',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              lastStatusChangeAt: serverTimestamp(),
            };
            setDoc(workerRef, payload).catch((error) => {
              handleFirestoreError(error, OperationType.CREATE, `workers/${uid}`);
            });
          }
        }
      },
      (error) => {
        if (error instanceof Error && error.message.includes('Missing or insufficient')) {
          setWorker(null);
          return;
        }
        handleFirestoreError(error, OperationType.GET, `workers/${uid}`);
      }
    );

    return unsubscribe;
  }, [authReady, uid, user, canAccessApp, isAdmin]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(error instanceof Error ? error.message : 'Sign-in failed');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const toggleOnlineStatus = useCallback(
    async (nextOnline: boolean) => {
      if (!uid || !worker || !isAdmin || worker.isOnline === nextOnline) return;
      const workerRef = doc(db, 'workers', uid);
      try {
        await updateDoc(workerRef, {
          isOnline: nextOnline,
          lastStatusChangeAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `workers/${uid}`);
      }
    },
    [uid, worker, isAdmin]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      worker,
      myRegistration: null,
      kasMarketSettings,
      authReady,
      isAdmin,
      isOfficeStaff,
      isApproved,
      approvalState,
      canAccessApp,
      accessState,
      canAccessOffice,
      connectionState,
      signingIn,
      authError,
      signInWithGoogle,
      signOut,
      toggleOnlineStatus,
    }),
    [
      user,
      worker,
      kasMarketSettings,
      authReady,
      isAdmin,
      isOfficeStaff,
      isApproved,
      approvalState,
      canAccessApp,
      accessState,
      canAccessOffice,
      connectionState,
      signingIn,
      authError,
      signInWithGoogle,
      signOut,
      toggleOnlineStatus,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
