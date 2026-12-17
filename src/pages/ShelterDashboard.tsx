import React, { useCallback, useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AlertTriangle, Building2, CheckCircle2, Package, Plus, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ApiError, apiRequest } from '../services/apiClient';
import type {
  Donation,
  DonationCategory,
  Shelter,
  ShelterRequest,
  UrgencyLevel,
} from '../types/wintercare';

export function ShelterDashboard() {
  const { user, token, demoLogin, refreshNotifications } = useAuth();
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [requests, setRequests] = useState<ShelterRequest[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);

  const [reqForm, setReqForm] = useState({
    itemCategory: 'Blankets' as DonationCategory,
    itemName: '',
    quantityRequired: 20,
    urgency: 'Urgent' as UrgencyLevel,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    const [shlRes, reqRes, donRes] = await Promise.all([
      apiRequest<{ shelters: Shelter[] }>('/api/shelters'),
      apiRequest<{ requests: ShelterRequest[] }>('/api/requests'),
      apiRequest<{ donations: Donation[] }>('/api/donations'),
    ]);
    setShelters(shlRes.shelters);
    setRequests(reqRes.requests);
    setDonations(donRes.donations);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeShelter =
    shelters.find((s) => s.shelterId === user?.shelterId) || shelters[0];

  const shelterRequests = activeShelter
    ? requests.filter((r) => r.shelterId === activeShelter.shelterId)
    : requests;

  const inboundDonations = activeShelter
    ? donations.filter((d) => d.allocatedShelterId === activeShelter.shelterId)
    : [];

  const handlePublishRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Sign in as a Shelter Coordinator to publish requirements.');
      return;
    }
    setError('');
    setFeedback('');
    setSubmitting(true);
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        token,
        body: {
          shelterId: activeShelter?.shelterId,
          ...reqForm,
        },
      });
      setFeedback('Shelter requirement published and matching notifications dispatched.');
      setReqForm((p) => ({ ...p, itemName: '', notes: '' }));
      await loadData();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to publish request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceipt = async (trackingId: string) => {
    if (!token) return;
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/api/tracking/${trackingId}/verify-qr`, {
        method: 'POST',
        token,
        body: { qrToken: trackingId },
      });
      setFeedback('Delivery receipt confirmed! Shelter inventory updated.');
      await loadData();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Confirmation failed.');
    }
  };

  const stockPercent = activeShelter?.stockHealthPercent ?? 75;
  const donutData = [
    { name: 'Available Stock', value: stockPercent },
    { name: 'Remaining Capacity', value: Math.max(0, 100 - stockPercent) },
  ];

  return (
    <DashboardLayout
      title="Shelter Dashboard"
      subtitle={
        activeShelter
          ? `${activeShelter.organizationName} · ${activeShelter.city}`
          : 'Manage shelter inventory and urgent item requirements.'
      }
    >
      {(!user || (user.role !== 'shelter' && user.role !== 'admin')) && (
        <div className="mb-6 bg-[#E0EFFF]/70 border border-[#3456D1]/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#0B1F44]">
            Previewing shelter operations. Activate the Demo Shelter Coordinator account to publish
            requests and confirm deliveries.
          </p>
          <button
            type="button"
            onClick={() => void demoLogin('shelter')}
            className="px-4 py-2 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] cursor-pointer shrink-0"
          >
            Activate Demo Shelter
          </button>
        </div>
      )}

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

      {/* Top KPI Row matching Reference #8 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          {
            label: 'Active Requests',
            value: shelterRequests.filter((r) => r.status !== 'Fulfilled').length,
            icon: AlertTriangle,
            accent: 'bg-amber-50 text-[#F59E0B]',
          },
          {
            label: 'Available Stock',
            value: `${activeShelter?.currentStock ?? 0} items`,
            icon: Package,
            accent: 'bg-emerald-50 text-[#16A36A]',
          },
          {
            label: 'Inbound & Delivered',
            value: inboundDonations.length,
            icon: Truck,
            accent: 'bg-indigo-50 text-[#6558CF]',
          },
          {
            label: 'Verification Status',
            value: activeShelter?.verificationStatus || 'Pending',
            icon: Building2,
            accent: 'bg-[#E0EFFF] text-[#3456D1]',
          },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="text-xl sm:text-2xl font-extrabold text-[#0B1F44] mt-1 tabular-nums">
                  {k.value}
                </p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${k.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Recent Requests + Inventory Donut + Publish Request Form */}
      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6">
          <h2 className="text-base font-bold text-[#0B1F44] mb-4">Published Requirements</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {shelterRequests.map((req) => (
              <div
                key={req.requestId}
                className="p-3.5 rounded-xl bg-[#F4F7FF] border border-slate-200/70 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-bold text-[#0B1F44]">{req.itemName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {req.quantityFulfilled}/{req.quantityRequired} fulfilled · {req.status}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold shrink-0 ${
                    req.urgency === 'Urgent'
                      ? 'text-[#EF4444]'
                      : req.urgency === 'Moderate'
                      ? 'text-[#F59E0B]'
                      : 'text-[#16A36A]'
                  }`}
                >
                  {req.urgency}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col items-center justify-center">
          <h2 className="text-base font-bold text-[#0B1F44] self-start mb-2">Inventory Overview</h2>
          <div className="h-44 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  innerRadius={52}
                  outerRadius={72}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                >
                  <Cell fill="#16A36A" />
                  <Cell fill="#E2E8F0" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-extrabold text-[#0B1F44] tabular-nums">
                {stockPercent}%
              </span>
              <span className="text-[11px] text-slate-500">
                {stockPercent >= 65 ? 'Stock Healthy' : 'Restock Needed'}
              </span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handlePublishRequest}
          className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-3"
        >
          <h2 className="text-base font-bold text-[#0B1F44]">Publish New Request</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Category
              </label>
              <select
                value={reqForm.itemCategory}
                onChange={(e) =>
                  setReqForm((p) => ({ ...p, itemCategory: e.target.value as DonationCategory }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {[
                  'Blankets',
                  'Jackets',
                  'Sweaters',
                  'Winter clothing',
                  'Gloves',
                  'Socks',
                  'Other essentials',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Urgency
              </label>
              <select
                value={reqForm.urgency}
                onChange={(e) =>
                  setReqForm((p) => ({ ...p, urgency: e.target.value as UrgencyLevel }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="Urgent">Urgent</option>
                <option value="Moderate">Moderate</option>
                <option value="Normal">Normal</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Item Needed
              </label>
              <input
                type="text"
                required
                value={reqForm.itemName}
                onChange={(e) => setReqForm((p) => ({ ...p, itemName: e.target.value }))}
                placeholder="e.g., Thermal Blankets"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty</label>
              <input
                type="number"
                min={1}
                required
                value={reqForm.quantityRequired}
                onChange={(e) =>
                  setReqForm((p) => ({ ...p, quantityRequired: Math.max(1, Number(e.target.value)) }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
              />
            </div>
          </div>

          <input
            type="text"
            value={reqForm.notes}
            onChange={(e) => setReqForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Optional notes for donors..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{submitting ? 'Publishing...' : 'Publish Requirement'}</span>
          </button>
        </form>
      </div>

      {/* Inbound Deliveries Confirmation Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-[#0B1F44]">Inbound Donations & Deliveries</h2>
        </div>
        {inboundDonations.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            No donations currently allocated to this shelter yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F7FF]/70 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-5">Item</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Tracking ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inboundDonations.map((d) => (
                  <tr key={d.donationId}>
                    <td className="py-3.5 px-5 font-bold text-[#0B1F44]">{d.itemName}</td>
                    <td className="py-3.5 px-4 tabular-nums">{d.quantity}</td>
                    <td className="py-3.5 px-4 font-mono text-[#3456D1]">{d.trackingId}</td>
                    <td className="py-3.5 px-4 font-semibold">{d.status}</td>
                    <td className="py-3.5 px-5 text-right">
                      {d.status === 'Confirmed' ? (
                        <span className="inline-flex items-center gap-1 text-[#16A36A] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Receipt Confirmed</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleConfirmReceipt(d.trackingId)}
                          className="px-3 py-1.5 rounded-lg bg-[#16A36A] hover:bg-[#128a58] text-white font-semibold cursor-pointer"
                        >
                          Confirm Delivery
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
