import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Safe diagnostic endpoint — reports environment/credential health WITHOUT
 * exposing secret values. Remove once the deployment issue is resolved.
 */
export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const report: Record<string, unknown> = {};

  // 1. Is the service account env var present?
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  report.FIREBASE_SERVICE_ACCOUNT_present = Boolean(raw);
  report.FIREBASE_SERVICE_ACCOUNT_length = raw ? raw.length : 0;

  // 2. Does it parse as JSON, and does it have the expected fields?
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      report.service_account_parses = true;
      report.has_project_id = Boolean(parsed.project_id);
      report.has_client_email = Boolean(parsed.client_email);
      report.has_private_key = Boolean(parsed.private_key);
      report.private_key_has_newlines = typeof parsed.private_key === 'string' && parsed.private_key.includes('\n');
      report.project_id = parsed.project_id ?? null;
    } catch (err) {
      report.service_account_parses = false;
      report.parse_error = err instanceof Error ? err.message : String(err);
    }
  }

  report.FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || '(not set — using hardcoded fallback)';
  report.NOWPAYMENTS_API_KEY_present = Boolean(process.env.NOWPAYMENTS_API_KEY);

  // 3. Can we actually initialize Admin + read Firestore?
  try {
    const { adminDb } = await import('../_utils/firebaseAdmin.js');
    await adminDb.doc('settings/yield_display').get();
    report.firestore_read = 'OK';
  } catch (err) {
    report.firestore_read = 'FAILED';
    report.firestore_error = err instanceof Error ? err.message : String(err);
  }

  return res.status(200).json(report);
}
