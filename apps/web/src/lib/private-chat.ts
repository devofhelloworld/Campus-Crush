'use client';

import { MESSAGE_MAX_LENGTH, type ChatDeviceDTO, type EncryptedMessageInput, type MessagePrivacyDTO } from '@campus-crush/shared';
import { encodeMessageBytes, openMessage, sealMessage } from '@campus-crush/shared/message-crypto';
import { api } from './api';

interface LocalDevice extends ChatDeviceDTO {
  keys: CryptoKeyPair;
}

interface SessionDevices {
  mine: ChatDeviceDTO[];
  partner: ChatDeviceDTO[];
}

export function chatSessionPath(sessionId: string, anonymous: boolean) {
  return `/api/${anonymous ? 'anonymous' : 'chat'}/sessions/${sessionId}`;
}

const devices = new Map<string, Promise<LocalDevice>>();
const directories = new Map<string, Promise<SessionDevices>>();
const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

async function messageCommitment(sessionId: string, id: string, body: string, salt: string) {
  const input = new TextEncoder().encode(JSON.stringify([sessionId, id, body, salt]));
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', input)));
}

function sessionDirectory(userId: string, sessionId: string, anonymous: boolean, refresh = false) {
  const path = `${chatSessionPath(sessionId, anonymous)}/devices`;
  const key = JSON.stringify([userId, path]);
  const cached = directories.get(key);
  if (cached && !refresh) return cached;
  const request = api<SessionDevices>(path, { cache: 'no-store' }).catch((error) => {
    if (directories.get(key) === request) directories.delete(key);
    throw error;
  });
  directories.set(key, request);
  return request;
}

function confirmPartnerDevices(userId: string, sessionId: string, partner: ChatDeviceDTO[]) {
  const key = `mutual-chat-peers:${userId}:${sessionId}`;
  const previouslyTrusted = localStorage.getItem(key);
  const known = new Set<string>(previouslyTrusted ? JSON.parse(previouslyTrusted) as string[] : []);
  const current = partner.map(({ publicKey }) => publicKey);
  if (previouslyTrusted && current.some((publicKey) => !known.has(publicKey))
    && !window.confirm('Your chat partner has a new encryption key. Continue only if you trust the change. Send to this device?')) {
    throw new Error('Message held because the partner’s encryption key changed.');
  }
  localStorage.setItem(key, JSON.stringify(current));
}

function deviceDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('mutual-chat-devices', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('devices');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function getOrCreateDevice(storageKey: string): Promise<LocalDevice> {
  if (!globalThis.crypto?.subtle) throw new Error('Encrypted chat needs HTTPS and a supported browser.');
  const database = await deviceDatabase();
  try {
    const read = () => new Promise<LocalDevice | undefined>((resolve, reject) => {
      const request = database.transaction('devices').objectStore('devices').get(storageKey);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const existing = await read();
    if (existing) return existing;

    const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    const device = {
      id: crypto.randomUUID(),
      publicKey: encodeMessageBytes(await crypto.subtle.exportKey('raw', keys.publicKey)),
      keys,
    };
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('devices', 'readwrite');
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
        transaction.objectStore('devices').add(device, storageKey);
      });
      return device;
    } catch (err) {
      const concurrentDevice = await read();
      if (concurrentDevice) return concurrentDevice;
      throw err;
    }
  } finally {
    database.close();
  }
}

export function chatDevice(userId: string, anonymousSessionId?: string): Promise<LocalDevice> {
  const storageKey = JSON.stringify([userId, anonymousSessionId ?? null]);
  const pending = devices.get(storageKey);
  if (pending) return pending;

  const registration = getOrCreateDevice(storageKey).then(async (device) => {
    const path = anonymousSessionId ? chatSessionPath(anonymousSessionId, true) : '/api/chat';
    await api(`${path}/devices`, {
      method: 'POST',
      body: JSON.stringify({ id: device.id, publicKey: device.publicKey }),
    });
    return device;
  }).catch((error) => {
    devices.delete(storageKey);
    throw error;
  });
  devices.set(storageKey, registration);
  return registration;
}

export async function encryptChatMessage(
  userId: string, sessionId: string, anonymous: boolean, body: string, viewOnce: boolean,
): Promise<EncryptedMessageInput> {
  const device = await chatDevice(userId, anonymous ? sessionId : undefined);
  const { mine, partner } = await sessionDirectory(userId, sessionId, anonymous, true);
  if (!partner.length) throw new Error('Your chat partner needs to open chat on their device before you can send.');
  confirmPartnerDevices(userId, sessionId, partner);
  const id = crypto.randomUUID();
  const salt = hex(crypto.getRandomValues(new Uint8Array(32)));
  const evidenceCommitment = await messageCommitment(sessionId, id, body, salt);
  const payload = salt + body;
  const context = { sessionId, messageId: id, viewOnce };
  const recipients = viewOnce ? partner : [...mine, ...partner];
  return {
    id, viewOnce, evidenceCommitment, senderDeviceId: device.id,
    boxes: await Promise.all(recipients.map((recipient) => sealMessage(payload, recipient, context, device.keys))),
  };
}

export type PrivateMessage = MessagePrivacyDTO & { id: string; sessionId: string; body: string };
export interface OpenedMessage {
  body: string;
  salt?: string;
}

export async function decryptChatMessage(message: PrivateMessage, userId: string, anonymous: boolean): Promise<OpenedMessage> {
  if (!message.sealed) return { body: message.body };
  const device = await chatDevice(userId, anonymous && message.sealed.senderPublicKey ? message.sessionId : undefined);
  const box = message.sealed.boxes.find(({ deviceId }) => deviceId === device.id);
  if (!box) throw new Error('This message is unavailable on this device.');
  const sender = message.sealed.senderPublicKey;
  if (sender) {
    const knownSender = ({ mine, partner }: SessionDevices) =>
      [...mine, ...partner].some(({ publicKey }) => publicKey === sender);
    if (!knownSender(await sessionDirectory(userId, message.sessionId, anonymous))
      && !knownSender(await sessionDirectory(userId, message.sessionId, anonymous, true))) {
      throw new Error('This message came from an unknown encryption key.');
    }
  }
  const text = await openMessage(box, {
    sessionId: message.sessionId, messageId: message.id, viewOnce: Boolean(message.viewOnce),
  }, device.keys, message.sealed.senderPublicKey);
  if (!message.sealed.evidenceCommitment) {
    if (!message.sealed.senderPublicKey) return { body: text };
    throw new Error('Invalid encrypted message.');
  }
  const salt = text.slice(0, 64);
  const body = text.slice(64);
  if (!/^[a-f0-9]{64}$/.test(salt) || !body.trim() || body.length > MESSAGE_MAX_LENGTH
    || await messageCommitment(message.sessionId, message.id, body, salt) !== message.sealed.evidenceCommitment) {
    throw new Error('Invalid encrypted message.');
  }
  return { body, salt };
}
