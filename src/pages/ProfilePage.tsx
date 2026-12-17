import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Cloud, Save } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';

export function ProfilePage() {
  const { user, capabilities, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    availability: user?.availability || '',
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return (
      <DashboardLayout title="Account Profile" subtitle="Manage your contact details and preferences">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center max-w-md mx-auto">
          <h2 className="text-lg font-bold text-[#0B1F44]">Sign in required</h2>
          <p className="text-sm text-slate-600 mt-2">
            Sign in to view and edit your WinterCare AI profile.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-block px-5 py-2.5 rounded-xl bg-[#3456D1] text-white text-sm font-semibold"
          >
            Sign In
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaved(false);
    try {
      await updateProfile(form);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save profile.');
    }
  };

  return (
    <DashboardLayout title="Account Profile" subtitle="Manage your WinterCare AI profile and cloud mode">
      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B1F44]">{user.name}</h2>
              <p className="text-xs text-slate-500">
                {user.email} · Role: <span className="capitalize font-semibold">{user.role}</span>
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
              {error}
            </div>
          )}
          {saved && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#16A36A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Profile updated successfully.</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
            />
          </div>

          {user.role === 'volunteer' && (
            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                Volunteer Availability
              </label>
              <input
                type="text"
                value={form.availability}
                onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
              />
            </div>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3456D1] hover:bg-[#2947b8] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#3456D1]" />
            <h3 className="text-base font-bold text-[#0B1F44]">Environment Integrations</h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            WinterCare AI automatically activates AWS services when configured via environment
            secrets, or runs in Local Demo Mode with persistent storage.
          </p>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Amazon DynamoDB', active: capabilities?.dynamodbConfigured },
              { label: 'Amazon S3 Storage', active: capabilities?.s3Configured },
              { label: 'Amazon Bedrock AI', active: capabilities?.bedrockConfigured },
              { label: 'Amazon SNS Alerts', active: capabilities?.snsConfigured },
              { label: 'Server AI Fallback', active: capabilities?.geminiConfigured },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
              >
                <span className="font-medium text-[#0B1F44]">{item.label}</span>
                <span className={item.active ? 'text-[#16A36A] font-semibold' : 'text-slate-500'}>
                  {item.active ? 'Connected' : 'Local Fallback'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
