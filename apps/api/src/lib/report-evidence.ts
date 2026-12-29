import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { HttpError } from '../middleware/error';

interface EvidenceMessage {
  id: string;
  body: string;
}

function evidenceKey() {
  const encoded = process.env.REPORT_EVIDENCE_KEY ?? '';
  if (!/^[a-f0-9]{64}$/i.test(encoded)) {
    throw new HttpError(503, 'EVIDENCE_UNAVAILABLE', 'Moderation evidence storage is unavailable.');
  }
  return Buffer.from(encoded, 'hex');
}

export function sealEvidence(messages: EvidenceMessage[], sessionId: string, recordId: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', evidenceKey(), nonce);
  cipher.setAAD(Buffer.from(JSON.stringify([sessionId, recordId])));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(messages), 'utf8'), cipher.final()]);
  return [sessionId, nonce.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join('.');
}

export function openEvidence(evidence: string, recordId: string): EvidenceMessage[] {
  const [sessionId, nonce, tag, ciphertext] = evidence.split('.');
  const decipher = createDecipheriv('aes-256-gcm', evidenceKey(), Buffer.from(nonce, 'base64'));
  decipher.setAAD(Buffer.from(JSON.stringify([sessionId, recordId])));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8'));
}
