import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, CheckCircle2, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ApiError, apiRequest } from '../services/apiClient';
import type {
  Donation,
  ImpactLog,
  PlatformStats,
  Shelter,
  User,
  UserRole,
} from '../types/wintercare';

export function AdminDashboard() {
  const { user, token } = useAuth();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [logs, setLogs] = useState<ImpactLog[]>([]);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadAdminData = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    try {
      const [statsRes, usersRes, sheltersRes, donRes] = await Promise.all([
        apiRequest<{ stats: PlatformStats; impactLogs: ImpactLog[] }>('/api/admin/stats', { token }),
        apiRequest<{ users: User[] }>('/api/admin/users', { token }),
        apiRequest<{ shelters: Shelter[] }>('/api/shelters'),
        apiRequest<{ donations: Donation[] }>('/api/donations'),
      ]);
      setStats(statsRes.stats);
      setLogs(statsRes.impactLogs);
      setUsers(usersRes.users);
      setShelters(sheltersRes.shelters);
      setDonations(donRes.donations);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin console data.');
    }
  }, [token, user?.role]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleVerifyShelter = async (
    shelterId: string,
    verificationStatus: 'Verified' | 'Pending' | 'Flagged'
  ) => {
    if (!token) return;
    setFeedback('');
    try {
      await apiRequest(`/api/shelters/${shelterId}/verify`, {
        method: 'PATCH',
        token,
        body: { verificationStatus },
      });
      setFeedback(`Shelter status updated to ${verificationStatus}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update shelter status.');
    }
  };

  const handleUpdateUser = async (userId: string, patch: { role?: UserRole; isActive?: boolean }) => {
    if (!token) return;
    setFeedback('');
    try {
      await apiRequest(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        token,
        body: patch,
      });
      setFeedback('User permissions updated.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update user.');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <DashboardLayout title="Admin Console" subtitle="Platform governance, verification, and analytics">
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#E0EFFF] text-[#3456D1] flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#0B1F44]">Administrator Access Required</h2>
          <p className="text-sm text-slate-600 mt-2">
            Sign in with an Administrator account (or complete the first-run Admin setup) to verify
            NGOs, manage user roles, and monitor platform-wide telemetry.
          </p>
          <Link
            to="/login?tab=admin"
            className="mt-5 inline-block px-5 py-2.5 rounded-xl bg-[#0B1F44] text-white text-xs font-semibold hover:bg-[#143269]"
          >
            Go to Admin Sign In
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const categoryTotals = Object.entries(
    donations.reduce<Record<string, number>>((acc, d) => {
      acc[d.category] = (acc[d.category] || 0) + d.quantity;
      return acc;
    }, {})
  ).map(([category, quantity]) => ({ category, quantity }));

  return (
    <DashboardLayout
      title="Admin Dashboard"
      subtitle="Monitor users, verify partner shelters, and audit platform-wide winter relief impact."
    >
      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#16A36A]">
          {feedback}
        </div>
      )}

      {/* 8-Metric Admin KPI Grid */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Users', value: stats.totalUsers },
            { label: 'Active Donors', value: stats.activeDonors },
            { label: 'Registered Shelters', value: stats.registeredShelters },
            { label: 'Active Volunteers', value: stats.activeVolunteers },
            { label: 'Total Donations', value: stats.totalDonations },
            { label: 'Completed Deliveries', value: stats.completedDeliveries },
            { label: 'Pending Requests', value: stats.pendingRequests },
            { label: 'Urgent Requests', value: stats.urgentRequests },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-4"
            >
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="text-2xl font-extrabold text-[#0B1F44] mt-1 tabular-nums">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        {/* Category Distribution Chart */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-6">
          <h2 className="text-base font-bold text-[#0B1F44] mb-4">Donated Items by Category</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryTotals} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="quantity" fill="#3456D1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* NGO / Shelter Verification */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-4 h-4 text-[#3456D1]" />
            <h2 className="text-base font-bold text-[#0B1F44]">NGO & Shelter Verification</h2>
          </div>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {shelters.map((s) => (
              <div
                key={s.shelterId}
                className="p-3.5 rounded-xl bg-[#F4F7FF] border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-bold text-[#0B1F44]">{s.organizationName}</p>
                  <p className="text-[11px] text-slate-500">
                    {s.city} · Current:{' '}
                    <span
                      className={`font-semibold ${
                        s.verificationStatus === 'Verified'
                          ? 'text-[#16A36A]'
                          : s.verificationStatus === 'Flagged'
                          ? 'text-[#EF4444]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {s.verificationStatus}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleVerifyShelter(s.shelterId, 'Verified')}
                    className="px-2.5 py-1.5 rounded-lg bg-[#16A36A] text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verify</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleVerifyShelter(s.shelterId, 'Flagged')}
                    className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[#EF4444] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3 h-3" />
                    <span>Flag</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Management & Audit Logs */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#3456D1]" />
            <h2 className="text-base font-bold text-[#0B1F44]">User Management</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F7FF]/70 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#0B1F44]">{u.name}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          void handleUpdateUser(u.userId, { role: e.target.value as UserRole })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 text-xs bg-white capitalize"
                      >
                        <option value="donor">donor</option>
                        <option value="volunteer">volunteer</option>
                        <option value="shelter">shelter</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          u.isActive ? 'text-[#16A36A] font-semibold' : 'text-[#EF4444] font-semibold'
                        }
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleUpdateUser(u.userId, { isActive: !u.isActive })}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6">
          <h2 className="text-base font-bold text-[#0B1F44] mb-4">Audit & Impact Logs</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {logs.map((log) => (
              <div key={log.impactId} className="text-xs pb-3 border-b border-slate-100 last:border-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#3456D1]">
                    {log.eventType}
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-700 mt-1">{log.details}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">By {log.actorName}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
