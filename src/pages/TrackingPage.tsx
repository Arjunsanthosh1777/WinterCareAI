import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, CheckCircle2, QrCode, Search, ShieldCheck } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ApiError, apiRequest } from '../services/apiClient';
import type { Donation, TrackingRecord, VolunteerAssignment } from '../types/wintercare';

export function TrackingPage() {
  const { trackingId: routeTrackingId } = useParams();
  const navigate = useNavigate();
  const { user, token, demoLogin, refreshNotifications } = useAuth();

  const [allRecords, setAllRecords] = useState<TrackingRecord[]>([]);
  const [searchId, setSearchId] = useState(routeTrackingId || '');
  const [activeRecord, setActiveRecord] = useState<TrackingRecord | null>(null);
  const [donation, setDonation] = useState<Donation | null>(null);
  const [assignment, setAssignment] = useState<VolunteerAssignment | null>(null);

  const [qrInput, setQrInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadRecord = useCallback(async (id: string) => {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{
        record: TrackingRecord;
        donation: Donation;
        assignment?: VolunteerAssignment;
      }>(`/api/tracking/${encodeURIComponent(id)}`);
      setActiveRecord(res.record);
      setDonation(res.donation);
      setAssignment(res.assignment || null);
      setQrInput(res.record.qrCodeToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tracking ID not found.');
    }
  }, []);

  useEffect(() => {
    apiRequest<{ records: TrackingRecord[] }>('/api/tracking')
      .then((res) => {
        setAllRecords(res.records);
        const target = routeTrackingId || res.records[0]?.trackingId;
        if (target) {
          setSearchId(target);
          void loadRecord(target);
        }
      })
      .catch(() => {});
  }, [routeTrackingId, loadRecord]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) return;
    navigate(`/tracking/${encodeURIComponent(searchId.trim())}`);
    void loadRecord(searchId.trim());
  };

  const handleVerifyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecord) return;
    if (!token) {
      setError('Sign in as a Shelter Coordinator, Volunteer, or Admin to confirm QR delivery.');
      return;
    }
    setVerifying(true);
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ verified: boolean; record: TrackingRecord }>(
        `/api/tracking/${activeRecord.trackingId}/verify-qr`,
        {
          method: 'POST',
          token,
          body: { qrToken: qrInput },
        }
      );
      setActiveRecord(res.record);
      setMessage('QR code verified! Shelter receipt confirmed and inventory updated.');
      await refreshNotifications();
      void loadRecord(activeRecord.trackingId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'QR verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const isConfirmed = activeRecord?.currentStatus === 'Delivery confirmed';

  return (
    <DashboardLayout
      title="Track Your Donation"
      subtitle="Transparent chain-of-custody from collection to QR-confirmed shelter receipt."
    >
      {/* Search & Quick Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Enter Tracking ID (e.g. WC-TRK-2026-1002)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-[#3456D1]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] cursor-pointer whitespace-nowrap"
          >
            Track
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Recent IDs:</span>
          {allRecords.slice(0, 4).map((r) => (
            <button
              key={r.trackingId}
              type="button"
              onClick={() => {
                setSearchId(r.trackingId);
                void loadRecord(r.trackingId);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-medium cursor-pointer transition-colors ${
                activeRecord?.trackingId === r.trackingId
                  ? 'bg-[#0B1F44] text-white'
                  : 'bg-[#F4F7FF] text-[#3456D1] hover:bg-[#E0EFFF]'
              }`}
            >
              {r.trackingId}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#EF4444]">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#16A36A]">
          {message}
        </div>
      )}

      {activeRecord && (
        <div className="space-y-6">
          {/* Horizontal Stepper Timeline matching Reference #6 */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#3456D1] font-mono">
                  {activeRecord.trackingId}
                </p>
                <h2 className="text-lg font-bold text-[#0B1F44] mt-0.5">
                  {donation?.itemName || 'Winter Donation Package'}
                </h2>
              </div>
              <span
                className={`text-xs font-semibold ${
                  isConfirmed ? 'text-[#16A36A]' : 'text-[#3456D1]'
                }`}
              >
                Current Stage: {activeRecord.currentStatus}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {activeRecord.statusHistory.map((step, idx) => (
                <div
                  key={step.step}
                  className={`p-3 rounded-xl border transition-colors ${
                    step.completed
                      ? 'bg-[#E0EFFF]/45 border-[#3456D1]/30'
                      : 'bg-slate-50/70 border-slate-200/70 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono font-semibold text-slate-500">
                      0{idx + 1}
                    </span>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        step.completed
                          ? 'bg-[#4F46E5] text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <p className="text-xs font-bold text-[#0B1F44] leading-snug">{step.step}</p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {step.timestamp
                      ? new Date(step.timestamp).toLocaleDateString()
                      : 'Pending'}
                  </p>
                </div>
              ))}
            </div>

            {isConfirmed && (
              <div className="mt-6 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#16A36A] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F44]">
                    Your donation has been delivered!
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Thank you for your generosity. Shelter receipt has been QR-verified.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Item Details + Audit History + QR Code Verification */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6">
              {donation && (
                <div className="flex flex-col sm:flex-row gap-4 pb-5 mb-5 border-b border-slate-100">
                  <div className="w-28 h-24 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                    <SafeImage
                      src={donation.imageUrls[0]}
                      alt={donation.itemName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-xs space-y-1">
                    <h3 className="text-base font-bold text-[#0B1F44]">{donation.itemName}</h3>
                    <p className="text-slate-600">
                      {donation.quantity} pcs · {donation.category} · {donation.condition}
                    </p>
                    <p className="text-slate-500">
                      Pickup: {donation.location} → Shelter:{' '}
                      {donation.allocatedShelterName || 'Pending AI Match'}
                    </p>
                    {assignment?.volunteerName && (
                      <p className="text-slate-500">Courier: {assignment.volunteerName}</p>
                    )}
                  </div>
                </div>
              )}

              <h3 className="text-sm font-bold text-[#0B1F44] mb-3">Detailed Audit History</h3>
              <div className="space-y-3">
                {activeRecord.statusHistory
                  .filter((h) => h.completed)
                  .map((h) => (
                    <div
                      key={h.step}
                      className="flex items-start justify-between gap-4 text-xs py-2 border-b border-slate-100 last:border-0"
                    >
                      <div>
                        <p className="font-semibold text-[#0B1F44]">{h.step}</p>
                        <p className="text-slate-500 mt-0.5">{h.note || 'Milestone recorded'}</p>
                      </div>
                      <div className="text-right shrink-0 text-[11px] text-slate-500 tabular-nums">
                        <div>{h.actor}</div>
                        <div>{h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}</div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <QrCode className="w-5 h-5 text-[#3456D1]" />
                  <h3 className="text-base font-bold text-[#0B1F44]">
                    QR Code Handoff & Verification
                  </h3>
                </div>
                <p className="text-xs text-slate-600 mb-5">
                  Present or scan this unique QR token at shelter arrival to confirm delivery and
                  update inventory automatically.
                </p>

                <div className="bg-[#F4F7FF] rounded-2xl p-5 flex flex-col items-center border border-slate-200/70">
                  <div className="bg-white p-3 rounded-xl shadow-xs">
                    <QRCodeSVG
                      value={JSON.stringify({
                        trackingId: activeRecord.trackingId,
                        qrToken: activeRecord.qrCodeToken,
                      })}
                      size={148}
                      fgColor="#0B1F44"
                    />
                  </div>
                  <p className="mt-3 font-mono text-xs font-semibold text-[#3456D1]">
                    {activeRecord.qrCodeToken}
                  </p>
                </div>
              </div>

              {!isConfirmed && (
                <form onSubmit={handleVerifyQr} className="mt-5 pt-5 border-t border-slate-100 space-y-3">
                  <label className="block text-xs font-semibold text-[#0B1F44]">
                    Verify Delivery QR Token (Shelter / Volunteer / Admin)
                  </label>
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Enter or scan QR token"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-mono text-xs focus:outline-none focus:border-[#3456D1]"
                  />
                  {!user || user.role === 'donor' ? (
                    <button
                      type="button"
                      onClick={() => void demoLogin('shelter')}
                      className="w-full py-2.5 rounded-xl bg-[#E0EFFF] text-[#3456D1] text-xs font-semibold hover:bg-[#d1e7ff] cursor-pointer"
                    >
                      Switch to Demo Shelter to Verify QR
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={verifying}
                      className="w-full py-2.5 rounded-xl bg-[#16A36A] hover:bg-[#128a58] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{verifying ? 'Verifying...' : 'Confirm Shelter Receipt via QR'}</span>
                    </button>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
