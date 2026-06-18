import type { VercelRequest } from '@vercel/node';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getAuth } from 'firebase-admin/auth';
import './firebaseAdmin.js';

export async function verifyAuth(req: VercelRequest): Promise<string> {
  const decoded = await verifyAuthToken(req);
  return decoded.uid;
}

export async function verifyAuthToken(req: VercelRequest): Promise<DecodedIdToken> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AuthError('Missing authorization token', 401);
  }
  const token = header.slice(7);
  return getAuth().verifyIdToken(token);
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
