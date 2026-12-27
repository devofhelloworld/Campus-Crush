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
      setMessage('Profile saved.');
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
    return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <form onSubmit={handleSave} className="card space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Profile &amp; visibility</h1>
          <p className="text-xs text-[#5d5b63]">
            Campus: <strong>{user.campus.name}</strong> ({user.email}) — assigned automatically and cannot be edited.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="p-name">Name *</label>
            <input id="p-name" className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-branch">Branch</label>
            <input id="p-branch" className="input" placeholder="e.g. CSE" value={branch} onChange={(e) => setBranch(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-year">Year</label>
            <select id="p-year" className="input" value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Not set</option>
              {[1, 2, 3, 4, 5, 6].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="p-gender">Gender (optional)</label>
            <select id="p-gender" className="input" value={gender} onChange={(e) => setGender(e.target.value as GenderOption | '')}>
              <option value="">Not set</option>
              {GenderOptions.map((g) => <option key={g} value={g}>{g.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="p-photo">Photo URL (https:// only)</label>
          <input id="p-photo" className="input" type="url" placeholder="https://..." value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="p-interests">Interests (comma-separated)</label>
          <input id="p-interests" className="input" placeholder="Music, Robotics, Football" value={interests} onChange={(e) => setInterests(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="p-bio">Bio</label>
          <textarea id="p-bio" className="input min-h-[80px]" maxLength={400} value={bio} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="p-phone">Phone</label>
            <input id="p-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-ig">Instagram URL</label>
            <input id="p-ig" className="input" type="url" placeholder="https://instagram.com/..." value={instagram} onChange={(e) => setInstagram(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-li">LinkedIn URL</label>
            <input id="p-li" className="input" type="url" placeholder="https://linkedin.com/in/..." value={linkedin} onChange={(e) => setLinkedin(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-gh">GitHub URL</label>
            <input id="p-gh" className="input" type="url" placeholder="https://github.com/..." value={github} onChange={(e) => setGithub(e.target.value)} />
          </div>
        </div>

        <div className="border-t border-[#e6e1db] pt-4">
          <h2 className="text-sm font-semibold">Visibility settings</h2>
          <p className="mt-0.5 text-xs text-[#5d5b63]">
            All optional fields are hidden by default. Check only what other campus students may see.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(FIELD_LABELS) as ProfileFieldName[]).map((field) => (
              <label key={field} className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={visibleFields.includes(field)} onChange={() => toggleField(field)} />
                <span>{FIELD_LABELS[field]}</span>
              </label>
            ))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isSearchable} onChange={(e) => setIsSearchable(e.target.checked)} />
            <span>Allow my profile to appear in campus search</span>
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={emailNotificationsEnabled}
              onChange={(e) => setEmailNotificationsEnabled(e.target.checked)}
            />
            <span>Email notifications for matches (security emails are always sent)</span>
          </label>
        </div>

        {message && <p className="text-xs text-emerald-700">{message}</p>}
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>

      <form onSubmit={handleDelete} className="card border-red-200 space-y-3">
        <h2 className="text-base font-semibold text-red-700">Delete account</h2>
        <p className="text-xs text-[#5d5b63]">
          Permanently deletes your account, profile, sessions, and personal data. Type <strong>DELETE</strong> to confirm.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="input sm:max-w-[200px]" placeholder="Type DELETE" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} />
          <button type="submit" disabled={deleting || deleteText !== 'DELETE'} className="btn-danger">
            {deleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </div>
      </form>
    </div>
  );
}
