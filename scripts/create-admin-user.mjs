/**
 * One-time: create or update the admin Firebase Auth user.
 * Usage (do not commit passwords):
 *   ADMIN_SETUP_EMAIL=dwightsyeve49@gmail.com ADMIN_SETUP_PASSWORD='your-password' node scripts/create-admin-user.mjs
 */
import dotenv from 'dotenv';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

dotenv.config({ path: '.env.local' });
dotenv.config();

const email = process.env.ADMIN_SETUP_EMAIL;
const password = process.env.ADMIN_SETUP_PASSWORD;

if (!email || !password) {
  console.error('Set ADMIN_SETUP_EMAIL and ADMIN_SETUP_PASSWORD env vars.');
  process.exit(1);
}

if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
  console.error('FIREBASE_SERVICE_ACCOUNT missing from .env');
  process.exit(1);
}

if (!getApps().length) {
  initializeApp({
    credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
  });
}

const auth = getAuth();

try {
  const existing = await auth.getUserByEmail(email);
  await auth.updateUser(existing.uid, { password, emailVerified: true });
  console.log(`Updated password for existing admin user: ${email} (uid: ${existing.uid})`);
} catch (err) {
  if (err.code === 'auth/user-not-found') {
    const user = await auth.createUser({ email, password, emailVerified: true });
    console.log(`Created admin user: ${email} (uid: ${user.uid})`);
  } else {
    throw err;
  }
}

console.log('Admin login: open /admin and sign in with that email + password.');
