import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ApiError, apiRequest } from '../services/apiClient';
import type {
  Donation,
  DonationCategory,
  ItemCondition,
  TrackingRecord,
} from '../types/wintercare';

const CATEGORY_PREVIEW: Record<DonationCategory, string> = {
  Blankets: '/src/assets/images/item_wool_blankets_1797488900742.jpg',
  Jackets: '/src/assets/images/item_winter_jacket_1797488901612.jpg',
  Sweaters: '/src/assets/images/item_knit_sweater_1797488902799.jpg',
  'Winter clothing': '/src/assets/images/item_winter_jacket_1797488901612.jpg',
  Gloves: '/src/assets/images/item_winter_gloves_1797488900876.jpg',
  Socks: '/src/assets/images/item_winter_gloves_1797488900876.jpg',
  'Other essentials': '/src/assets/images/item_wool_blankets_1797488900742.jpg',
};

export function DonatePage() {
  const { user, token, demoLogin, refreshNotifications } = useAuth();

  const [form, setForm] = useState({
    category: 'Blankets' as DonationCategory,
    itemName: '',
    quantity: 5,
    condition: 'Like New' as ItemCondition,
    description: '',
    location: 'Trivandrum, Kerala',
    pickupDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    instructions: '',
  });

  const [uploadedUrl, setUploadedUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState<{
    donation: Donation;
    tracking: TrackingRecord;
  } | null>(null);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    if (!token) {
      setError('Please sign in (or click Demo Donor below) before uploading photos.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: fd,
        token,
        isFormData: true,
      });
      setUploadedUrl(res.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Please sign in first to submit a donation.');
      return;
    }
    if (!form.itemName.trim() || form.quantity < 1 || !form.location.trim()) {
      setError('Please enter item name, quantity (>= 1), and pickup location.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ donation: Donation; tracking: TrackingRecord }>(
        '/api/donations',
        {
          method: 'POST',
          token,
          body: {
            ...form,
            imageUrls: uploadedUrl ? [uploadedUrl] : [],
          },
        }
      );
      setCreatedResult(res);
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit donation.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewImage = uploadedUrl || CATEGORY_PREVIEW[form.category];

  return (
    <DashboardLayout
      title="Make a Donation"
      subtitle="Your kindness brings warmth this winter."
    >
      {!user && (
        <div className="mb-6 bg-[#E0EFFF]/70 border border-[#3456D1]/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#0B1F44]">
            Sign in or activate the Demo Donor profile to publish donations and run AI matching.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void demoLogin('donor')}
              className="px-4 py-2 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] cursor-pointer"
            >
              Use Demo Donor
            </button>
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0B1F44]"
            >
              Sign In
            </Link>
          </div>
        </div>
      )}

      {createdResult ? (
        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#16A36A] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-[#0B1F44]">Donation Submitted Successfully</h2>
          <p className="text-sm text-slate-600 mt-2">
            {createdResult.donation.quantity}x {createdResult.donation.itemName} is now listed and
            ready for AI shelter matching.
          </p>

          <div className="mt-6 grid sm:grid-cols-2 gap-3 text-left bg-[#F4F7FF] rounded-xl p-4 border border-slate-200/70">
            <div>
              <p className="text-[11px] font-semibold text-slate-500">Donation Reference ID</p>
              <p className="font-mono text-sm font-bold text-[#0B1F44] mt-0.5">
                {createdResult.donation.donationId}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">Tracking Number</p>
              <p className="font-mono text-sm font-bold text-[#3456D1] mt-0.5">
                {createdResult.tracking.trackingId}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={`/ai-matching?donationId=${createdResult.donation.donationId}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Run AI Shelter Match</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to={`/tracking/${createdResult.tracking.trackingId}`}
              className="px-5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B1F44]"
            >
              Track Donation
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedResult(null);
                setUploadedUrl('');
                setForm((p) => ({ ...p, itemName: '', description: '', instructions: '' }));
              }}
              className="px-4 py-3 text-xs font-semibold text-slate-600 hover:text-[#0B1F44] cursor-pointer"
            >
              Donate Another Item
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Form Column */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#EF4444]">
                {error}
              </div>
            )}

            {/* Drag & Drop Upload Zone matching Reference #3 */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-2">
                Upload Item Photograph
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#3456D1]/30 bg-[#F4F7FF]/70 hover:bg-[#E0EFFF]/40 rounded-2xl p-6 cursor-pointer transition-colors">
                <div className="w-11 h-11 rounded-full bg-[#4F46E5] text-white flex items-center justify-center mb-2.5">
                  {uploading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-5 h-5" />
                  )}
                </div>
                <span className="text-sm font-semibold text-[#0B1F44]">
                  {uploading ? 'Uploading photograph...' : 'Upload Photos or drag & drop'}
                </span>
                <span className="text-xs text-slate-500 mt-1">Supports JPG, PNG, WebP (max 5MB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Item Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, category: e.target.value as DonationCategory }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#3456D1]"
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
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Item Condition
                </label>
                <select
                  value={form.condition}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, condition: e.target.value as ItemCondition }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#3456D1]"
                >
                  {['New', 'Like New', 'Good', 'Gently Used'].map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Item Name
                </label>
                <input
                  type="text"
                  required
                  value={form.itemName}
                  onChange={(e) => setForm((p) => ({ ...p, itemName: e.target.value }))}
                  placeholder="e.g., Heavy Wool Blankets"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, quantity: Math.max(1, Number(e.target.value)) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#3456D1]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Sizes, warmth level, packaging details..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Pickup Location
                </label>
                <input
                  type="text"
                  required
                  value={form.location}
                  onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="City / Neighborhood"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Available Pickup Date
                </label>
                <input
                  type="date"
                  required
                  value={form.pickupDate}
                  onChange={(e) => setForm((p) => ({ ...p, pickupDate: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                Additional Pickup Instructions
              </label>
              <input
                type="text"
                value={form.instructions}
                onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))}
                placeholder="Gate code, preferred pickup window, contact note..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Submit Donation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Preview Column matching Reference #3 */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100">
                <SafeImage
                  src={previewImage}
                  alt={form.itemName || form.category}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold text-[#3456D1]">Live Listing Preview</p>
                <h3 className="text-lg font-bold text-[#0B1F44] mt-1">
                  {form.itemName.trim() || `${form.category} Donation`}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {form.quantity} pcs · {form.condition} · {form.location || 'Location pending'}
                </p>
              </div>
            </div>

            <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-5 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#16A36A] text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#0B1F44]">
                  Your donation will be matched with a nearby shelter using AI.
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  You will review the weighted compatibility score and explanation before confirming
                  allocation.
                </p>
              </div>
            </div>
          </div>
        </form>
      )}
    </DashboardLayout>
  );
}
