'use client';

import { useState } from 'react';
import { ReportCategories, type ReportCategory } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { XIcon } from './Icons';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/50 p-4 backdrop-blur-xs">
      <div className="animate-rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#e2ddd4] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="eyebrow">Safety report</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#171614]">Report {targetName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1 text-[#6e6a61] hover:bg-[#f5f3ee]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-[#6e6a61]">
          Reports go to moderation. Urgent categories are prioritized for rapid review.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#4a4741]">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="h-4 w-4 accent-[#14533c]"
            />
            <span>Also block this user so we can no longer see each other</span>
          </label>

          {error && <p className="alert-error">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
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
