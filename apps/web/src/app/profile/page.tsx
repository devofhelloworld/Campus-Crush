'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  GenderOptions,
  type GenderOption,
  type OwnProfileDTO,
  type ProfileFieldName,
} from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  ShieldIcon,
  TrashIcon,
} from '@/components/Icons';

const FIELD_LABELS: Record<ProfileFieldName, string> = {
  photoUrl: 'Photo',
  branch: 'Branch',
  year: 'Year',
  interests: 'Interests',
  bio: 'Bio',
  phone: 'Phone number',
  socialLinks: 'Social links',
  gender: 'Gender',
};

export default function ProfilePage() {
  const { user, loading, setUser } = useAuth();
  const router = useRouter();

  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('');
  const [interests, setInterests] = useState('');
  const [bio, setBio] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<GenderOption | ''>('');
  const [instagram, setInstagram] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [github, setGithub] = useState('');
  const [isSearchable, setIsSearchable] = useState(true);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [visibleFields, setVisibleFields] = useState<ProfileFieldName[]>([]);
  const [deleteText, setDeleteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) {
      setName(user.name);
      setPhotoUrl(user.photoUrl || '');
      setBranch(user.branch || '');
      setYear(user.year ? String(user.year) : '');
      setInterests(user.interests.join(', '));
      setBio(user.bio || '');
      setPhone(user.phone || '');
      setGender(user.gender || '');
      setInstagram(user.socialLinks?.instagram || '');
      setLinkedin(user.socialLinks?.linkedin || '');
      setGithub(user.socialLinks?.github || '');
      setIsSearchable(user.isSearchable);
      setEmailNotificationsEnabled(user.emailNotificationsEnabled);
      setVisibleFields(user.visibleFields);
    }
  }, [loading, user, router]);

  function toggleField(field: ProfileFieldName) {
    setVisibleFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await api<{ profile: OwnProfileDTO }>('/api/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          photoUrl: photoUrl.trim() || null,
          branch: branch.trim() || null,
          year: year ? Number(year) : null,
          interests: interests
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          bio: bio.trim() || null,
          phone: phone.trim() || null,
          gender: gender || null,
          socialLinks: {
            ...(instagram.trim() ? { instagram: instagram.trim() } : {}),
            ...(linkedin.trim() ? { linkedin: linkedin.trim() } : {}),
            ...(github.trim() ? { github: github.trim() } : {}),
          },
          isSearchable,
          emailNotificationsEnabled,
          visibleFields,
        }),
      });
      setUser(res.profile);
      setMessage('Profile & privacy settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setDeleting(true);
    setError('');
    try {
      await api('/api/auth/account', {
        method: 'DELETE',
        body: JSON.stringify({ confirmation: deleteText }),
      });
      setUser(null);
      router.push('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  }

  if (loading || !user) {
    return <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="animate-rise mx-auto max-w-2xl space-y-6">
      {/* Editorial Identity Header with Live Visibility Meter */}
      <section className="relative overflow-hidden rounded-3xl border border-[#c3ddd0] bg-gradient-to-br from-[#e8f2ec]/80 via-white to-[#f4f9f6] p-5 sm:p-6">
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={name || user.name} src={photoUrl || null} size="lg" />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14533c]">
                <ShieldIcon className="h-3.5 w-3.5" />
                <span>{user.campus.name} · Locked</span>
              </div>
              <h1 className="mt-0.5 truncate text-2xl font-bold tracking-tight text-[#171614]">
                Profile &amp; privacy
              </h1>
              <p className="truncate text-xs text-[#6e6a61]">{user.email}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#c3ddd0] bg-white/90 px-3.5 py-2.5 text-right">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
              {visibleFields.length}/8 default visible
            </p>
            <div className="mt-1.5 flex items-center justify-end gap-1" aria-hidden="true">
              {Array.from({ length: 8 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    i < visibleFields.length ? 'bg-[#14533c]' : 'bg-[#e2ddd4]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Details */}
        <section className="card space-y-4">
          <div className="flex items-center justify-between border-b border-[#ece8e0] pb-3">
            <h2 className="font-display text-lg font-bold text-[#171614]">About you</h2>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
              01 · Identity
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-name">Display name *</label>
              <input
                id="p-name"
                className="input"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="p-branch">Branch</label>
              <input
                id="p-branch"
                className="input"
                placeholder="e.g. CSE"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="p-year">Year</label>
              <select id="p-year" className="input" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Not set</option>
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <option key={y} value={y}>Year {y}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-gender">Gender (optional)</label>
              <select
                id="p-gender"
                className="input"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption | '')}
              >
                <option value="">Not set</option>
                {GenderOptions.map((g) => (
                  <option key={g} value={g}>{g.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="p-photo">Photo URL (https:// only)</label>
            <input
              id="p-photo"
              className="input"
              type="url"
              placeholder="https://..."
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="p-interests">Interests (comma-separated)</label>
            <input
              id="p-interests"
              className="input"
              placeholder="Design, Badminton, Synth, Robotics"
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="label" htmlFor="p-bio">Bio</label>
              <span className="font-mono text-[10px] text-[#969187]">{bio.length}/400</span>
            </div>
            <textarea
              id="p-bio"
              className="input min-h-[88px]"
              maxLength={400}
              placeholder="A short note about yourself…"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
        </section>

        {/* Section 2: Contact & Socials */}
        <section className="card space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-[#ece8e0] pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#171614] sm:text-lg">Contact &amp; links</h2>
              <p className="hidden text-xs text-[#6e6a61] sm:block">Hidden by default unless enabled below or via friend presets.</p>
            </div>
            <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
              02 · Contact
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-phone">Phone</label>
              <input id="p-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="p-ig">Instagram URL</label>
              <input
                id="p-ig"
                className="input"
                type="url"
                placeholder="https://instagram.com/..."
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="p-li">LinkedIn URL</label>
              <input
                id="p-li"
                className="input"
                type="url"
                placeholder="https://linkedin.com/in/..."
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="p-gh">GitHub URL</label>
              <input
                id="p-gh"
                className="input"
                type="url"
                placeholder="https://github.com/..."
                value={github}
                onChange={(e) => setGithub(e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Section 3: Privacy Visibility Matrix */}
        <section className="card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece8e0] pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#171614] sm:text-lg">Default visibility</h2>
              <p className="hidden text-xs text-[#6e6a61] sm:block">
                Tap any field to toggle whether campus search users can see it.
              </p>
            </div>
            <span className="rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#14533c]">
              03 · {visibleFields.length}/8 visible
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(Object.keys(FIELD_LABELS) as ProfileFieldName[]).map((field) => {
              const active = visibleFields.includes(field);
              return (
                <button
                  key={field}
                  type="button"
                  onClick={() => toggleField(field)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                    active
                      ? 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]'
                      : 'border-[#e2ddd4] bg-[#faf9f6] text-[#6e6a61] hover:border-[#cbc4b8]'
                  }`}
                >
                  <span className="truncate">{FIELD_LABELS[field]}</span>
                  {active ? (
                    <EyeIcon className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <EyeOffIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 border-t border-[#ece8e0] pt-4">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#ece8e0] bg-[#faf9f6] p-3.5">
              <div>
                <p className="text-sm font-medium text-[#171614]">Appear in campus search</p>
                <p className="text-xs text-[#6e6a61]">Allow verified peers at your campus to find you.</p>
              </div>
              <input
                type="checkbox"
                checked={isSearchable}
                onChange={(e) => setIsSearchable(e.target.checked)}
                className="h-4 w-4 accent-[#14533c]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#ece8e0] bg-[#faf9f6] p-3.5">
              <div>
                <p className="text-sm font-medium text-[#171614]">Match email notifications</p>
                <p className="text-xs text-[#6e6a61]">Security &amp; moderation emails are always sent.</p>
              </div>
              <input
                type="checkbox"
                checked={emailNotificationsEnabled}
                onChange={(e) => setEmailNotificationsEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#14533c]"
              />
            </label>
          </div>

          {message && (
            <p className="alert-success">
              <CheckIcon className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </p>
          )}
          {error && <p className="alert-error">{error}</p>}

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-pine w-full py-3 sm:w-auto sm:px-7">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </section>
      </form>

      {/* Danger Zone */}
      <form onSubmit={handleDelete} className="card space-y-3 border-red-200 bg-red-50/40">
        <div className="flex items-center gap-2 text-red-700">
          <TrashIcon className="h-4 w-4" />
          <h2 className="font-display text-base font-bold">Danger zone — Delete account</h2>
        </div>
        <p className="text-xs leading-relaxed text-[#6e6a61]">
          Permanently removes your account, profile, sessions, and personal data. Type{' '}
          <strong className="font-mono text-[#171614]">DELETE</strong> to confirm.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className="input font-mono sm:max-w-[200px]"
            placeholder="Type DELETE"
            value={deleteText}
            onChange={(e) => setDeleteText(e.target.value)}
          />
          <button
            type="submit"
            disabled={deleting || deleteText !== 'DELETE'}
            className="btn-danger"
          >
            {deleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </div>
      </form>
    </div>
  );
}
