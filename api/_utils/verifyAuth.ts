import type { VercelRequest } from '@vercel/node';
import { getAuth } from 'firebase-admin/auth';
import './firebaseAdmin.js';

export async function verifyAuth(req: VercelRequest): Promise<string> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AuthError('Missing authorization token', 401);
  }
  const token = header.slice(7);
  const decoded = await getAuth().verifyIdToken(token);
  return decoded.uid;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
