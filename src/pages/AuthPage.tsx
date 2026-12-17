import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { SnowflakeLogo } from '../components/SnowflakeLogo';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/apiClient';
import type { UserRole } from '../types/wintercare';

type AuthTab = 'login' | 'register' | 'forgot' | 'admin';

export function AuthPage({ defaultTab = 'login' }: { defaultTab?: AuthTab }) {
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as AuthTab) || defaultTab;
  const initialRole = (searchParams.get('role') as Exclude<UserRole, 'admin'>) || 'donor';

  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [adminClaimed, setAdminClaimed] = useState<boolean>(true);

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    password: '',
    role: initialRole,
    phone: '',
    location: 'Trivandrum, Kerala',
    availability: 'Weekends & Evenings',
    organizationName: '',
    address: '',
    city: 'Trivandrum',
  });
  const [forgotEmail, setForgotEmail] = useState('');
  const [adminForm, setAdminForm] = useState({
    name: '',
    email: 'admin@wintercare.org',
    password: '',
  });

  const { login, loginWithGoogle, register, claimAdmin, demoLogin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest<{ adminClaimed: boolean }>('/api/auth/admin-status')
      .then((res) => setAdminClaimed(res.adminClaimed))
      .catch(() => setAdminClaimed(true));
  }, []);

  const redirectForRole = (role: UserRole) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'shelter') navigate('/shelter');
    else if (role === 'volunteer') navigate('/volunteer');
    else navigate('/donor');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(loginForm.email, loginForm.password);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (regForm.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register(regForm);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (adminForm.password.length < 6) {
      setError('Admin password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await claimAdmin(adminForm);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to set up admin account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: forgotEmail },
      });
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: Exclude<UserRole, 'admin'>) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await demoLogin(role);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async (selectedRole: Exclude<UserRole, 'admin'> = 'donor') => {
    setError('');
    setSubmitting(true);
    try {
      const user = await loginWithGoogle(selectedRole);
      redirectForRole(user.role);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : (err as Error)?.message || 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FF] flex flex-col lg:flex-row">
      {/* Left Winter Brand Column */}
      <div className="lg:w-[44%] bg-[#0B1F44] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <SnowflakeLogo className="w-7 h-7 text-white" />
            <span className="text-xl font-bold tracking-tight">WinterCare AI</span>
          </Link>
          <h1 className="mt-10 text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
            Warm Hearts. A Kinder Winter.
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Connect donors, verified NGOs, shelters, and volunteer couriers on one transparent
            platform powered by smart matching and QR-verified delivery tracking.
          </p>
        </div>

        <div className="relative z-10 mt-10 bg-white/8 border border-white/15 rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#E0EFFF] mb-3">
            One-Click Hackathon Demo Access
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {(['donor', 'volunteer', 'shelter'] as const).map((r) => (
              <button
                key={r}
                type="button"
                disabled={submitting}
                onClick={() => void handleDemo(r)}
                className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-[#3456D1] text-white text-xs font-semibold capitalize transition-colors cursor-pointer"
              >
                {r}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-300 mt-3">
            Uses clearly labeled demonstration accounts for instant end-to-end testing.
          </p>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
          {/* Segmented Tab Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[#F4F7FF] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
                setInfo('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === 'login' ? 'bg-white text-[#0B1F44] shadow-xs' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
                setInfo('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === 'register' ? 'bg-white text-[#0B1F44] shadow-xs' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('admin');
                setError('');
                setInfo('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === 'admin' ? 'bg-white text-[#0B1F44] shadow-xs' : 'text-slate-600'
              }`}
            >
              Admin
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#EF4444]">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#16A36A]">
              {info}
            </div>
          )}

          {(tab === 'login' || tab === 'register') && (
            <div className="mb-5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn(tab === 'register' ? regForm.role : 'donor')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-[#F4F7FF] text-[#0B1F44] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {tab === 'register'
                    ? `Continue with Google as ${regForm.role === 'shelter' ? 'NGO / Shelter' : regForm.role}`
                    : 'Continue with Google'}
                </span>
              </button>
              <div className="relative my-4 flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-[11px] font-medium text-slate-400">or with email</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#0B1F44]">Welcome back</h2>
                <p className="text-xs text-slate-500 mt-1">Sign in to your WinterCare AI account.</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={loginForm.email}
                  onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="you@example.org"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginForm.password}
                    onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B1F44] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setTab('forgot')}
                  className="text-[#3456D1] font-medium hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <h2 className="text-xl font-bold text-[#0B1F44]">Create your account</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Select your role to personalize your workspace.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">
                  I am joining as
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'donor', label: 'Donor' },
                    { id: 'volunteer', label: 'Volunteer' },
                    { id: 'shelter', label: 'NGO / Shelter' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() =>
                        setRegForm((p) => ({ ...p, role: r.id as Exclude<UserRole, 'admin'> }))
                      }
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        regForm.role === r.id
                          ? 'border-[#3456D1] bg-[#E0EFFF]/60 text-[#3456D1]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={regForm.name}
                    onChange={(e) => setRegForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={regForm.phone}
                    onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98470 00000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="name@organization.org"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={regForm.location}
                  onChange={(e) => setRegForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="City / Neighborhood"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>

              {regForm.role === 'volunteer' && (
                <div>
                  <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                    Availability
                  </label>
                  <select
                    value={regForm.availability}
                    onChange={(e) => setRegForm((p) => ({ ...p, availability: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1] bg-white"
                  >
                    <option value="Weekdays & Evenings">Weekdays & Evenings</option>
                    <option value="Weekends Full Day">Weekends Full Day</option>
                    <option value="Morning Pickups (8am-12pm)">Morning Pickups (8am-12pm)</option>
                    <option value="Flexible / Emergency">Flexible / Emergency</option>
                  </select>
                </div>
              )}

              {regForm.role === 'shelter' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                      Organization Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regForm.organizationName}
                      onChange={(e) =>
                        setRegForm((p) => ({ ...p, organizationName: e.target.value }))
                      }
                      placeholder="Hope Shelter"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={regForm.city}
                      onChange={(e) => setRegForm((p) => ({ ...p, city: e.target.value }))}
                      placeholder="Trivandrum"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={regForm.password}
                    onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B1F44] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#0B1F44]">Reset Password</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your registered email to receive recovery instructions.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@example.org"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#3456D1] hover:bg-[#2947b8] text-white text-sm font-semibold cursor-pointer"
              >
                Send Reset Link
              </button>
              <button
                type="button"
                onClick={() => setTab('login')}
                className="w-full text-xs text-slate-500 hover:text-[#0B1F44] cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {tab === 'admin' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#E0EFFF] text-[#3456D1] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0B1F44]">
                    {adminClaimed ? 'Administrator Sign In' : 'First-Run Admin Setup'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {adminClaimed
                      ? 'Sign in with your administrator credentials to manage shelters, users, and audit logs.'
                      : 'No administrator is registered yet. Claim the primary admin account with your chosen password.'}
                  </p>
                </div>
              </div>

              {adminClaimed ? (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={loginForm.email}
                      onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="admin@wintercare.org"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                      Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginForm.password}
                      onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Enter admin password"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-[#0B1F44] hover:bg-[#143269] text-white text-sm font-semibold cursor-pointer"
                  >
                    Sign In to Admin Console
                  </button>
                </form>
              ) : (
                <form onSubmit={handleClaimAdmin} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                      Administrator Name
                    </label>
                    <input
                      type="text"
                      required
                      value={adminForm.name}
                      onChange={(e) => setAdminForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Platform Coordinator"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={adminForm.email}
                      onChange={(e) => setAdminForm((p) => ({ ...p, email: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                      Choose Admin Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminForm.password}
                      onChange={(e) => setAdminForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#3456D1]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-[#0B1F44] hover:bg-[#143269] text-white text-sm font-semibold cursor-pointer"
                  >
                    Claim & Activate Admin Console
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
