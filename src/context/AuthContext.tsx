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
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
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

interface AuthContextValue {
  user: User | null;
  worker: WorkerProfile | null;
  myRegistration: WorkerRegistrationRecord | null;
  authReady: boolean;
  isAdmin: boolean;
  isOfficeStaff: boolean;
  isApproved: boolean;
  approvalState: ApprovalState;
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
  const [workerLoaded, setWorkerLoaded] = useState(false);
  const [myRegistration, setMyRegistration] = useState<WorkerRegistrationRecord | null>(null);
  const [regLoaded, setRegLoaded] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isOfficeStaffDoc, setIsOfficeStaffDoc] = useState(false);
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
        setWorkerLoaded(false);
        setMyRegistration(null);
        setRegLoaded(false);
        setIsOfficeStaffDoc(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;
  const userEmail = user?.email?.toLowerCase() ?? '';
  const isAdmin = Boolean(uid && emailVerified && userEmail === ADMIN_EMAIL);
  const isOfficeStaff = Boolean(uid && emailVerified && isOfficeStaffDoc);
  const isApproved = Boolean(
    isAdmin || (worker && worker.approvalStatus === 'approved')
  );
  const canAccessOffice = isAdmin || (isOfficeStaff && isApproved);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setIsOfficeStaffDoc(false);
      return;
    }
    const staffRef = doc(db, 'officeStaff', uid);
    const unsubscribe = onSnapshot(
      staffRef,
      (snapshot) => {
        setIsOfficeStaffDoc(snapshot.exists());
      },
      (error) => {
        if (error instanceof Error && error.message.includes('Missing or insufficient')) {
          setIsOfficeStaffDoc(false);
          return;
        }
        handleFirestoreError(error, OperationType.GET, `officeStaff/${uid}`);
      }
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // Listen to worker's own profile. Admin auto-creates their own approved profile.
  // Non-admin users can NEVER self-register; they must have an Admin-approved registration.
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    setWorkerLoaded(false);
    const workerRef = doc(db, 'workers', uid);
    let adminCreateAttempted = false;

    const unsubscribe = onSnapshot(
      workerRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setWorker(snapshot.data() as WorkerProfile);
          setWorkerLoaded(true);
        } else {
          setWorker(null);
          setWorkerLoaded(true);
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
        setWorkerLoaded(true);
        handleFirestoreError(error, OperationType.GET, `workers/${uid}`);
      }
    );

    return unsubscribe;
  }, [authReady, uid, user, isAdmin]);

  // Check workerRegistrations for non-Admin users without an existing workers/{uid} profile.
  // If an Admin-approved registration exists matching the verified email, auto-activate workers/{uid}.
  useEffect(() => {
    if (!authReady || !uid || !user || !emailVerified || isAdmin) {
      setMyRegistration(null);
      setRegLoaded(true);
      return;
    }
    if (!workerLoaded) {
      setRegLoaded(false);
      return;
    }
    if (worker) {
      setMyRegistration(null);
      setRegLoaded(true);
      return;
    }

    setRegLoaded(false);
    const tokenEmail = user.email || '';
    const q = query(
      collection(db, 'workerRegistrations'),
      where('email', '==', tokenEmail.toLowerCase()),
      limit(5)
    );
    let activationAttempted = false;

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs
          .map((d) => d.data() as WorkerRegistrationRecord)
          .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));

        const approved = docs.find((r) => r.approvalStatus === 'approved');
        const pending = docs.find((r) => r.approvalStatus === 'pending');
        const chosen = approved || pending || docs[0] || null;
        setMyRegistration(chosen);
        setRegLoaded(true);

        if (approved && !activationAttempted) {
          activationAttempted = true;
          const workerRef = doc(db, 'workers', uid);
          setDoc(workerRef, {
            workerId: uid,
            registrationId: approved.registrationId,
            displayName: approved.displayName,
            email: approved.email,
            phone: approved.phone,
            roleLabel: approved.roleLabel,
            zone: approved.zone,
            isOnline: false,
            photoURL: clampText(user.photoURL || '', FIELD_LIMITS.photoURL),
            approvalStatus: 'approved',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            lastStatusChangeAt: serverTimestamp(),
          }).catch((error) => {
            handleFirestoreError(error, OperationType.CREATE, `workers/${uid}`);
          });
        }
      },
      (error) => {
        setRegLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'workerRegistrations');
      }
    );

    return unsubscribe;
  }, [authReady, uid, user, emailVerified, isAdmin, workerLoaded, worker]);

  const approvalState: ApprovalState = useMemo(() => {
    if (!authReady) return 'loading';
    if (!uid) return 'unregistered';
    if (isAdmin) return 'approved';
    if (!workerLoaded) return 'loading';
    if (worker) {
      if (worker.approvalStatus === 'approved') return 'approved';
      if (worker.approvalStatus === 'suspended') return 'suspended';
      if (worker.approvalStatus === 'rejected') return 'rejected';
      return 'pending';
    }
    if (!regLoaded) return 'loading';
    if (myRegistration) {
      if (myRegistration.approvalStatus === 'approved') return 'loading';
      if (myRegistration.approvalStatus === 'rejected') return 'rejected';
      return 'pending';
    }
    return 'unregistered';
  }, [authReady, uid, isAdmin, workerLoaded, worker, regLoaded, myRegistration]);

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
      if (!uid || !worker || !isApproved || worker.isOnline === nextOnline) return;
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
    [uid, worker, isApproved]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      worker,
      myRegistration,
      authReady,
      isAdmin,
      isOfficeStaff,
      isApproved,
      approvalState,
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
      myRegistration,
      authReady,
      isAdmin,
      isOfficeStaff,
      isApproved,
      approvalState,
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
