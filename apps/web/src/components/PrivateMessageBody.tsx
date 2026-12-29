'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { chatDevice, chatSessionPath, decryptChatMessage, type OpenedMessage, type PrivateMessage } from '@/lib/private-chat';

interface Props {
  message: PrivateMessage;
  userId: string;
  outgoing: boolean;
  anonymous?: boolean;
  onOpened?: (messageId: string, message: OpenedMessage) => void;
}

export function PrivateMessageBody({ message, userId, outgoing, anonymous = false, onOpened }: Props) {
  const [body, setBody] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!message.sealed || message.viewOnce) return;
    let active = true;
    void decryptChatMessage(message, userId, anonymous)
      .then(({ body: text }) => { if (active) setBody(text); })
      .catch(() => { if (active) setError('Unavailable on this device'); });
    return () => { active = false; };
  }, [message, userId, anonymous]);

  async function reveal() {
    setOpening(true);
    setError('');
    try {
      const device = await chatDevice(userId, anonymous ? message.sessionId : undefined);
      const path = chatSessionPath(message.sessionId, anonymous);
      const data = await api<{ message: PrivateMessage }>(`${path}/messages/${message.id}/view`, {
        method: 'POST', body: JSON.stringify({ deviceId: device.id }), cache: 'no-store',
      });
      setOpened(true);
      const content = await decryptChatMessage(data.message, userId, anonymous);
      setBody(content.body);
      onOpened?.(message.id, content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This message could not be opened.');
    } finally {
      setOpening(false);
    }
  }

  if (!message.viewOnce) return message.sealed ? body ?? (error || 'Opening encrypted message…') : message.body;
  if (body !== null) {
    return (
      <div className="space-y-2">
        <p>{body}</p>
        <button type="button" className="text-xs underline" onClick={() => setBody(null)}>Close message</button>
      </div>
    );
  }
  if (error) return <span role="status">{error}</span>;
  if (opened || message.viewed) return <span className="italic">Opened</span>;
  if (outgoing) return <span className="italic">View-once message</span>;
  return (
    <button type="button" className="font-semibold underline" disabled={opening} onClick={() => void reveal()}>
      {opening ? 'Opening…' : 'Open once'}
    </button>
  );
}
