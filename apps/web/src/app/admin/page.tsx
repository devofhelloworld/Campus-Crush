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
  hasEvidence?: boolean;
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
  const [openedEvidence, setOpenedEvidence] = useState<{ reportId: string; messages: { id: string; body: string }[] } | null>(null);

  async function viewEvidence(reportId: string) {
    setError('');
    try {
      const data = await api<{ evidence: { id: string; body: string }[] }>(`/api/admin/reports/${reportId}`, { cache: 'no-store' });
      setOpenedEvidence({ reportId, messages: data.evidence });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load moderation evidence.');
    }
  }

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
    return <div className="h-72 animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="animate-rise space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-[#2f363c] bg-[#1d2226] p-5 text-white sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-[#14533c]/40 blur-3xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6dd3a6]">
              Moderation console
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Admin dashboard
            </h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['reports', 'users', 'campuses', 'audit'] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  tab === t
                    ? 'bg-white text-[#171614]'
                    : 'border border-white/15 bg-white/8 text-[#cfd6dc] hover:bg-white/15 hover:text-white'
                }`}
              >
                {t === 'audit' ? 'Audit log' : t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#9ba5ad]">Reports</p>
            <p className="mt-0.5 font-display text-lg font-bold">{reports.length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#9ba5ad]">Urgent</p>
            <p className="mt-0.5 font-display text-lg font-bold text-red-300">
              {reports.filter((r) => r.isUrgent && r.status !== 'RESOLVED' && r.status !== 'DISMISSED').length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#9ba5ad]">Campuses</p>
            <p className="mt-0.5 font-display text-lg font-bold">
              {campuses.length > 0 ? campuses.length : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#9ba5ad]">Users</p>
            <p className="mt-0.5 font-display text-lg font-bold">
              {users.length > 0 ? users.length : '—'}
            </p>
          </div>
        </div>
      </section>

      {notice && <p className="alert-success">{notice}</p>}
      {error && <p className="alert-error">{error}</p>}

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="card py-10 text-center text-sm text-[#6e6a61]">No reports yet.</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="card space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.isUrgent && (
                      <span className="rounded-full bg-red-600 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
                        URGENT
                      </span>
                    )}
                    <span className="font-display text-sm font-bold text-[#171614]">{r.category}</span>
                    <span className="rounded-full border border-[#e2ddd4] bg-[#f5f3ee] px-2.5 py-0.5 font-mono text-[10px] text-[#4a4741]">
                      {r.status}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#6e6a61]">
                    {new Date(r.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-[#6e6a61]">
                  Target: {r.targetType} ({r.targetId}) · Reporter: {r.reporter?.email ?? 'Deleted user'}
                </p>
                {r.description && <p className="text-sm text-[#4a4741]">{r.description}</p>}
                {openedEvidence?.reportId === r.id && (
                  <div className="space-y-2 rounded-xl border border-line p-3">
                    <p className="text-sm font-semibold">Messages supplied by the reporter</p>
                    {openedEvidence.messages.map(({ id, body }) => (
                      <p key={id} className="text-sm whitespace-pre-wrap break-words">{body}</p>
                    ))}
                  </div>
                )}
                {r.urgentDeadlineAt && (
                  <p className="font-mono text-[11px] font-medium text-red-700">
                    SLA deadline: {new Date(r.urgentDeadlineAt).toLocaleString()}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {r.hasEvidence && (
                    <button
                      type="button"
                      className="btn-secondary py-1.5 px-3 text-xs"
                      onClick={() => openedEvidence?.reportId === r.id ? setOpenedEvidence(null) : void viewEvidence(r.id)}
                    >
                      {openedEvidence?.reportId === r.id ? 'Hide evidence' : 'View evidence'}
                    </button>
                  )}
                  <button onClick={() => updateReport(r.id, 'UNDER_REVIEW')} className="btn-secondary py-1.5 px-3 text-xs">
                    Mark reviewing
                  </button>
                  <button onClick={() => updateReport(r.id, 'RESOLVED')} className="btn-pine py-1.5 px-3 text-xs">
                    Resolve
                  </button>
                  <button onClick={() => updateReport(r.id, 'DISMISSED')} className="btn-secondary py-1.5 px-3 text-xs">
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-b border-[#ece8e0] bg-[#faf9f6] font-mono text-[10px] uppercase tracking-wider text-[#6e6a61]">
              <tr>
                <th className="py-3 pl-5 pr-3">Name</th>
                <th className="py-3 pr-3">Email</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3 pr-3">Warnings</th>
                <th className="py-3 pr-5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[#ece8e0] last:border-0">
                  <td className="py-3 pl-5 pr-3 font-semibold text-[#171614]">{u.profile?.name ?? '—'}</td>
                  <td className="py-3 pr-3 font-mono text-[11px] text-[#4a4741]">{u.email}</td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                        u.status === 'SUSPENDED'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono">{u._count.warningsReceived}</td>
                  <td className="flex flex-nowrap gap-2 py-3 pr-5">
                    <button onClick={() => warnUser(u.id)} className="btn-secondary py-1 px-2.5 text-xs">
                      Warn
                    </button>
                    {u.id !== user.userId && (
                      <button
                        onClick={() => toggleSuspend(u)}
                        className={u.status === 'SUSPENDED' ? 'btn-secondary py-1 px-2.5 text-xs' : 'btn-danger py-1 px-2.5 text-xs'}
                      >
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
            <input className="input font-mono" required placeholder="domain.ac.in" value={newCampus.emailDomain} onChange={(e) => setNewCampus({ ...newCampus, emailDomain: e.target.value })} />
            <button type="submit" className="btn-primary">Add domain</button>
          </form>
          <div className="space-y-2.5">
            {campuses.map((c) => (
              <div key={c.id} className="card flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="text-sm font-semibold text-[#171614]">
                    {c.name}{' '}
                    <span className="font-mono text-xs font-normal text-[#6e6a61]">
                      ({c.emailDomain})
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#6e6a61]">
                    {c.city} · {c._count.users} users ·{' '}
                    <span className={c.isApproved ? 'font-medium text-[#14533c]' : 'text-amber-700'}>
                      {c.isApproved ? 'Approved' : 'Pending'}
                    </span>
                  </p>
                </div>
                <button
                  onClick={() => toggleCampus(c)}
                  className={c.isApproved ? 'btn-secondary py-1.5 px-3 text-xs' : 'btn-pine py-1.5 px-3 text-xs'}
                >
                  {c.isApproved ? 'Revoke' : 'Approve'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card divide-y divide-[#ece8e0] p-0">
          {logs.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#6e6a61]">No admin actions logged yet.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="flex flex-wrap justify-between gap-2 px-5 py-3 text-xs">
                <span className="text-[#4a4741]">
                  <strong className="font-mono text-[#171614]">{l.action}</strong> on {l.targetType}
                  {l.targetId ? ` (${l.targetId})` : ''} · {l.admin?.email ?? 'Deleted admin'}
                </span>
                <span className="font-mono text-[10px] text-[#6e6a61]">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
