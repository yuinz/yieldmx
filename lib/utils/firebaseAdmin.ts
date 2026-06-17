import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// firebase-applet-config.json is gitignored and not available in Vercel.
// All server-side config comes from environment variables.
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
const databaseId = process.env.FIRESTORE_DATABASE_ID;

export const adminDb = databaseId
  ? getFirestore(app, databaseId)
  : getFirestore(app);
