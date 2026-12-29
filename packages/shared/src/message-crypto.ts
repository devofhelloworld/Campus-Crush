import { Aes256Gcm, CipherSuite, DhkemP256HkdfSha256, HkdfSha256 } from '@hpke/core';
import type { MessageBox } from './index';

const suite = new CipherSuite({
  kem: new DhkemP256HkdfSha256(),
  kdf: new HkdfSha256(),
  aead: new Aes256Gcm(),
});
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const info = encoder.encode('Mutual message encryption v1');

export function encodeMessageBytes(bytes: ArrayBuffer): string {
  return btoa(Array.from(new Uint8Array(bytes), (byte) => String.fromCharCode(byte)).join(''));
}

export function decodeMessageBytes(encoded: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(encoded), (byte) => byte.charCodeAt(0));
}

export function importMessagePublicKey(encoded: string): Promise<CryptoKey> {
  return suite.kem.deserializePublicKey(decodeMessageBytes(encoded));
}

export interface MessageContext {
  sessionId: string;
  messageId: string;
  viewOnce: boolean;
}

function messageMetadata(context: MessageContext, deviceId: string) {
  return encoder.encode(JSON.stringify([context.sessionId, context.messageId, context.viewOnce, deviceId]));
}

export async function sealMessage(
  body: string,
  device: { id: string; publicKey: string },
  context: MessageContext,
  senderKey?: CryptoKeyPair,
): Promise<MessageBox> {
  const recipientPublicKey = await importMessagePublicKey(device.publicKey);
  const { enc, ct } = await suite.seal(
    { recipientPublicKey, senderKey, info },
    encoder.encode(body),
    messageMetadata(context, device.id),
  );
  return { deviceId: device.id, encapsulatedKey: encodeMessageBytes(enc), ciphertext: encodeMessageBytes(ct) };
}

export async function openMessage(
  box: MessageBox,
  context: MessageContext,
  recipientKey: CryptoKeyPair,
  senderKey: string | null,
): Promise<string> {
  const senderPublicKey = senderKey ? await importMessagePublicKey(senderKey) : undefined;
  const bytes = await suite.open(
    { recipientKey, senderPublicKey, enc: decodeMessageBytes(box.encapsulatedKey), info },
    decodeMessageBytes(box.ciphertext),
    messageMetadata(context, box.deviceId),
  );
  return decoder.decode(bytes);
}
