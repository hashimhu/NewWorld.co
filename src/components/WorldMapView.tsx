import { useMemo, useState } from 'react';
import { ArrowRight, Search, Shield, Landmark, Globe2 } from 'lucide-react';
import { CONTINENT_PATHS, MAP_HEIGHT, MAP_WIDTH, buildArcPath, projectLatLon } from '../lib/worldMapPaths.ts';
import { TOTAL_WORLD_PLOTS, computeCountryPower, getMilitaryPower } from '../../shared/catalog.ts';
import type { CountryState, PlayerProfile, TradeOffer } from '../../shared/types.ts';

interface WorldMapViewProps {
  countries: CountryState[];
  countryMap: Record<string, CountryState>;
  selectedCode: string;
  player: PlayerProfile;
  trades: TradeOffer[];
  totalVillasClaimed: number;
  onSelectCountry: (code: string) => void;
  onEnterNation: (code: string) => void;
  onOpenMarket: () => void;
  onOpenSports: () => void;
  onLogout: () => void;
}

const REGIONS = ['All', 'Americas', 'Europe', 'Asia', 'Middle East', 'Africa', 'Oceania'] as const;

export function WorldMapView({
  countries,
  countryMap,
  selectedCode,
  player,
  trades,
  totalVillasClaimed,
  onSelectCountry,
  onEnterNation,
  onOpenMarket,
  onOpenSports,
  onLogout,
}: WorldMapViewProps) {
  const [regionFilter, setRegionFilter] = useState<(typeof REGIONS)[number]>('All');
  const [query, setQuery] = useState('');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

  const selected = countryMap[selectedCode] ?? countries[0];
  const home = countryMap[player.homeCountry];

  const rankedPowers = useMemo(() => {
    const scores = countries.map((c) => ({ code: c.code, power: computeCountryPower(c) }));
    scores.sort((a, b) => b.power - a.power);
    return Object.fromEntries(scores.map((s, idx) => [s.code, { rank: idx + 1, power: s.power }]));
  }, [countries]);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return countries.filter((c) => {
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.capital.toLowerCase().includes(q)
      );
    });
  }, [countries, regionFilter, query]);

  // Trade route arcs connecting active trade listings
  const tradeArcs = useMemo(() => {
    return trades.slice(0, 12).flatMap((t) => {
      const from = countryMap[t.sellerCountry];
      const to = t.buyerCountry ? countryMap[t.buyerCountry] : null;
      if (!from || !to) return [];
      const p1 = projectLatLon(from.lat, from.lon);
      const p2 = projectLatLon(to.lat, to.lon);
      return [{ id: t.id, d: buildArcPath(p1, p2) }];
    });
  }, [trades, countryMap]);

  const hovered = hoveredCode ? countryMap[hoveredCode] : null;
  const selPower = rankedPowers[selected.code];
  const selMilPower = getMilitaryPower(selected.military);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
      {/* Compact Player & World Status Strip (unboxed metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3.5 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold text-[#F1F5F9]">
            {home?.flag} {player.name}
          </span>
          <span className="text-[#64748B]" aria-hidden="true">·</span>
          <span className="font-mono text-[#E2B155] tabular-nums">
            ${player.cashK.toLocaleString()}K
          </span>
          <span className="text-[#64748B]" aria-hidden="true">·</span>
          <span className="text-[#94A3B8] tabular-nums">
            {player.prestige} prestige
          </span>
          <span className="text-[#64748B]" aria-hidden="true">·</span>
          <span className="text-[#94A3B8] tabular-nums">
            {totalVillasClaimed.toLocaleString()} / {TOTAL_WORLD_PLOTS.toLocaleString()} villas claimed
          </span>
        </div>
        <button
          onClick={onLogout}
          className="text-xs text-[#94A3B8] hover:text-[#F1F5F9] transition-colors whitespace-nowrap cursor-pointer"
        >
          Sign out
        </button>
      </div>

      {/* Main Split: Dominant Interactive Atlas Map + Nation Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Interactive Cartographic World Map */}
        <div className="xl:col-span-8 bg-[#121D2A] border border-white/10 rounded-lg overflow-hidden flex flex-col">
          {/* Map Toolbar */}
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-[#0E1722] p-1 rounded-md overflow-x-auto">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  onClick={() => setRegionFilter(r)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    regionFilter === r
                      ? 'bg-[#E2B155] text-[#0E1722]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#94A3B8] whitespace-nowrap">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#2EA075]" /> Open Border
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#E2B155]" /> Selective
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#C94C4C]" /> Closed
              </span>
            </div>
          </div>

          {/* Interactive SVG Atlas Canvas */}
          <div className="relative flex-1 min-h-[340px] sm:min-h-[430px] bg-[#0B131D]">
            <svg
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className="w-full h-full block select-none"
              role="img"
              aria-label="Interactive world atlas of 50 nations"
            >
              <defs>
                <radialGradient id="oceanGlow" cx="50%" cy="48%" r="65%">
                  <stop offset="0%" stopColor="#16273B" />
                  <stop offset="100%" stopColor="#0A121B" />
                </radialGradient>
              </defs>

              <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#oceanGlow)" />

              {/* Subtle Graticule Latitude / Longitude Lines */}
              {[100, 200, 300, 400].map((y) => (
                <line
                  key={`lat-${y}`}
                  x1={0}
                  y1={y}
                  x2={MAP_WIDTH}
                  y2={y}
                  stroke="rgba(148,163,184,0.08)"
                  strokeWidth={1}
                />
              ))}
              {[125, 250, 375, 500, 625, 750, 875].map((x) => (
                <line
                  key={`lon-${x}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={MAP_HEIGHT}
                  stroke="rgba(148,163,184,0.08)"
                  strokeWidth={1}
                />
              ))}

              {/* Continent Silhouettes */}
              {CONTINENT_PATHS.map((cont) => (
                <path
                  key={cont.id}
                  d={cont.d}
                  fill="#1C2B3B"
                  stroke="rgba(148,163,184,0.22)"
                  strokeWidth={1}
                />
              ))}

              {/* Live Trade / Arms Arcs */}
              {tradeArcs.map((arc) => (
                <path
                  key={arc.id}
                  d={arc.d}
                  fill="none"
                  stroke="#E2B155"
                  strokeOpacity={0.5}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
              ))}

              {/* All 50 Country Nodes */}
              {countries.map((c) => {
                const { x, y } = projectLatLon(c.lat, c.lon);
                const isSelected = c.code === selected.code;
                const isDimmed = regionFilter !== 'All' && c.region !== regionFilter;
                const borderColor =
                  c.border.mode === 'closed'
                    ? '#C94C4C'
                    : c.border.mode === 'selective'
                    ? '#E2B155'
                    : '#2EA075';

                return (
                  <g
                    key={c.code}
                    transform={`translate(${x}, ${y})`}
                    onClick={() => onSelectCountry(c.code)}
                    onDoubleClick={() => onEnterNation(c.code)}
                    onMouseEnter={() => setHoveredCode(c.code)}
                    onMouseLeave={() => setHoveredCode(null)}
                    className="cursor-pointer"
                    opacity={isDimmed ? 0.25 : 1}
                  >
                    {isSelected && (
                      <circle r={13} fill="#E2B155" fillOpacity={0.18} stroke="#E2B155" strokeWidth={1.5} />
                    )}
                    <circle
                      r={isSelected ? 6.5 : 4.6}
                      fill={borderColor}
                      stroke="#0E1722"
                      strokeWidth={1.5}
                    />
                    {(isSelected || hoveredCode === c.code) && (
                      <text
                        y={-12}
                        textAnchor="middle"
                        fill="#F1F5F9"
                        fontSize={10}
                        fontWeight={600}
                        style={{ pointerEvents: 'none' }}
                      >
                        {c.code}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Hover Tooltip */}
            {hovered && (
              <div className="pointer-events-none absolute bottom-3 left-3 bg-[#0E1722]/95 border border-white/15 rounded-md px-3 py-2 text-xs">
                <div className="font-semibold text-[#F1F5F9]">
                  {hovered.flag} {hovered.name}
                </div>
                <div className="text-[#94A3B8] font-mono tabular-nums mt-0.5">
                  GDP ${hovered.gdpB.toLocaleString()}B · {hovered.border.mode.toUpperCase()} border · {hovered.claimedVillaCount}/1,000 villas
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Nation Inspector Panel */}
        <div className="xl:col-span-4 bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-col gap-4">
          <div className="relative h-32 -mx-5 -mt-5 rounded-t-lg overflow-hidden">
            <img
              src="/src/assets/images/villa_estate_showcase_1798136504657.jpg"
              alt="Residential villa neighborhood showcase"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14202E] via-[#14202E]/40 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between">
              <div>
                <div className="text-[11px] font-medium text-[#E2B155]">
                  #{selPower?.rank ?? 1} Global Power · {selected.region}
                </div>
                <h2 className="font-display text-3xl font-bold text-[#F1F5F9] leading-none">
                  {selected.flag} {selected.name}
                </h2>
              </div>
              <span className="font-mono text-xs text-[#CBD5E1]">{selected.capital}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm border-b border-white/10 pb-4">
            <div>
              <div className="text-[11px] text-[#94A3B8]">Economy GDP</div>
              <div className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                ${selected.gdpB.toLocaleString()}B
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Treasury</div>
              <div className="font-mono font-semibold text-[#E2B155] tabular-nums">
                ${selected.treasuryM.toLocaleString()}M
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Military Rating</div>
              <div className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                {selMilPower.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Villa Plots</div>
              <div className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                {selected.claimedVillaCount} / 1,000
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-[#CBD5E1]">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8] flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5" /> President
              </span>
              <span className="font-medium truncate max-w-[160px]">
                {selected.president?.name ?? 'Open Election'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8] flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5" /> Prime Minister
              </span>
              <span className="font-medium truncate max-w-[160px]">
                {selected.primeMinister?.name ?? 'Open Election'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Border Control
              </span>
              <span className="font-mono uppercase text-[#E2B155]">
                {selected.border.mode} · {selected.border.importTariffPct}% tariff
              </span>
            </div>
          </div>

          <div className="text-xs text-[#94A3B8] border-t border-white/10 pt-3 space-y-1">
            <div>
              Football: <span className="text-[#F1F5F9]">{selected.football.name}</span> ({selected.football.rating} OVR)
            </div>
            <div>
              Cricket: <span className="text-[#F1F5F9]">{selected.cricket.name}</span> ({selected.cricket.rating} OVR)
            </div>
          </div>

          <div className="mt-auto flex flex-col gap-2 pt-2">
            <button
              onClick={() => onEnterNation(selected.code)}
              className="w-full py-2.5 px-4 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              Open {selected.name} & Claim Villa
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onOpenMarket}
                className="py-2 px-3 bg-[#192737] hover:bg-[#223447] text-[#F1F5F9] text-xs font-medium rounded-md border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                Trade Jets & Supply
              </button>
              <button
                onClick={onOpenSports}
                className="py-2 px-3 bg-[#192737] hover:bg-[#223447] text-[#F1F5F9] text-xs font-medium rounded-md border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                Play Match
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Browse All 50 Nations Directory Grid */}
      <div className="bg-[#14202E] border border-white/10 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-display text-2xl font-bold text-[#F1F5F9]">
            All 50 Nations Directory
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country or capital..."
              className="w-full bg-[#0E1722] border border-white/12 rounded-md pl-8 pr-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {filteredList.map((c) => {
            const rankInfo = rankedPowers[c.code];
            const isActive = c.code === selected.code;
            return (
              <button
                key={c.code}
                onClick={() => onEnterNation(c.code)}
                className={`p-3 rounded-md text-left border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1D2E42] border-[#E2B155]/70'
                    : 'bg-[#0E1722]/70 border-white/8 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#F1F5F9] truncate">
                    {c.flag} {c.name}
                  </span>
                  <span className="font-mono text-[10px] text-[#94A3B8]">#{rankInfo?.rank}</span>
                </div>
                <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums truncate">
                  ${c.gdpB.toLocaleString()}B · 50 cities · {c.claimedVillaCount} villas
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
