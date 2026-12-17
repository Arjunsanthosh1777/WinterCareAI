import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ApiError, apiRequest } from '../services/apiClient';
import type { Donation, MatchRecommendation } from '../types/wintercare';

export function AiMatchingPage() {
  const [searchParams] = useSearchParams();
  const initialDonationId = searchParams.get('donationId') || '';

  const { user, token, demoLogin, refreshNotifications } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialDonationId);
  const [recommendations, setRecommendations] = useState<MatchRecommendation[]>([]);
  const [insights, setInsights] = useState<{
    summary: string;
    priorityCategories: Array<{ category: string; deficit: number }>;
    provider: string;
  } | null>(null);

  const [loadingMatches, setLoadingMatches] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmedInfo, setConfirmedInfo] = useState<{
    shelterName: string;
    trackingId: string;
  } | null>(null);
  const [error, setError] = useState('');

  const runMatching = useCallback(async (donationId: string) => {
    if (!donationId) return;
    setLoadingMatches(true);
    setError('');
    setConfirmedInfo(null);
    try {
      const res = await apiRequest<{ recommendations: MatchRecommendation[] }>(
        '/api/matching/recommend',
        {
          method: 'POST',
          body: { donationId },
        }
      );
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to compute AI recommendations.');
    } finally {
      setLoadingMatches(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [donRes, insRes] = await Promise.all([
          apiRequest<{ donations: Donation[] }>('/api/donations'),
          apiRequest<{
            summary: string;
            priorityCategories: Array<{ category: string; deficit: number }>;
            provider: string;
          }>('/api/matching/insights'),
        ]);
        if (!active) return;
        const available = donRes.donations.filter((d) => d.status === 'Available');
        setDonations(donRes.donations);
        setInsights(insRes);
        const target = initialDonationId || available[0]?.donationId || donRes.donations[0]?.donationId;
        if (target) {
          setSelectedId(target);
          void runMatching(target);
        }
      } catch {
        // handled cleanly
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [initialDonationId, runMatching]);

  const selectedDonation = donations.find((d) => d.donationId === selectedId);

  const handleConfirmAllocation = async (rec: MatchRecommendation) => {
    if (!selectedDonation) return;
    if (!token) {
      setError('Please sign in (or activate Demo Donor) to confirm a shelter allocation.');
      return;
    }

    setConfirmingId(rec.shelterId);
    setError('');
    try {
      const res = await apiRequest<{ donation: Donation }>('/api/matching/confirm', {
        method: 'POST',
        token,
        body: {
          donationId: selectedDonation.donationId,
          shelterId: rec.shelterId,
          requestId: rec.requestId,
        },
      });
      setConfirmedInfo({
        shelterName: rec.shelterName,
        trackingId: res.donation.trackingId,
      });
      setDonations((prev) =>
        prev.map((d) => (d.donationId === res.donation.donationId ? res.donation : d))
      );
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Allocation confirmation failed.');
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <DashboardLayout
      title="AI Donation Matching"
      subtitle="Transparent multi-factor scoring + natural-language recommendations. Allocations always require your confirmation."
    >
      {/* AI Demand Insights Banner */}
      {insights && (
        <div className="mb-6 bg-[#0B1F44] text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E0EFFF]">
              <TrendingUp className="w-4 h-4" />
              <span>AI Demand Insight · Powered by {insights.provider}</span>
            </div>
            <p className="mt-2 text-sm text-slate-200 leading-relaxed">{insights.summary}</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            {insights.priorityCategories.slice(0, 3).map((c) => (
              <div
                key={c.category}
                className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs"
              >
                <div className="text-slate-300">{c.category}</div>
                <div className="font-bold text-white tabular-nums mt-0.5">{c.deficit} needed</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weight Transparency Strip */}
      <div className="mb-6 bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <span className="font-bold text-[#0B1F44]">Deterministic Scoring Formula:</span>
        <div className="flex flex-wrap items-center gap-4 text-slate-600 tabular-nums">
          <span>Item Compatibility: 30%</span>
          <span aria-hidden="true">·</span>
          <span>Shelter Urgency: 30%</span>
          <span aria-hidden="true">·</span>
          <span>Proximity Distance: 20%</span>
          <span aria-hidden="true">·</span>
          <span>Quantity Coverage: 20%</span>
        </div>
      </div>

      {!user && (
        <div className="mb-6 bg-[#E0EFFF]/70 border border-[#3456D1]/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#0B1F44]">
            Previewing live AI shelter recommendations. Activate Demo Donor to confirm allocations
            and dispatch volunteer pickups.
          </p>
          <button
            type="button"
            onClick={() => void demoLogin('donor')}
            className="px-4 py-2 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] cursor-pointer shrink-0"
          >
            Activate Demo Donor
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#EF4444]">
          {error}
        </div>
      )}

      {confirmedInfo && (
        <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#16A36A] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#0B1F44]">
                Allocation Confirmed for {confirmedInfo.shelterName}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Volunteer pickup task has been created and tracking ID{' '}
                <span className="font-mono font-semibold">{confirmedInfo.trackingId}</span> is live.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/volunteer"
              className="px-4 py-2 rounded-xl bg-[#0B1F44] text-white text-xs font-semibold"
            >
              Volunteer Queue
            </Link>
            <Link
              to={`/tracking/${confirmedInfo.trackingId}`}
              className="px-4 py-2 rounded-xl bg-[#16A36A] text-white text-xs font-semibold"
            >
              Track Journey
            </Link>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Select Donation Batch */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#0B1F44]">Select Donation to Match</h2>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {donations.map((d) => (
              <button
                key={d.donationId}
                type="button"
                onClick={() => {
                  setSelectedId(d.donationId);
                  void runMatching(d.donationId);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer ${
                  selectedId === d.donationId
                    ? 'border-[#3456D1] bg-[#E0EFFF]/50'
                    : 'border-slate-200/80 hover:bg-[#F4F7FF]'
                }`}
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  <SafeImage
                    src={d.imageUrls[0]}
                    alt={d.itemName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#0B1F44] truncate">{d.itemName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {d.quantity} pcs · {d.location}
                  </p>
                  <p
                    className={`text-[11px] font-semibold mt-0.5 ${
                      d.status === 'Available' ? 'text-[#16A36A]' : 'text-[#3456D1]'
                    }`}
                  >
                    {d.status}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: AI Recommended Shelters */}
        <div className="lg:col-span-8 space-y-4">
          {loadingMatches ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center">
              <Loader2 className="w-7 h-7 text-[#3456D1] animate-spin mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#0B1F44]">
                Calculating shelter match scores & generating AI reasoning...
              </p>
            </div>
          ) : recommendations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
              Select a donation on the left to inspect AI shelter matches.
            </div>
          ) : (
            recommendations.map((rec, index) => (
              <div
                key={rec.shelterId}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 hover:border-[#3456D1]/40 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#3456D1]">
                        #{index + 1} Recommended Match
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.verificationStatus}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.aiProvider}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <Building2 className="w-4 h-4 text-[#0B1F44]" />
                      <h3 className="text-lg font-bold text-[#0B1F44]">{rec.shelterName}</h3>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#3456D1]" />
                        {rec.distanceKm} km away ({rec.shelterCity})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Need: {rec.requiredQuantity} units ({rec.requestedItem})</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          rec.urgency === 'Urgent'
                            ? 'text-[#EF4444]'
                            : rec.urgency === 'Moderate'
                            ? 'text-[#F59E0B]'
                            : 'text-[#16A36A]'
                        }`}
                      >
                        {rec.urgency} Urgency
                      </span>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-3xl font-extrabold text-[#3456D1] tabular-nums">
                      {rec.matchScore}%
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Match Score</div>
                  </div>
                </div>

                {/* Transparent Score Breakdown Bars */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-[11px]">
                  {[
                    { label: 'Category Fit', score: rec.breakdown.categoryScore, max: 30 },
                    { label: 'Urgency', score: rec.breakdown.urgencyScore, max: 30 },
                    { label: 'Proximity', score: rec.breakdown.distanceScore, max: 20 },
                    { label: 'Quantity Fit', score: rec.breakdown.quantityScore, max: 20 },
                  ].map((b) => (
                    <div key={b.label}>
                      <div className="flex justify-between font-medium text-slate-600 mb-1 tabular-nums">
                        <span>{b.label}</span>
                        <span>
                          {b.score}/{b.max}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#3456D1] rounded-full"
                          style={{ width: `${(b.score / b.max) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Natural Language Explanation + Human Confirmation Button */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-slate-700 leading-relaxed flex-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#6558CF] inline mr-1.5 -mt-0.5" />
                    {rec.explanation}
                  </p>

                  {selectedDonation?.status === 'Available' ? (
                    <button
                      type="button"
                      disabled={confirmingId === rec.shelterId}
                      onClick={() => void handleConfirmAllocation(rec)}
                      className="px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {confirmingId === rec.shelterId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>Confirm Allocation</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <Link
                      to={`/tracking/${selectedDonation?.trackingId}`}
                      className="px-4 py-2.5 rounded-xl bg-[#E0EFFF] text-[#3456D1] text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Already Allocated · Track
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
