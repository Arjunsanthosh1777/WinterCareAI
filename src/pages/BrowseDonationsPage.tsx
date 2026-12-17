import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, Search, Sparkles } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiRequest } from '../services/apiClient';
import type { Donation } from '../types/wintercare';

const CATEGORIES = [
  'All',
  'Blankets',
  'Jackets',
  'Sweaters',
  'Winter clothing',
  'Gloves',
  'Socks',
  'Other essentials',
];

export function BrowseDonationsPage() {
  const [searchParams] = useSearchParams();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(8);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (category !== 'All') params.set('category', category);
        if (locationFilter !== 'All') params.set('location', locationFilter);
        if (conditionFilter !== 'All') params.set('condition', conditionFilter);
        if (search.trim()) params.set('search', search.trim());

        const res = await apiRequest<{ donations: Donation[] }>(
          `/api/donations?${params.toString()}`
        );
        if (active) setDonations(res.donations);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [category, locationFilter, conditionFilter, search]);

  const visibleDonations = donations.slice(0, visibleCount);

  return (
    <DashboardLayout
      title="Browse Donations"
      subtitle="Explore available winter clothing and blankets ready for shelter allocation."
      action={
        <Link
          to="/donate"
          className="px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#4338CA] whitespace-nowrap shrink-0"
        >
          + Donate Items
        </Link>
      }
    >
      {/* Top Search Bar */}
      <div className="mb-6 relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search donations by item, city, or description..."
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-slate-200/80 text-sm focus:outline-none focus:border-[#3456D1]"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Filter Sidebar matching Reference #4 */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-5">
          <div>
            <h2 className="text-xs font-bold text-[#0B1F44] mb-2.5">Categories</h2>
            <div className="space-y-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    category === cat
                      ? 'bg-[#E0EFFF] text-[#3456D1] font-semibold'
                      : 'text-slate-600 hover:bg-[#F4F7FF]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#0B1F44] mb-1.5">Location</label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="All">All Locations</option>
                <option value="Trivandrum">Trivandrum</option>
                <option value="Kollam">Kollam</option>
                <option value="Kozhikode">Kozhikode</option>
                <option value="Kochi">Kochi</option>
                <option value="Thrissur">Thrissur</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F44] mb-1.5">Condition</label>
              <select
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="All">All Conditions</option>
                <option value="New">New</option>
                <option value="Like New">Like New</option>
                <option value="Good">Good</option>
                <option value="Gently Used">Gently Used</option>
              </select>
            </div>
          </div>
        </aside>

        {/* Right Catalog Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-slate-200/80 h-72 animate-pulse"
                />
              ))}
            </div>
          ) : visibleDonations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
              <p className="text-sm font-bold text-[#0B1F44]">No matching donations found</p>
              <p className="text-xs text-slate-500 mt-1">
                Try clearing filters or submit a new winter item donation.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setLocationFilter('All');
                  setConditionFilter('All');
                  setSearch('');
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-[#E0EFFF] text-[#3456D1] text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {visibleDonations.map((don) => (
                  <div
                    key={don.donationId}
                    className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between hover:border-[#3456D1]/40 transition-colors"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-slate-100">
                        <SafeImage
                          src={don.imageUrls[0]}
                          alt={don.itemName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-bold text-[#0B1F44] line-clamp-1">
                          {don.itemName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 tabular-nums">
                          {don.quantity} pcs · {don.condition}
                        </p>
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                          <MapPin className="w-3.5 h-3.5 text-[#3456D1] shrink-0" />
                          <span className="truncate">{don.location}</span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-500 truncate">
                          Donor: {don.donorName} ·{' '}
                          <span
                            className={
                              don.status === 'Available'
                                ? 'text-[#16A36A] font-semibold'
                                : 'text-[#3456D1] font-semibold'
                            }
                          >
                            {don.status}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      {don.status === 'Available' ? (
                        <Link
                          to={`/ai-matching?donationId=${don.donationId}`}
                          className="w-full py-2.5 rounded-xl bg-[#0B1F44] hover:bg-[#3456D1] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Request / AI Match</span>
                        </Link>
                      ) : (
                        <Link
                          to={`/tracking/${don.trackingId}`}
                          className="w-full py-2.5 rounded-xl bg-[#E0EFFF] text-[#3456D1] hover:bg-[#d1e7ff] text-xs font-semibold flex items-center justify-center transition-colors"
                        >
                          Track Delivery
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {donations.length > visibleCount && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 6)}
                    className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0B1F44] hover:bg-slate-50 cursor-pointer"
                  >
                    Load More Donations
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
