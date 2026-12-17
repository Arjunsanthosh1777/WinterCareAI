import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Heart,
  MapPin,
  Package,
  QrCode,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { SnowfallOverlay } from '../components/SnowfallOverlay';
import { SnowflakeLogo } from '../components/SnowflakeLogo';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import type { PlatformStats, Shelter } from '../types/wintercare';

export function LandingPage() {
  const { user, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [contactSent, setContactSent] = useState(false);
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsRes, sheltersRes] = await Promise.all([
          apiRequest<{ stats: PlatformStats }>('/api/stats/public'),
          apiRequest<{ shelters: Shelter[] }>('/api/shelters'),
        ]);
        if (active) {
          setStats(statsRes.stats);
          setShelters(sheltersRes.shelters.slice(0, 3));
        }
      } catch {
        // graceful fallback handled below
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleQuickDemo = async (role: 'donor' | 'volunteer' | 'shelter') => {
    try {
      await demoLogin(role);
      navigate(role === 'donor' ? '/donor' : role === 'volunteer' ? '/volunteer' : '/shelter');
    } catch {
      navigate('/login');
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) return;
    setContactSubmitting(true);
    setContactError('');
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactSent(true);
      setContactForm({ name: '', email: '', message: '' });
    } catch (err) {
      setContactError((err as Error).message || 'Could not send message. Please try again.');
    } finally {
      setContactSubmitting(false);
    }
  };

  const roleHome =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'shelter'
      ? '/shelter'
      : user?.role === 'volunteer'
      ? '/volunteer'
      : '/donor';

  return (
    <div className="min-h-screen bg-[#F4F7FF] text-[#0B1F44]">
      {/* Dark Winter Hero & Clean 3-Zone Top Bar */}
      <div className="relative bg-[#0B1F44] text-white overflow-hidden">
        {/* Background Hero Photo with Measured Contrast Scrim */}
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_winter_charity_1797488901832.jpg"
            alt="Mother and child bundled in warm winter coats embracing in gentle snow"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-right opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F44] via-[#0B1F44]/85 to-[#0B1F44]/20" />
        </div>

        {/* Gentle Layered Winter Snowfall */}
        <SnowfallOverlay className="absolute inset-0 z-[5]" />

        {/* 3-Zone Header */}
        <header className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-8">
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <SnowflakeLogo className="w-7 h-7 text-white" />
            <span className="text-xl font-bold tracking-tight text-white">WinterCare AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
            <a href="#top" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#impact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Impact
            </a>
            <Link
              to="/shelters-map"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Shelters
            </Link>
            <a href="#contact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <Link
                to={roleHome}
                className="px-5 py-2.5 rounded-xl bg-white text-[#0B1F44] text-sm font-semibold hover:bg-[#E0EFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-xl bg-white text-[#0B1F44] text-sm font-semibold hover:bg-[#E0EFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        {/* Hero Focal Content */}
        <section id="top" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-24 sm:pt-16 sm:pb-28">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#E0EFFF] mb-3 tracking-wide">
              Donate · Support · Spread Warmth
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-white text-balance">
              Warm Hearts. A Kinder Winter.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              Together, we bring warmth to families and shelters facing winter hardship. Smart AI
              matches your blankets and winter clothing to verified shelters in real time, tracked
              from doorstep pickup to QR-confirmed delivery.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/donate' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-lg shadow-indigo-950/40 transition-all whitespace-nowrap shrink-0"
              >
                <span>Donate Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register?role=volunteer"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/35 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold backdrop-blur-xs transition-all whitespace-nowrap shrink-0"
              >
                <span>Become a Volunteer</span>
              </Link>
            </div>

            {/* Live Stats Row inside Hero Bottom */}
            <div className="mt-12 grid grid-cols-3 gap-6 max-w-lg pt-6 border-t border-white/15">
              <div>
                <div className="flex items-center gap-2 text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  <Heart className="w-5 h-5 text-[#E0EFFF] shrink-0" />
                  <span>{stats ? stats.peopleHelpedEstimate.toLocaleString() : '165+'}</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">People Helped</p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  <Package className="w-5 h-5 text-[#E0EFFF] shrink-0" />
                  <span>{stats ? stats.totalItemsDonated.toLocaleString() : '55'}</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">Winter Items Listed</p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  <MapPin className="w-5 h-5 text-[#E0EFFF] shrink-0" />
                  <span>{stats ? stats.registeredShelters.toLocaleString() : '6'}</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">Partner Shelters</p>
              </div>
            </div>
          </div>
        </section>

        {/* Smooth Snowy Transition Wave */}
        <div className="relative z-10 -mb-1">
          <svg viewBox="0 0 1440 72" fill="none" className="w-full h-10 sm:h-14 preserve-3d" preserveAspectRatio="none">
            <path
              d="M0 44C280 8 560 64 840 38C1080 16 1280 28 1440 48V72H0V44Z"
              fill="#F4F7FF"
            />
          </svg>
        </div>
      </div>

      {/* Quick Hackathon Role Launchpad */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 -mt-2 pb-12">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F44]">
              Explore Interactive Role Portals (Demo Environment)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Jump directly into a pre-seeded demo account or register your own account to test the full AI matching and QR delivery lifecycle.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleQuickDemo('donor')}
              className="px-4 py-2 rounded-xl bg-[#E0EFFF] text-[#0B1F44] hover:bg-[#d1e7ff] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Demo as Donor
            </button>
            <button
              type="button"
              onClick={() => void handleQuickDemo('volunteer')}
              className="px-4 py-2 rounded-xl bg-[#E0EFFF] text-[#0B1F44] hover:bg-[#d1e7ff] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Demo as Volunteer
            </button>
            <button
              type="button"
              onClick={() => void handleQuickDemo('shelter')}
              className="px-4 py-2 rounded-xl bg-[#E0EFFF] text-[#0B1F44] hover:bg-[#d1e7ff] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Demo as Shelter
            </button>
            <Link
              to="/login?tab=admin"
              className="px-4 py-2 rounded-xl bg-[#0B1F44] text-white hover:bg-[#143269] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Admin Console
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#3456D1] mb-2">How WinterCare AI Works</p>
          <h2 className="text-3xl font-bold tracking-tight text-[#0B1F44] text-balance">
            From your closet to a verified shelter in four transparent steps.
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01. Donate Essentials',
              desc: 'Upload photos, item condition, quantity, and pickup address in under two minutes.',
              icon: GiftIcon,
              link: '/donate',
              cta: 'Start Donation',
            },
            {
              step: '02. Transparent AI Match',
              desc: 'Our weighted scoring engine evaluates item fit, shelter urgency, distance, and quantity before you confirm.',
              icon: Sparkles,
              link: '/ai-matching',
              cta: 'View AI Matching',
            },
            {
              step: '03. Volunteer Dispatch',
              desc: 'Verified local volunteers accept pickup routes and update live transit milestones.',
              icon: Truck,
              link: '/volunteer',
              cta: 'Volunteer Hub',
            },
            {
              step: '04. QR-Verified Receipt',
              desc: 'Shelters scan the donation QR code upon arrival so donors see confirmed community impact.',
              icon: QrCode,
              link: '/tracking',
              cta: 'Track Shipment',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between hover:border-[#3456D1]/40 transition-colors"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#E0EFFF] text-[#3456D1] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0B1F44]">{item.step}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
                <Link
                  to={item.link}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3456D1] hover:underline"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Donation Categories Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#3456D1] mb-2">Most Needed Items</p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0B1F44]">
              Winter Donation Categories
            </h2>
          </div>
          <Link
            to="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3456D1] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Browse All Available Items</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              title: 'Wool Blankets',
              category: 'Blankets',
              caption: 'High urgency across night shelters',
              img: '/src/assets/images/item_wool_blankets_1797488900742.jpg',
            },
            {
              title: 'Insulated Jackets',
              category: 'Jackets',
              caption: 'Adult & youth weatherproof coats',
              img: '/src/assets/images/item_winter_jacket_1797488901612.jpg',
            },
            {
              title: 'Knit Sweaters',
              category: 'Sweaters',
              caption: 'Layered wool & fleece warmth',
              img: '/src/assets/images/item_knit_sweater_1797488902799.jpg',
            },
            {
              title: 'Thermal Gloves',
              category: 'Gloves',
              caption: 'Cold-night hand & sock kits',
              img: '/src/assets/images/item_winter_gloves_1797488900876.jpg',
            },
          ].map((cat) => (
            <Link
              key={cat.title}
              to={`/browse?category=${encodeURIComponent(cat.category)}`}
              className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:border-[#3456D1]/40 transition-colors"
            >
              <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                <SafeImage
                  src={cat.img}
                  alt={cat.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <h3 className="text-base font-bold text-[#0B1F44]">{cat.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{cat.caption}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Shelters + Community Impact */}
      <section id="impact" className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <p className="text-xs font-semibold text-[#3456D1]">Live Shelter Network (Demo Data)</p>
                  <h2 className="text-2xl font-bold text-[#0B1F44] mt-1">
                    Featured Shelters Seeking Support
                  </h2>
                </div>
                <Link
                  to="/shelters-map"
                  className="px-4 py-2 rounded-xl bg-[#E0EFFF] text-[#3456D1] text-xs font-semibold hover:bg-[#d1e7ff] transition-colors whitespace-nowrap shrink-0"
                >
                  Open Shelter Map
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {shelters.map((shelter) => (
                  <div
                    key={shelter.shelterId}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#3456D1]" />
                        <h3 className="text-sm font-bold text-[#0B1F44]">
                          {shelter.organizationName}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {shelter.address} · Stock health {shelter.stockHealthPercent}%
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-xs font-semibold ${
                          shelter.urgency === 'Urgent'
                            ? 'text-[#EF4444]'
                            : shelter.urgency === 'Moderate'
                            ? 'text-[#F59E0B]'
                            : 'text-[#16A36A]'
                        }`}
                      >
                        {shelter.urgency} Priority
                      </span>
                      <Link
                        to="/ai-matching"
                        className="px-3 py-1.5 rounded-lg bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] transition-colors whitespace-nowrap"
                      >
                        Match Donation
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-6 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
                Human-confirmed AI allocations
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#3456D1]" />
                4 role-based portals
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A36A]" />
                QR-verified shelter handoffs
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200/80 bg-[#0B1F44] text-white flex flex-col">
            <div className="h-56 overflow-hidden">
              <SafeImage
                src="/src/assets/images/volunteer_winter_delivery_1797488902000.jpg"
                alt="WinterCare AI volunteer delivering warm wool blankets"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-bold text-white">Be a Volunteer Courier</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Bridge the last mile between neighborhood donors and shelters. Choose flexible
                  pickup routes and track every delivery to confirmation.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  to="/register?role=volunteer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold transition-colors"
                >
                  <span>Join Volunteer Team</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-semibold text-[#3456D1] mb-2">Community Voices</p>
          <h2 className="text-3xl font-bold tracking-tight text-[#0B1F44]">
            Measured Transparency Across Every Delivery
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              quote:
                'Before WinterCare AI, surplus blankets sat in storage for days. AI matching routed 25 wool blankets to our shelter within 4 hours of posting our urgent need.',
              author: 'Lakshmi Pillai',
              role: 'Shelter Coordinator, Hope Shelter (Demo)',
            },
            {
              quote:
                'Seeing the exact breakdown of why my jackets matched Coastal Care—and scanning the final QR confirmation—gave our family complete confidence to donate more.',
              author: 'Arjun Santhosh',
              role: 'Community Donor, Trivandrum',
            },
            {
              quote:
                'The volunteer queue lets me pick up packages on my evening commute and update transit status with one tap, saving our team hours of manual phone calls.',
              author: 'Meera Nair',
              role: 'Volunteer Courier, Kerala Drive',
            },
          ].map((t) => (
            <div key={t.author} className="bg-white rounded-2xl border border-slate-200/80 p-6">
              <p className="text-sm text-slate-700 leading-relaxed">"{t.quote}"</p>
              <div className="mt-5 pt-4 border-t border-slate-100">
                <p className="text-sm font-bold text-[#0B1F44]">{t.author}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contact & Footer */}
      <footer id="contact" className="bg-[#0B1F44] text-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <SnowflakeLogo className="w-7 h-7 text-white" />
              <span className="text-xl font-bold tracking-tight">WinterCare AI</span>
            </div>
            <p className="mt-3 text-sm text-slate-300 max-w-sm leading-relaxed">
              An intelligent winter donation management platform connecting donors, verified NGOs,
              shelters, and volunteers. Together, for a warmer tomorrow.
            </p>
            <div className="mt-6 flex flex-wrap gap-5 text-xs text-slate-300">
              <Link to="/browse" className="hover:text-white">
                Browse Donations
              </Link>
              <Link to="/shelters-map" className="hover:text-white">
                Nearby Shelters
              </Link>
              <Link to="/ai-matching" className="hover:text-white">
                AI Matching
              </Link>
              <Link to="/tracking" className="hover:text-white">
                Track Donation
              </Link>
              <Link to="/aws-architecture" className="hover:text-white">
                AWS Architecture
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <h3 className="text-base font-bold text-white mb-3">Contact & Shelter Partnerships</h3>
            {contactSent ? (
              <div className="rounded-xl bg-[#16A36A]/20 border border-[#16A36A]/40 p-4 text-sm text-emerald-100">
                Thank you for reaching out. Our shelter coordination team has logged your message.
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={contactForm.name}
                  onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                  className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E0EFFF]"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={contactForm.email}
                  onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                  className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E0EFFF]"
                />
                <input
                  type="text"
                  required
                  placeholder="How can we coordinate warmth in your area?"
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E0EFFF]"
                />
                <div className="sm:col-span-2 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-400">
                    {contactError ? (
                      <span className="text-red-300">{contactError}</span>
                    ) : (
                      'support@wintercare.org · Regional Winter Relief Network'
                    )}
                  </span>
                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-[#3456D1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {contactSubmitting ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-4 sm:px-8 text-center text-xs text-slate-400">
          WinterCare AI · Warm Hearts. A Kinder Winter. · Together, for a warmer tomorrow.
        </div>
      </footer>
    </div>
  );
}

function GiftIcon({ className }: { className?: string }) {
  return <Package className={className} />;
}
