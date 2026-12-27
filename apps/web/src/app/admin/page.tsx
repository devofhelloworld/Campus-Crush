'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

type Tab = 'reports' | 'users' | 'campuses' | 'audit';

interface AdminReport {
  id: string;
  targetType: string;
  targetId: string;
  category: string;
  description: string | null;
  isUrgent: boolean;
  urgentDeadlineAt: string | null;
  status: string;
  createdAt: string;
  reporter: { email: string; profile: { name: string } | null } | null;
}

interface AdminUser {
  id: string;
  email: string;
  role: string;
  status: string;
  campus: { name: string };
  profile: { name: string } | null;
  _count: { warningsReceived: number };
}

interface AdminCampus {
  id: string;
  name: string;
  city: string;
  emailDomain: string;
  isApproved: boolean;
  _count: { users: number };
}

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  createdAt: string;
  admin: { email: string } | null;
}

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('reports');
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [campuses, setCampuses] = useState<AdminCampus[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [newCampus, setNewCampus] = useState({ name: '', city: '', emailDomain: '' });

  const loadTab = useCallback(async (active: Tab) => {
    setError('');
    try {
      if (active === 'reports') {
        const d = await api<{ reports: AdminReport[] }>('/api/admin/reports');
        setReports(d.reports);
      } else if (active === 'users') {
        const d = await api<{ users: AdminUser[] }>('/api/admin/users');
        setUsers(d.users);
      } else if (active === 'campuses') {
        const d = await api<{ campuses: AdminCampus[] }>('/api/admin/campuses');
        setCampuses(d.campuses);
      } else {
        const d = await api<{ logs: AuditEntry[] }>('/api/admin/audit-logs');
        setLogs(d.logs);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load admin data.');
    }
  }, []);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'ADMIN')) {
      router.replace('/home');
      return;
    }
    if (user?.role === 'ADMIN') void loadTab(tab);
  }, [loading, user, router, tab, loadTab]);

  async function updateReport(id: string, status: string) {
    await api(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice(`Report marked ${status}.`);
    void loadTab('reports');
  }

  async function warnUser(id: string) {
    const reason = window.prompt('Warning reason:');
    if (!reason) return;
    await api(`/api/admin/users/${id}/warn`, { method: 'POST', body: JSON.stringify({ reason }) });
    setNotice('Warning issued.');
    void loadTab('users');
  }

  async function toggleSuspend(u: AdminUser) {
    if (u.status === 'SUSPENDED') {
      await api(`/api/admin/users/${u.id}/reactivate`, { method: 'POST' });
      setNotice('User reactivated.');
    } else {
      const reason = window.prompt('Suspension reason:');
      if (!reason) return;
      await api(`/api/admin/users/${u.id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) });
      setNotice('User suspended and sessions revoked.');
    }
    void loadTab('users');
  }

  async function toggleCampus(c: AdminCampus) {
    await api(`/api/admin/campuses/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isApproved: !c.isApproved }),
    });
    void loadTab('campuses');
  }

  async function addCampus(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/api/admin/campuses', {
        method: 'POST',
        body: JSON.stringify({ ...newCampus, isApproved: false }),
      });
      setNewCampus({ name: '', city: '', emailDomain: '' });
      setNotice('Campus added (pending approval).');
      void loadTab('campuses');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add campus.');
    }
  }

  if (loading || !user || user.role !== 'ADMIN') {
    return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;
  }

  const tabClass = (t: Tab) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? 'bg-[#c83e59] text-white' : 'bg-white border border-[#e6e1db] text-[#4a4850]'}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Admin console</h1>
        <div className="flex flex-wrap gap-2">
          {(['reports', 'users', 'campuses', 'audit'] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={tabClass(t)}>
              {t === 'audit' ? 'Audit log' : t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? <p className="card text-sm text-[#5d5b63]">No reports yet.</p> : reports.map((r) => (
            <div key={r.id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {r.isUrgent && <span className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-medium text-white">URGENT</span>}
                  <span className="font-semibold text-sm">{r.category}</span>
                  <span className="rounded bg-[#f4f1ed] px-2 py-0.5 text-[11px]">{r.status}</span>
                </div>
                <span className="text-xs text-[#5d5b63]">{new Date(r.createdAt).toLocaleString()}</span>
              </div>
              <p className="text-xs text-[#5d5b63]">
                Target: {r.targetType} ({r.targetId}) · Reporter: {r.reporter?.email ?? 'Deleted user'}
              </p>
              {r.description && <p className="text-sm">{r.description}</p>}
              {r.urgentDeadlineAt && (
                <p className="text-xs text-red-700">SLA deadline: {new Date(r.urgentDeadlineAt).toLocaleString()}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button onClick={() => updateReport(r.id, 'UNDER_REVIEW')} className="btn-secondary py-1 text-xs">Mark reviewing</button>
                <button onClick={() => updateReport(r.id, 'RESOLVED')} className="btn-primary py-1 text-xs">Resolve</button>
                <button onClick={() => updateReport(r.id, 'DISMISSED')} className="btn-secondary py-1 text-xs">Dismiss</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-[#e6e1db] text-[#5d5b63]">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Warnings</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[#f0ece7] last:border-0">
                  <td className="py-2.5 pr-3 font-medium">{u.profile?.name ?? '—'}</td>
                  <td className="py-2.5 pr-3">{u.email}</td>
                  <td className="py-2.5 pr-3">{u.status}</td>
                  <td className="py-2.5 pr-3">{u._count.warningsReceived}</td>
                  <td className="py-2.5 flex flex-nowrap gap-2">
                    <button onClick={() => warnUser(u.id)} className="btn-secondary py-1 px-2 text-xs">Warn</button>
                    {u.id !== user.userId && (
                      <button onClick={() => toggleSuspend(u)} className={u.status === 'SUSPENDED' ? 'btn-secondary py-1 px-2 text-xs' : 'btn-danger py-1 px-2 text-xs'}>
                        {u.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'campuses' && (
        <div className="space-y-4">
          <form onSubmit={addCampus} className="card grid gap-3 sm:grid-cols-4">
            <input className="input" required placeholder="Campus name" value={newCampus.name} onChange={(e) => setNewCampus({ ...newCampus, name: e.target.value })} />
            <input className="input" required placeholder="City" value={newCampus.city} onChange={(e) => setNewCampus({ ...newCampus, city: e.target.value })} />
            <input className="input" required placeholder="domain.ac.in" value={newCampus.emailDomain} onChange={(e) => setNewCampus({ ...newCampus, emailDomain: e.target.value })} />
            <button type="submit" className="btn-primary">Add domain</button>
          </form>
          <div className="space-y-2">
            {campuses.map((c) => (
              <div key={c.id} className="card flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-semibold">{c.name} <span className="font-normal text-[#5d5b63]">({c.emailDomain})</span></p>
                  <p className="text-xs text-[#5d5b63]">{c.city} · {c._count.users} users · {c.isApproved ? 'Approved' : 'Pending'}</p>
                </div>
                <button onClick={() => toggleCampus(c)} className={c.isApproved ? 'btn-secondary py-1.5 text-xs' : 'btn-primary py-1.5 text-xs'}>
                  {c.isApproved ? 'Revoke' : 'Approve'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card space-y-2">
          {logs.length === 0 ? <p className="text-sm text-[#5d5b63]">No admin actions logged yet.</p> : logs.map((l) => (
            <div key={l.id} className="flex flex-wrap justify-between gap-2 border-b border-[#f0ece7] pb-2 text-xs last:border-0">
              <span><strong>{l.action}</strong> on {l.targetType}{l.targetId ? ` (${l.targetId})` : ''} · {l.admin?.email ?? 'Deleted admin'}</span>
              <span className="text-[#5d5b63]">{new Date(l.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
