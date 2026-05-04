// auth.js — EduBuilder Firebase Auth (Compat SDK via CDN)
// Requires firebase-app-compat, firebase-auth-compat, firebase-firestore-compat loaded before this script

const firebaseConfig = {
  apiKey: "AIzaSyBvI_ubzLHZECYXS27HHCplzepBI2b53Ro",
  authDomain: "provafacil-b56d3.firebaseapp.com",
  projectId: "provafacil-b56d3",
  storageBucket: "provafacil-b56d3.firebasestorage.app",
  messagingSenderId: "531519593270",
  appId: "1:531519593270:web:245a0b4b3bcf8118883197",
  measurementId: "G-R0KH8EWM1R"
};

// Initialize Firebase (only once)
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const fbAuth = firebase.auth();
const fbDb = firebase.firestore();
const googleProvider = new firebase.auth.GoogleAuthProvider();

/* ---- User doc helpers ---- */
async function ensureUserDoc(user) {
  const ref = fbDb.collection('users').doc(user.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({
      email: user.email || '',
      name: user.displayName || '',
      photoURL: user.photoURL || '',
      plan: 'free',
      subscriptionStart: null,
      subscriptionEnd: null,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  }
  return (await ref.get()).data();
}

async function getUserData(uid) {
  const snap = await fbDb.collection('users').doc(uid).get();
  return snap.exists ? snap.data() : null;
}

function isPremium(userData) {
  if (!userData || userData.plan !== 'premium') return false;
  if (!userData.subscriptionEnd) return true;
  const end = userData.subscriptionEnd.toDate ? userData.subscriptionEnd.toDate() : new Date(userData.subscriptionEnd);
  return end > new Date();
}

/* ---- Auth Actions ---- */
async function authSignInWithGoogle() {
  const result = await fbAuth.signInWithPopup(googleProvider);
  return ensureUserDoc(result.user);
}

async function authSignUpWithEmail(name, email, password) {
  const result = await fbAuth.createUserWithEmailAndPassword(email, password);
  await result.user.updateProfile({ displayName: name });
  return ensureUserDoc({ ...result.user, displayName: name });
}

async function authSignInWithEmail(email, password) {
  const result = await fbAuth.signInWithEmailAndPassword(email, password);
  return getUserData(result.user.uid);
}

async function authSignOut() {
  await fbAuth.signOut();
}

function onAuthChange(callback) {
  return fbAuth.onAuthStateChanged(async (user) => {
    if (user) {
      const data = await getUserData(user.uid);
      callback(user, data);
    } else {
      callback(null, null);
    }
  });
}

// Expose to global scope for app.js
window.authModule = {
  signInWithGoogle: authSignInWithGoogle,
  signInWithEmail: authSignInWithEmail,
  signUpWithEmail: authSignUpWithEmail,
  signOut: authSignOut,
  onAuthChange: onAuthChange,
  isPremium: isPremium,
  getUserData: getUserData,
};
