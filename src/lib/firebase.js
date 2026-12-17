import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import {
  getAuth,
  signInAnonymously,
  signOut,
  deleteUser,
  onAuthStateChanged,
  browserLocalPersistence,
  setPersistence,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyD_4tsujTPxb8RfTQohnw5ug8_xXpIgiIE",
  authDomain: "flashkard-c19c0.firebaseapp.com",
  projectId: "flashkard-c19c0",
  storageBucket: "flashkard-c19c0.firebasestorage.app",
  messagingSenderId: "457512140406",
  appId: "1:457512140406:web:8962d5dec42aa4b333e957",
  measurementId: "G-TWHVYQB6HW",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// ─── Sign in anonymously with local persistence ───────────────────────────────
export const signInAnon = async () => {
  await setPersistence(auth, browserLocalPersistence);
  return signInAnonymously(auth);
};

// ─── Sign out — clears session, sends user back to auth screen ────────────────
export const signOutUser = async () => {
  await signOut(auth);
};

// ─── Delete the anonymous account entirely ────────────────────────────────────
// Must be called AFTER all Firestore data has been deleted,
// because the user needs to still be authenticated to delete their account.
export const deleteCurrentUser = async () => {
  const user = auth.currentUser;
  if (!user) throw new Error("No authenticated user found.");
  await deleteUser(user);
};

// ─── Auth state listener ──────────────────────────────────────────────────────
export const onUserReady = (callback) => onAuthStateChanged(auth, callback);
