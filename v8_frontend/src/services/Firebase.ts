import { initializeApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, disableNetwork } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyCN_deLJNlLlv6-7J1P5LohK7dSgtInQgU",
  authDomain: "cascadiaem-event-manager.firebaseapp.com",
  projectId: "cascadiaem-event-manager",
  storageBucket: "cascadiaem-event-manager.firebasestorage.app",
  messagingSenderId: "657401392495",
  appId: "1:657401392495:web:b2a3a7fbc8f39afbee8c9a"
};

// Initialize Firebase Core
const app = initializeApp(firebaseConfig);

// Initialize Services with Multi-Tab Offline Persistent Cache
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

export const auth = getAuth(app);

// 🚨 HARDCODE DISABLE NETWORK & AUTH RETRY LOOPS (PREVENT PORT 9099 ERRORS)
console.log("🚫 [FIREBASE HARD LOCKDOWN]: Skip emulator connections & disable network unconditionally.");
disableNetwork(db)
  .then(() => {
    console.log("✅ [FIRESTORE]: Network communication hard-disabled. Running strictly offline.");
  })
  .catch((err) => {
    console.error("🚨 [FIRESTORE]: Failed to disable network:", err);
  });
