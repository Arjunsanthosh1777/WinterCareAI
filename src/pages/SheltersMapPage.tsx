import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { ExternalLink, MapPin, Phone, Search } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiRequest } from '../services/apiClient';
import type { Shelter, ShelterRequest, UrgencyLevel } from '../types/wintercare';

interface ShelterWithRequests extends Shelter {
  requests?: ShelterRequest[];
}

function createPinIcon(urgency: UrgencyLevel) {
  const color =
    urgency === 'Urgent' ? '#EF4444' : urgency === 'Moderate' ? '#F59E0B' : '#3456D1';
  return L.divIcon({
    className: 'wintercare-map-pin',
    html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2.5px solid #ffffff;box-shadow:0 4px 10px rgba(11,31,68,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#ffffff;transform:rotate(45deg);"></div></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
    popupAnchor: [0, -26],
  });
}

function MapFlyTo({ target }: { target: ShelterWithRequests | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.flyTo([target.latitude, target.longitude], 11, { duration: 0.7 });
    }
  }, [target, map]);
  return null;
}

export function SheltersMapPage() {
  const [shelters, setShelters] = useState<ShelterWithRequests[]>([]);
  const [search, setSearch] = useState('');
  const [urgency, setUrgency] = useState('All');
  const [selected, setSelected] = useState<ShelterWithRequests | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (urgency !== 'All') params.set('urgency', urgency);

      const res = await apiRequest<{ shelters: ShelterWithRequests[] }>(
        `/api/shelters?${params.toString()}`
      );
      if (active) {
        setShelters(res.shelters);
        if (!selected && res.shelters.length > 0) {
          setSelected(res.shelters[0]);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [search, urgency]);

  return (
    <DashboardLayout
      title="Nearby Shelters Map"
      subtitle="Interactive OpenStreetMap shelter directory with live urgency and item requirements."
      action={
        <Link
          to="/donate"
          className="px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#4338CA] whitespace-nowrap shrink-0"
        >
          Donate to Shelter
        </Link>
      }
    >
      {/* Clear Demonstration Notice */}
      <div className="mb-4 px-4 py-2.5 rounded-xl bg-[#E0EFFF]/70 border border-[#3456D1]/20 text-xs text-[#0B1F44] flex flex-wrap items-center justify-between gap-2">
        <span>
          Showing clearly labeled demonstration shelter locations until partner organizations
          complete verification.
        </span>
        <div className="flex items-center gap-4 text-[11px] font-semibold">
          <span className="text-[#EF4444]">● Urgent</span>
          <span className="text-[#F59E0B]">● Moderate</span>
          <span className="text-[#3456D1]">● Normal</span>
        </div>
      </div>

      {/* Search & Urgency Filter Bar */}
      <div className="mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shelters by name, city, or street..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200/80 text-sm focus:outline-none focus:border-[#3456D1]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-slate-200/80">
          {['All', 'Urgent', 'Moderate', 'Normal'].map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUrgency(u)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                urgency === u
                  ? 'bg-[#0B1F44] text-white'
                  : 'text-slate-600 hover:bg-[#F4F7FF]'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Map Viewport */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 overflow-hidden min-h-[480px] relative">
          <MapContainer
            center={[9.9312, 76.2673]}
            zoom={7}
            style={{ width: '100%', height: '520px' }}
            scrollWheelZoom={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapFlyTo target={selected} />

            {shelters.map((shelter) => (
              <Marker
                key={shelter.shelterId}
                position={[shelter.latitude, shelter.longitude]}
                icon={createPinIcon(shelter.urgency)}
                eventHandlers={{
                  click: () => setSelected(shelter),
                }}
              >
                <Popup>
                  <div className="min-w-[220px] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0B1F44] m-0">
                        {shelter.organizationName}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 m-0">{shelter.address}</p>
                    <p
                      className={`text-xs font-semibold m-0 ${
                        shelter.urgency === 'Urgent'
                          ? 'text-[#EF4444]'
                          : shelter.urgency === 'Moderate'
                          ? 'text-[#F59E0B]'
                          : 'text-[#3456D1]'
                      }`}
                    >
                      {shelter.urgency} Need · Stock {shelter.stockHealthPercent}%
                    </p>
                    {shelter.requests && shelter.requests.length > 0 && (
                      <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-700">
                        Needs:{' '}
                        {shelter.requests
                          .map((r) => `${r.quantityRequired - r.quantityFulfilled} ${r.itemName}`)
                          .join(', ')}
                      </div>
                    )}
                    <div className="pt-2 flex items-center gap-2">
                      <Link
                        to="/ai-matching"
                        className="px-3 py-1.5 rounded-lg bg-[#3456D1] text-white text-xs font-semibold no-underline"
                      >
                        Match Items →
                      </Link>
                      <a
                        href={`https://www.openstreetmap.org/directions?to=${shelter.latitude},${shelter.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[#0B1F44] text-xs font-medium inline-flex items-center gap-1 no-underline"
                      >
                        <span>Directions</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {/* Right Shelter List & Details */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col max-h-[520px]">
          <h2 className="text-sm font-bold text-[#0B1F44] mb-3">
            Partner Shelters ({shelters.length})
          </h2>
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {shelters.map((s) => (
              <div
                key={s.shelterId}
                onClick={() => setSelected(s)}
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selected?.shelterId === s.shelterId
                    ? 'border-[#3456D1] bg-[#E0EFFF]/45'
                    : 'border-slate-200/80 hover:bg-[#F4F7FF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#0B1F44]">{s.organizationName}</h3>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      s.urgency === 'Urgent'
                        ? 'text-[#EF4444]'
                        : s.urgency === 'Moderate'
                        ? 'text-[#F59E0B]'
                        : 'text-[#16A36A]'
                    }`}
                  >
                    {s.urgency}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#3456D1] shrink-0" />
                  <span className="truncate">{s.address}</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <Phone className="w-3 h-3 shrink-0" />
                  <span>{s.contact}</span>
                </p>
                {s.requests && s.requests.length > 0 && (
                  <p className="text-[11px] font-medium text-[#0B1F44] mt-2">
                    Open Needs: {s.requests[0].quantityRequired - s.requests[0].quantityFulfilled}{' '}
                    {s.requests[0].itemName}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
