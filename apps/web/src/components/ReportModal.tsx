'use client';

import { useState } from 'react';
import { ReportCategories, type ReportCategory } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  HARASSMENT: 'Harassment or bullying',
  IMPERSONATION: 'Impersonation',
  SPAM: 'Spam or scam',
  NON_CONSENSUAL_IMAGERY: 'Non-consensual intimate imagery (urgent)',
  UNDERAGE: 'Suspected underage user (urgent)',
  OTHER: 'Other safety concern',
};

interface Props {
  targetId: string;
  targetName: string;
  onClose: () => void;
  onSubmitted?: (message: string) => void;
}

export function ReportModal({ targetId, targetName, onClose, onSubmitted }: Props) {
  const [category, setCategory] = useState<ReportCategory>('HARASSMENT');
  const [description, setDescription] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await api<{ message: string }>('/api/safety/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType: 'PROFILE', targetId, category, description }),
      });
      if (alsoBlock) {
        await api('/api/safety/blocks', {
          method: 'POST',
          body: JSON.stringify({ userId: targetId }),
        });
      }
      onSubmitted?.(res.message);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#e6e1db] bg-white p-5 shadow-lg">
        <h2 className="text-base font-semibold">Report {targetName}</h2>
        <p className="mt-1 text-xs text-[#5d5b63]">
          Reports go to moderation. Urgent categories are prioritized for rapid review.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="label" htmlFor="report-category">Reason</label>
            <select
              id="report-category"
              className="input"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
            >
              {ReportCategories.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="report-description">Details (optional)</label>
            <textarea
              id="report-description"
              className="input min-h-[88px]"
              maxLength={1500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share context that helps moderation review this."
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#4a4850]">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="rounded border-[#e6e1db]"
            />
            Also block this user so we can no longer see each other
          </label>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-danger">
              {submitting ? 'Submitting…' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
