import { initializeApp, getApps, cert, applicationDefault, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

if (!getApps().length) {
  try {
    let credential;
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      credential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
    } else {
      console.warn('FIREBASE_SERVICE_ACCOUNT not set in env. Falling back to application default credentials.');
      credential = applicationDefault();
    }

    initializeApp({ credential });
  } catch (error) {
    console.error('Firebase admin initialization error', error);
  }
}

const adminApp = getApps()[0] ?? getApp();
const databaseId = firebaseConfig.firestoreDatabaseId || process.env.FIRESTORE_DATABASE_ID;

export const adminDb = databaseId
  ? getFirestore(adminApp, databaseId)
  : getFirestore(adminApp);
