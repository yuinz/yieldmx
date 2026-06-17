import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Named Firestore database for this project. Env var can override per-environment.
const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-cd63622d-4afa-4d7c-845b-ac1e9465f9d7';

if (!getApps().length) {
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    credential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
  } else {
    console.warn('[Firebase Admin] FIREBASE_SERVICE_ACCOUNT not set — falling back to application default credentials.');
    credential = applicationDefault();
  }
  initializeApp({ credential });
}

const app = getApps()[0];

export const adminDb = getFirestore(app, FIRESTORE_DATABASE_ID);
