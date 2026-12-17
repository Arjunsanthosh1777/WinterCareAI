import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Gift,
  Heart,
  Package,
  Sparkles,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiRequest } from '../services/apiClient';
import type { Donation, ShelterRequest } from '../types/wintercare';

export function DonorDashboard() {
  const { user, demoLogin } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [requests, setRequests] = useState<ShelterRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [donRes, reqRes] = await Promise.all([
          apiRequest<{ donations: Donation[] }>('/api/donations'),
          apiRequest<{ requests: ShelterRequest[] }>('/api/requests'),
        ]);
        if (active) {
          setDonations(donRes.donations);
          setRequests(reqRes.requests);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const myDonations = user
    ? donations.filter((d) => d.donorId === user.userId)
    : donations;

  const activeCount = myDonations.filter(
    (d) => d.status !== 'Confirmed' && d.status !== 'Delivered'
  ).length;
  const completedCount = myDonations.filter(
    (d) => d.status === 'Confirmed' || d.status === 'Delivered'
  ).length;
  const supportedShelters = new Set(
    myDonations.map((d) => d.allocatedShelterId).filter(Boolean)
  ).size;

  const urgentRequests = requests
    .filter((r) => r.urgency === 'Urgent' && r.status !== 'Fulfilled')
    .slice(0, 4);

  const trendData = [
    { day: 'Mon', items: 18 },
    { day: 'Tue', items: 24 },
    { day: 'Wed', items: 22 },
    { day: 'Thu', items: 36 },
    { day: 'Fri', items: 31 },
    { day: 'Sat', items: 48 },
    { day: 'Sun', items: myDonations.reduce((s, d) => s + d.quantity, 0) + 12 },
  ];

  const firstName = user?.name.split(' ')[0] || 'Friend';

  return (
    <DashboardLayout
      title={`Hello, ${firstName}!`}
      subtitle="Here's what's happening in your winter relief community today."
      action={
        <Link
          to="/donate"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Gift className="w-3.5 h-3.5" />
          <span>Quick Donate</span>
        </Link>
      }
    >
      {!user && (
        <div className="mb-6 bg-[#E0EFFF]/70 border border-[#3456D1]/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#0B1F44]">
            Viewing community donation preview. Sign in or activate the Demo Donor account to submit
            donations and confirm AI matches.
          </p>
          <button
            type="button"
            onClick={() => void demoLogin('donor')}
            className="px-4 py-2 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] cursor-pointer whitespace-nowrap shrink-0"
          >
            Activate Demo Donor
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          {
            label: 'Total Donations',
            value: myDonations.length,
            sub: `${myDonations.reduce((a, b) => a + b.quantity, 0)} winter items`,
            icon: Heart,
            accent: 'bg-[#E0EFFF] text-[#3456D1]',
          },
          {
            label: 'Active Donations',
            value: activeCount,
            sub: 'Ready or in transit',
            icon: Clock,
            accent: 'bg-amber-50 text-[#F59E0B]',
          },
          {
            label: 'Completed Deliveries',
            value: completedCount,
            sub: 'Confirmed by shelters',
            icon: CheckCircle2,
            accent: 'bg-emerald-50 text-[#16A36A]',
          },
          {
            label: 'Shelters Supported',
            value: Math.max(supportedShelters, 1),
            sub: 'Across Kerala network',
            icon: Building2,
            accent: 'bg-indigo-50 text-[#6558CF]',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#0B1F44] mt-1 tabular-nums">
                  {loading ? '—' : kpi.value}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">{kpi.sub}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Analytics + Urgent Needs */}
      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B1F44]">Donation Trend</h2>
              <p className="text-xs text-slate-500">Weekly warm items pledged across network</p>
            </div>
            <Link
              to="/ai-matching"
              className="text-xs font-semibold text-[#3456D1] hover:underline flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open AI Matching</span>
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="winterBlueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3456D1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3456D1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1F44',
                    borderRadius: '12px',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="items"
                  stroke="#3456D1"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#winterBlueFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0B1F44]">Urgent Shelter Requests</h2>
              <Link to="/shelters-map" className="text-xs font-semibold text-[#3456D1] hover:underline">
                View Map
              </Link>
            </div>
            {urgentRequests.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No urgent open requests right now.
              </p>
            ) : (
              <div className="space-y-3">
                {urgentRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-3.5 rounded-xl bg-[#F4F7FF] border border-slate-200/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                        <p className="text-xs font-bold text-[#0B1F44] truncate">
                          {req.shelterName}
                        </p>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 truncate">
                        Needs {Math.max(1, req.quantityRequired - req.quantityFulfilled)}{' '}
                        {req.itemName}
                      </p>
                    </div>
                    <Link
                      to="/donate"
                      className="px-3 py-1.5 rounded-lg bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] shrink-0"
                    >
                      Donate
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
          <Link
            to="/donate"
            className="mt-4 w-full py-2.5 rounded-xl border border-[#3456D1]/30 text-[#3456D1] hover:bg-[#E0EFFF]/50 text-xs font-semibold text-center transition-colors"
          >
            Fulfill an Urgent Request →
          </Link>
        </div>
      </div>

      {/* Recent Donation History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0B1F44]">Recent Donation History</h2>
          <Link to="/browse" className="text-xs font-semibold text-[#3456D1] hover:underline">
            Browse All
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading donations...</div>
        ) : myDonations.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0B1F44]">No donations submitted yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Submit your first blanket, jacket, or sweater donation to help local shelters.
            </p>
            <Link
              to="/donate"
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold"
            >
              <span>Make First Donation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-[#F4F7FF]/60">
                  <th className="py-3 px-5">Item</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Allocated Shelter</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {myDonations.map((don) => (
                  <tr key={don.donationId} className="hover:bg-[#F4F7FF]/50 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                          <SafeImage
                            src={don.imageUrls[0]}
                            alt={don.itemName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-[#0B1F44]">{don.itemName}</div>
                          <div className="text-[11px] text-slate-500">
                            {don.category} · {don.condition}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums">{don.quantity}</td>
                    <td className="py-3.5 px-4 text-slate-600">{don.location}</td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {don.allocatedShelterName || 'Awaiting AI Match'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold ${
                          don.status === 'Confirmed' || don.status === 'Delivered'
                            ? 'text-[#16A36A]'
                            : don.status === 'Available'
                            ? 'text-[#3456D1]'
                            : 'text-[#F59E0B]'
                        }`}
                      >
                        {don.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-2 whitespace-nowrap">
                      {don.status === 'Available' && (
                        <Link
                          to={`/ai-matching?donationId=${don.donationId}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E0EFFF] text-[#3456D1] font-semibold hover:bg-[#d1e7ff]"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>AI Match</span>
                        </Link>
                      )}
                      <Link
                        to={`/tracking/${don.trackingId}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1F44] text-white font-semibold hover:bg-[#143269]"
                      >
                        <span>Track</span>
                      </Link>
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
