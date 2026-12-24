import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Home,
  Building2,
  Vote,
  Shield,
  Briefcase,
  Search,
  Coins,
  Plane,
  CheckCircle2,
  ArrowUpCircle,
  BarChart3,
  Plus,
  Trash2,
  Clock,
  Lock,
} from 'lucide-react';
import {
  BUILDINGS,
  BUILDING_MAP,
  CAREER_TRACKS,
  MILITARY_UNITS,
  PLOTS_PER_CITY,
  RESOURCES,
  RESOURCE_MAP,
  VILLA_CLAIM_COST_K,
  VILLA_TIERS,
  getMilitaryPower,
  getRankForXp,
} from '../../shared/catalog.ts';
import type {
  BorderMode,
  BorderPolicy,
  BuildRequest,
  BuildingCategory,
  BuildingKey,
  CareerTrackId,
  CitizenPoll,
  CountryState,
  ElectionOffice,
  MilitaryUnitKey,
  PlayerProfile,
  ResourceKey,
  VillaClaim,
} from '../../shared/types.ts';

interface NationCityViewProps {
  country: CountryState;
  countries: CountryState[];
  player: PlayerProfile;
  isAdmin: boolean;
  isPakPM: boolean;
  villas: Record<string, VillaClaim>;
  requests: BuildRequest[];
  polls: CitizenPoll[];
  onBack: () => void;
  onSelectCountry: (code: string) => void;
  onClaimVilla: (countryCode: string, cityIndex: number, plotIndex: number, villaName: string) => void;
  onUpgradeVilla: (villa: VillaClaim) => void;
  onConstructBuilding: (countryCode: string, cityIndex: number, key: BuildingKey, customLabel?: string, requestId?: string) => void;
  onSelectCareer: (track: CareerTrackId) => void;
  onWorkShift: () => void;
  onNominate: (countryCode: string, office: ElectionOffice, platform: string) => void;
  onVote: (countryCode: string, office: ElectionOffice, candidateId: string) => void;
  onCloseElection: (countryCode: string) => void;
  onUpdateBorder: (countryCode: string, border: BorderPolicy, taxPct: number) => void;
  onProduceMilitary: (countryCode: string, unitKey: MilitaryUnitKey, quantity: number) => void;
  onCollectYield: (countryCode: string) => void;
  onOpenCountryChat: () => void;
  onCreatePoll: (countryCode: string, question: string, options: string[]) => void;
  onVotePoll: (poll: CitizenPoll, optionIndex: number) => void;
  onClosePoll: (poll: CitizenPoll) => void;
  onCheckPmInactivity: (countryCode: string) => void;
}

type NationTab = 'villas' | 'build' | 'polls' | 'elections' | 'economy' | 'careers';

const BUILD_CATEGORIES: { id: BuildingCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'dining_retail', label: 'KFC, McD & Malls' },
  { id: 'transport', label: 'Airports & Rail' },
  { id: 'landmark', label: 'Landmarks' },
  { id: 'sports', label: 'Stadiums' },
  { id: 'defense', label: 'Defense' },
];

export function NationCityView({
  country,
  countries,
  player,
  isAdmin,
  isPakPM,
  villas,
  requests,
  polls,
  onBack,
  onSelectCountry,
  onClaimVilla,
  onUpgradeVilla,
  onConstructBuilding,
  onSelectCareer,
  onWorkShift,
  onNominate,
  onVote,
  onCloseElection,
  onUpdateBorder,
  onProduceMilitary,
  onCollectYield,
  onOpenCountryChat,
  onCreatePoll,
  onVotePoll,
  onClosePoll,
  onCheckPmInactivity,
}: NationCityViewProps) {
  const [tab, setTab] = useState<NationTab>('villas');
  const [cityIndex, setCityIndex] = useState(0);
  const [citySearch, setCitySearch] = useState('');
  const [selectedPlot, setSelectedPlot] = useState<number | null>(null);
  const [villaName, setVillaName] = useState(`${player.name}'s Estate`);

  // Build state
  const [buildCat, setBuildCat] = useState<BuildingCategory | 'all'>('all');
  const [customBuildName, setCustomBuildName] = useState('');

  // Election state
  const [platform, setPlatform] = useState('');
  const [nomOffice, setNomOffice] = useState<ElectionOffice>('president');

  // Citizen poll composer state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  // Border state
  const [borderMode, setBorderMode] = useState<BorderMode>(country.border.mode);
  const [visaFee, setVisaFee] = useState(country.border.visaFeeK);
  const [tariff, setTariff] = useState(country.border.importTariffPct);
  const [taxPct, setTaxPct] = useState(country.taxPct);

  useEffect(() => {
    setBorderMode(country.border.mode);
    setVisaFee(country.border.visaFeeK);
    setTariff(country.border.importTariffPct);
    setTaxPct(country.taxPct);
  }, [country.code, country.border.mode, country.border.visaFeeK, country.border.importTariffPct, country.taxPct]);

  const currentCityName = country.cities[cityIndex] ?? country.capital;
  const cityBuildings = country.cityBuildings[String(cityIndex)] ?? [];

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    return country.cities
      .map((name, idx) => ({ name, idx }))
      .filter((item) => !q || item.name.toLowerCase().includes(q));
  }, [country.cities, citySearch]);

  const cityPlots = useMemo(() => {
    return Array.from({ length: PLOTS_PER_CITY }, (_, i) => {
      const id = `${country.code}_${cityIndex}_${i}`;
      return { plotIndex: i, id, claim: villas[id] ?? null };
    });
  }, [country.code, cityIndex, villas]);

  const nationRequests = useMemo(
    () => requests.filter((r) => r.countryCode === country.code && r.status === 'open'),
    [requests, country.code]
  );

  const nationPolls = useMemo(
    () => polls.filter((p) => p.countryCode === country.code),
    [polls, country.code]
  );
  const openPollsCount = useMemo(
    () => nationPolls.filter((p) => p.status === 'open').length,
    [nationPolls]
  );

  const filteredBuildings = useMemo(
    () => (buildCat === 'all' ? BUILDINGS : BUILDINGS.filter((b) => b.category === buildCat)),
    [buildCat]
  );

  const activeRank = getRankForXp(player.careerTrack, player.careerXp);
  const milPower = getMilitaryPower(country.military);
  const visaToClaim = player.homeCountry === country.code ? 0 : country.border.visaFeeK;
  const totalClaimCost = VILLA_CLAIM_COST_K + visaToClaim;
  const isPMHere =
    country.primeMinister?.playerId === player.id ||
    (country.code === 'PAK' && isPakPM);
  const canBuildHere = isPMHere || isAdmin;

  const pmStatusLabel = useMemo(() => {
    const pm = country.primeMinister;
    if (!pm) return 'Seat vacant · First villa claimant becomes PM';
    if (!pm.electedAt || pm.electedAt <= 0) return 'Founding Prime Minister · Active';
    const lastActive = pm.lastActiveAt ?? pm.electedAt;
    const daysInactive = Math.floor(Math.max(0, Date.now() - lastActive) / (24 * 60 * 60 * 1000));
    if (daysInactive === 0) return 'Active today · Auto-removal after 20d inactive';
    if (daysInactive >= 20) return `Inactive ${daysInactive}d · Eligible for replacement`;
    return `Inactive ${daysInactive}d · ${20 - daysInactive}d left before auto-removal`;
  }, [country.primeMinister]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Nation Header Bar */}
      <div className="bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={onBack}
            className="p-2 bg-[#0E1722] border border-white/12 rounded-md text-[#CBD5E1] hover:text-[#F1F5F9] hover:border-[#E2B155]/60 transition-colors cursor-pointer shrink-0"
            aria-label="Back to World Map"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F5F9] leading-none">
                {country.flag} {country.name}
              </h1>
              <select
                value={country.code}
                onChange={(e) => {
                  onSelectCountry(e.target.value);
                  setCityIndex(0);
                  setSelectedPlot(null);
                }}
                className="bg-[#0E1722] border border-white/12 rounded px-2 py-1 text-xs text-[#CBD5E1] focus:outline-none focus:border-[#E2B155]"
                aria-label="Switch country"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-[#94A3B8] font-mono tabular-nums mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>GDP ${country.gdpB.toLocaleString()}B</span>
              <span>·</span>
              <span className="text-[#E2B155]">Treasury ${country.treasuryM.toLocaleString()}M</span>
              <span>·</span>
              <span>Military {milPower.toLocaleString()}</span>
              <span>·</span>
              <span>Happiness {country.happiness}%</span>
              <span>·</span>
              <span>Supply {country.supplyChainIndex}%</span>
              <span>·</span>
              <span>Borders: {country.border.mode.toUpperCase()}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-[11px] text-[#94A3B8]">Your Cash</div>
            <div className="font-mono text-base font-semibold text-[#E2B155] tabular-nums">
              ${player.cashK.toLocaleString()}K
            </div>
          </div>
          <button
            onClick={() => onCollectYield(country.code)}
            className="px-3.5 py-2 bg-[#1E6B52] hover:bg-[#248263] text-[#F1F5F9] text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5" /> Collect Yield
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1.5 bg-[#121D2A] border border-white/10 p-1.5 rounded-lg overflow-x-auto">
        {(
          [
            { id: 'villas', label: 'Cities & Villas (50)', icon: Home },
            { id: 'build', label: 'Build & Landmarks', icon: Building2 },
            { id: 'polls', label: openPollsCount > 0 ? `Polls (${openPollsCount})` : 'Polls', icon: BarChart3 },
            { id: 'elections', label: 'Elections (PM & Pres)', icon: Vote },
            { id: 'economy', label: 'Borders & Supply', icon: Shield },
            { id: 'careers', label: 'Careers & Military', icon: Briefcase },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#E2B155] text-[#0E1722]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CITIES & 20-PLOT VILLA DISTRICT GRID */}
      {tab === 'villas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: 50 Real Cities Selector */}
          <div className="lg:col-span-3 bg-[#14202E] border border-white/10 rounded-lg p-4 flex flex-col max-h-[600px]">
            <div className="text-xs font-semibold text-[#F1F5F9] mb-2">
              50 Cities in {country.name}
            </div>
            <div className="relative mb-2.5">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="Filter city..."
                className="w-full bg-[#0E1722] border border-white/12 rounded pl-8 pr-2.5 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {filteredCities.map((c) => {
                const bCount = (country.cityBuildings[String(c.idx)] ?? []).length;
                const active = c.idx === cityIndex;
                return (
                  <button
                    key={c.idx}
                    onClick={() => {
                      setCityIndex(c.idx);
                      setSelectedPlot(null);
                    }}
                    className={`w-full px-3 py-2 rounded text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E2B155]/20 text-[#E2B155] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="font-mono text-[10px] text-[#64748B] shrink-0">
                      {bCount > 0 ? `${bCount} bld` : '20 plots'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Interactive 20-Plot Villa District */}
          <div className="lg:col-span-9 flex flex-col gap-5">
            <div className="bg-[#14202E] border border-white/10 rounded-lg overflow-hidden">
              <div className="relative h-36">
                <img
                  src="/src/assets/images/villa_estate_showcase_1798136504657.jpg"
                  alt="Luxury villa estates"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#14202E] via-[#14202E]/45 to-transparent" />
                <div className="absolute bottom-3 left-5 right-5 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-[#E2B155]">
                      City #{cityIndex + 1} of 50 · Residential Villa District
                    </div>
                    <h2 className="font-display text-3xl font-bold text-[#F1F5F9]">
                      {currentCityName}, {country.name}
                    </h2>
                  </div>
                  <div className="text-xs font-mono text-[#CBD5E1]">
                    Claim Fee: ${totalClaimCost}K{visaToClaim > 0 ? ` (incl. $${visaToClaim}K visa)` : ''}
                  </div>
                </div>
              </div>

              <div className="p-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {cityPlots.map(({ plotIndex, claim }) => {
                    const isMine = claim?.ownerId === player.id;
                    const isSel = selectedPlot === plotIndex;
                    return (
                      <button
                        key={plotIndex}
                        onClick={() => setSelectedPlot(plotIndex)}
                        className={`p-3 rounded-md border text-left transition-all cursor-pointer ${
                          claim
                            ? isMine
                              ? 'bg-[#17362D] border-[#2EA075]/70'
                              : 'bg-[#1D2838] border-white/15'
                            : isSel
                            ? 'bg-[#292314] border-[#E2B155]'
                            : 'bg-[#0E1722] border-white/10 hover:border-[#E2B155]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-mono text-[#94A3B8]">#{plotIndex + 1}</span>
                          {claim ? (
                            <span className="text-[10px] font-mono text-[#2EA075]">T{claim.tier}</span>
                          ) : (
                            <span className="text-[10px] text-[#E2B155]">Open</span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-[#F1F5F9] truncate">
                          {claim ? claim.villaName : 'Available Plot'}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                          {claim ? claim.ownerName : `$${totalClaimCost}K`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Plot Action Bar */}
                {selectedPlot !== null && (() => {
                  const chosen = cityPlots[selectedPlot];
                  if (!chosen) return null;
                  if (!chosen.claim) {
                    return (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onClaimVilla(country.code, cityIndex, selectedPlot, villaName);
                        }}
                        className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-end gap-3"
                      >
                        <div className="flex-1 min-w-[200px]">
                          <label className="block text-xs text-[#94A3B8] mb-1">
                            Name Villa Plot #{selectedPlot + 1} in {currentCityName}
                          </label>
                          <input
                            type="text"
                            value={villaName}
                            onChange={(e) => setVillaName(e.target.value)}
                            maxLength={50}
                            className="w-full bg-[#0E1722] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F1F5F9] focus:outline-none focus:border-[#E2B155]"
                          />
                        </div>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Claim Villa (${totalClaimCost}K)
                        </button>
                      </form>
                    );
                  }

                  const tierInfo = VILLA_TIERS[chosen.claim.tier - 1];
                  const nextTier = VILLA_TIERS[chosen.claim.tier];
                  const canUpgrade = (chosen.claim.ownerId === player.id || isAdmin) && nextTier;
                  return (
                    <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-[#F1F5F9]">
                          {chosen.claim.villaName} · {tierInfo?.label}
                        </div>
                        <div className="text-xs text-[#94A3B8]">
                          Owner: {chosen.claim.ownerName} · Passive yield: ${tierInfo?.incomePerTickK}K per shift
                        </div>
                      </div>
                      {canUpgrade && (
                        <button
                          onClick={() => onUpgradeVilla(chosen.claim!)}
                          className="px-4 py-2 bg-[#2EA075] hover:bg-[#36B586] text-[#0E1722] text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          Upgrade to {nextTier.label} (${nextTier.upgradeCostK}K)
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Buildings already present in this city */}
            <div className="bg-[#14202E] border border-white/10 rounded-lg p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                  Constructed in {currentCityName}
                </h3>
                <button
                  onClick={() => setTab('build')}
                  className="text-xs font-medium text-[#E2B155] hover:underline cursor-pointer"
                >
                  + Build Airport, KFC, Mall or Landmark
                </button>
              </div>
              {cityBuildings.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No landmarks constructed in {currentCityName} yet. Switch to Build &amp; Landmarks to add an Airport, KFC, McDonald&apos;s, Mall, or Stadium!
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {cityBuildings.map((b) => {
                    const def = BUILDING_MAP[b.key];
                    return (
                      <div
                        key={b.id}
                        className="bg-[#0E1722] border border-white/10 rounded-md p-3"
                      >
                        <div className="text-xs font-semibold text-[#F1F5F9]">
                          {b.customLabel || def?.label || b.key}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">
                          Built by {b.builtBy}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUILD AIRPORTS, KFC, MCDONALD'S, MALLS, FAMOUS LANDMARKS & STADIUMS */}
      {tab === 'build' && (
        <div className="space-y-5">
          <div className="relative h-44 rounded-lg overflow-hidden border border-white/10">
            <img
              src="/src/assets/images/landmark_airport_mall_1798136504446.jpg"
              alt="International airport and shopping mall plaza"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0E1722]/90 via-[#0E1722]/55 to-transparent" />
            <div className="absolute inset-0 p-6 flex flex-col justify-center max-w-xl">
              <div className="text-xs font-medium text-[#E2B155] mb-1">
                Target City: {currentCityName}, {country.name}
              </div>
              <h2 className="font-display text-3xl font-bold text-[#F1F5F9]">
                Construct Infrastructure &amp; Brands
              </h2>
              <p className="text-xs text-[#CBD5E1] mt-1">
                {canBuildHere
                  ? `Prime Minister authority active: build airports, KFC, McDonald's, malls, landmarks, stadiums & defense in ${country.name}.`
                  : `Only Prime Minister ${country.primeMinister?.name || '(first villa owner)'} can construct buildings here. Post a demand in Country Chat!`}
              </p>
              {!canBuildHere && (
                <button
                  onClick={onOpenCountryChat}
                  className="mt-3 w-fit px-3.5 py-1.5 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Demand in {country.name} Chat
                </button>
              )}
            </div>
          </div>

          {/* Pending Requests in this Country */}
          {nationRequests.length > 0 && (
            <div className="bg-[#14202E] border border-[#E2B155]/40 rounded-lg p-4">
              <div className="text-xs font-semibold text-[#E2B155] mb-2.5">
                Open Player Build Requests in {country.name}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {nationRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-[#0E1722] border border-white/10 rounded-md p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F1F5F9] truncate">
                        {BUILDING_MAP[req.buildingKey]?.label} in {country.cities[req.cityIndex]}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] truncate">
                        Requested by {req.requesterName} · {req.upvotes.length} upvotes
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onConstructBuilding(req.countryCode, req.cityIndex, req.buildingKey, undefined, req.id)
                      }
                      className="px-3 py-1.5 bg-[#2EA075] hover:bg-[#36B586] text-[#0E1722] text-xs font-semibold rounded whitespace-nowrap cursor-pointer"
                    >
                      Fulfill
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter & City Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-[#14202E] p-1 rounded-md overflow-x-auto">
              {BUILD_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setBuildCat(c.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    buildCat === c.id
                      ? 'bg-[#E2B155] text-[#0E1722]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={cityIndex}
                onChange={(e) => setCityIndex(Number(e.target.value))}
                className="bg-[#14202E] border border-white/12 rounded-md px-3 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#E2B155]"
              >
                {country.cities.map((c, idx) => (
                  <option key={idx} value={idx}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customBuildName}
                onChange={(e) => setCustomBuildName(e.target.value)}
                placeholder="Custom landmark name (optional)"
                maxLength={50}
                className="bg-[#14202E] border border-white/12 rounded-md px-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155] w-52"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBuildings.map((b) => (
              <div
                key={b.key}
                className="bg-[#14202E] border border-white/10 rounded-lg p-4 flex flex-col gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F1F5F9]">{b.label}</h3>
                    <span className="font-mono text-xs text-[#E2B155] tabular-nums">${b.costM}M</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{b.description}</p>
                </div>

                <div className="text-[11px] font-mono text-[#CBD5E1] space-y-1 border-t border-white/8 pt-2.5">
                  <div>
                    +${b.gdpBonusB}B GDP · +{b.happinessBonus} Happy · +{b.tourismBonus} Tourism
                    {b.defenseBonus > 0 ? ` · +${b.defenseBonus} Def` : ''}
                  </div>
                  <div className="text-[#94A3B8]">
                    Needs:{' '}
                    {Object.entries(b.resources)
                      .map(([k, q]) => `${q} ${RESOURCE_MAP[k as ResourceKey].label}`)
                      .join(', ')}
                  </div>
                </div>

                <button
                  onClick={() => {
                    onConstructBuilding(country.code, cityIndex, b.key, customBuildName || undefined);
                    setCustomBuildName('');
                  }}
                  className="mt-auto w-full py-2 bg-[#1D3044] hover:bg-[#E2B155] hover:text-[#0E1722] text-[#F1F5F9] text-xs font-semibold rounded-md border border-white/10 transition-colors cursor-pointer"
                >
                  Build in {currentCityName}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2B: PM CITIZEN SUGGESTION POLLS */}
      {tab === 'polls' && (
        <div className="space-y-5">
          <div className="bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#E2B155]">
                Citizen Feedback · {country.name}
              </div>
              <h2 className="font-display text-3xl font-bold text-[#F1F5F9]">
                Prime Minister Polls &amp; Suggestions
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#E2B155] shrink-0" />
                <span>
                  PM: <span className="text-[#F1F5F9] font-medium">{country.primeMinister?.name ?? 'Vacant'}</span> · {pmStatusLabel}
                </span>
              </p>
            </div>
            <button
              onClick={() => onCheckPmInactivity(country.code)}
              className="px-3.5 py-2 bg-[#0E1722] hover:bg-[#1D3044] border border-white/12 text-[#CBD5E1] hover:text-[#F1F5F9] text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Check PM Activity
            </button>
          </div>

          {canBuildHere ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmedQ = pollQuestion.trim();
                const validOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
                if (trimmedQ.length < 3 || validOpts.length < 2) return;
                onCreatePoll(country.code, trimmedQ, validOpts);
                setPollQuestion('');
                setPollOptions(['', '']);
              }}
              className="bg-[#14202E] border border-[#E2B155]/35 rounded-lg p-5 space-y-4"
            >
              <div>
                <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                  Create a Suggestion Poll
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Ask citizens what to build next, which stadium to upgrade, or how to set borders.
                </p>
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Poll Question</label>
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  maxLength={180}
                  placeholder="e.g. Which city should get the next International Airport?"
                  className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#94A3B8]">Options (2–4)</span>
                  {pollOptions.length < 4 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => [...prev, ''])}
                      className="text-xs font-medium text-[#E2B155] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Option
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setPollOptions((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        maxLength={80}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 bg-[#0E1722] border border-white/12 rounded-md px-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-[#64748B] hover:text-[#C94C4C] cursor-pointer"
                          aria-label="Remove option"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={
                  pollQuestion.trim().length < 3 ||
                  pollOptions.filter((o) => o.trim().length > 0).length < 2
                }
                className="px-5 py-2 bg-[#E2B155] hover:bg-[#EBC06F] disabled:bg-white/10 disabled:text-[#64748B] text-[#0E1722] text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Publish Poll to Citizens
              </button>
            </form>
          ) : (
            <div className="bg-[#14202E] border border-white/10 rounded-lg px-4 py-3 text-xs text-[#94A3B8] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#E2B155] shrink-0" />
              <span>
                Only Prime Minister {country.primeMinister?.name || '(first villa owner)'} can publish polls in {country.name}. Citizens can vote once per poll below.
              </span>
            </div>
          )}

          {nationPolls.length === 0 ? (
            <div className="bg-[#14202E] border border-white/10 rounded-lg p-8 text-center text-sm text-[#94A3B8]">
              No citizen polls posted in {country.name} yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {nationPolls.map((poll) => {
                const totalVotes = poll.options.reduce(
                  (sum, _, i) => sum + (poll.voteCounts[String(i)] ?? 0),
                  0
                );
                const hasVoted = poll.voterIds.includes(player.id);
                const canClose =
                  poll.status === 'open' && (poll.createdBy === player.id || isAdmin);
                return (
                  <div
                    key={poll.id}
                    className="bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-col gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-[#94A3B8]">
                          By PM {poll.createdByName} · {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                        </div>
                        <h3 className="text-base font-semibold text-[#F1F5F9] mt-0.5 leading-snug">
                          {poll.question}
                        </h3>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          poll.status === 'open'
                            ? 'bg-[#17362D] text-[#2EA075]'
                            : 'bg-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {poll.status === 'open' ? 'Open' : 'Closed'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {poll.options.map((opt, idx) => {
                        const count = poll.voteCounts[String(idx)] ?? 0;
                        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                        const disabled = poll.status !== 'open' || hasVoted;
                        return (
                          <button
                            key={idx}
                            disabled={disabled}
                            onClick={() => onVotePoll(poll, idx)}
                            className={`relative w-full text-left rounded-md border overflow-hidden px-3.5 py-2.5 transition-colors ${
                              disabled
                                ? 'bg-[#0E1722] border-white/10 cursor-default'
                                : 'bg-[#0E1722] border-white/12 hover:border-[#E2B155] cursor-pointer'
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-[#E2B155]/18 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex items-center justify-between gap-2 text-xs">
                              <span className="text-[#F1F5F9] font-medium">{opt}</span>
                              <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
                                {count} ({pct}%)
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8] pt-1 border-t border-white/8">
                      <span>
                        {poll.status === 'closed'
                          ? 'Final results locked'
                          : hasVoted
                          ? 'You voted in this poll'
                          : 'Click an option to cast your vote'}
                      </span>
                      {canClose && (
                        <button
                          onClick={() => onClosePoll(poll)}
                          className="text-[#E2B155] hover:underline font-medium cursor-pointer"
                        >
                          Close Poll
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE ELECTIONS (PRIME MINISTER & PRESIDENT) */}
      {tab === 'elections' && (
        <div className="space-y-5">
          <div className="bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#E2B155]">
                Election Cycle #{country.election.cycle} · {country.name}
              </div>
              <h2 className="font-display text-3xl font-bold text-[#F1F5F9]">
                Presidential &amp; Prime Minister Races
              </h2>
            </div>
            <button
              onClick={() => onCloseElection(country.code)}
              className="px-4 py-2 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Certify &amp; Tally Election
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {(['president', 'prime_minister'] as ElectionOffice[]).map((office) => {
              const title = office === 'president' ? 'President (Head of State)' : 'Prime Minister (Head of Gov)';
              const incumbent = office === 'president' ? country.president : country.primeMinister;
              const candidates = country.election.candidates[office];
              const voted = country.election.voters[office].includes(player.id);
              return (
                <div key={office} className="bg-[#14202E] border border-white/10 rounded-lg p-5 space-y-4">
                  <div className="border-b border-white/10 pb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#F1F5F9]">{title}</div>
                      <div className="text-xs text-[#94A3B8] mt-0.5">
                        Incumbent: <span className="text-[#E2B155]">{incumbent?.name ?? 'Vacant — Open Race'}</span>
                      </div>
                      {office === 'prime_minister' && (
                        <div className="text-[11px] text-[#94A3B8] mt-1 font-mono">
                          {pmStatusLabel}
                        </div>
                      )}
                    </div>
                    {office === 'prime_minister' && (
                      <button
                        onClick={() => onCheckPmInactivity(country.code)}
                        className="px-2.5 py-1 bg-[#0E1722] hover:bg-[#1D3044] border border-white/12 text-[#CBD5E1] text-[11px] font-medium rounded whitespace-nowrap cursor-pointer"
                      >
                        Check 20d Rule
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {candidates.length === 0 ? (
                      <p className="text-xs text-[#64748B] py-4">
                        No candidates yet. Declare your candidacy below!
                      </p>
                    ) : (
                      candidates.map((cand) => (
                        <div
                          key={cand.playerId}
                          className="bg-[#0E1722] border border-white/10 rounded-md p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#F1F5F9] truncate">
                              {cand.playerName}
                            </div>
                            <div className="text-xs text-[#94A3B8] truncate">{cand.platform}</div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-sm font-semibold text-[#E2B155] tabular-nums">
                              {cand.votes} votes
                            </span>
                            <button
                              disabled={voted}
                              onClick={() => onVote(country.code, office, cand.playerId)}
                              className="px-3 py-1.5 bg-[#2EA075] hover:bg-[#36B586] disabled:bg-white/10 disabled:text-[#64748B] text-[#0E1722] text-xs font-semibold rounded transition-colors cursor-pointer"
                            >
                              {voted ? 'Voted' : 'Vote'}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Declare Candidacy Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onNominate(country.code, nomOffice, platform);
              setPlatform('');
            }}
            className="bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Office</label>
              <select
                value={nomOffice}
                onChange={(e) => setNomOffice(e.target.value as ElectionOffice)}
                className="bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9]"
              >
                <option value="president">President</option>
                <option value="prime_minister">Prime Minister</option>
              </select>
            </div>
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs text-[#94A3B8] mb-1">Campaign Platform</label>
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="e.g. Build airports, open KFC & strengthen air force!"
                maxLength={120}
                className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
            >
              Run for Office
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: BORDER CONTROL, SUPPLY CHAINS & ARMS MANUFACTURING */}
      {tab === 'economy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Border Control & Resources */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#14202E] border border-white/10 rounded-lg p-5 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
                Border Control &amp; Taxes
              </h2>
              <div className="grid grid-cols-3 gap-1.5 bg-[#0E1722] p-1 rounded-md">
                {(['open', 'selective', 'closed'] as BorderMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setBorderMode(m)}
                    className={`py-1.5 text-xs font-semibold capitalize rounded transition-colors cursor-pointer ${
                      borderMode === m
                        ? m === 'closed'
                          ? 'bg-[#C94C4C] text-[#F1F5F9]'
                          : m === 'selective'
                          ? 'bg-[#E2B155] text-[#0E1722]'
                          : 'bg-[#2EA075] text-[#0E1722]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <label className="block">
                  <span className="text-[#94A3B8] block mb-1">Visa Fee ($K)</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={visaFee}
                    onChange={(e) => setVisaFee(Number(e.target.value))}
                    className="w-full bg-[#0E1722] border border-white/12 rounded px-2 py-1.5 font-mono text-[#F1F5F9]"
                  />
                </label>
                <label className="block">
                  <span className="text-[#94A3B8] block mb-1">Tariff (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={tariff}
                    onChange={(e) => setTariff(Number(e.target.value))}
                    className="w-full bg-[#0E1722] border border-white/12 rounded px-2 py-1.5 font-mono text-[#F1F5F9]"
                  />
                </label>
                <label className="block">
                  <span className="text-[#94A3B8] block mb-1">Tax Rate (%)</span>
                  <input
                    type="number"
                    min={5}
                    max={45}
                    value={taxPct}
                    onChange={(e) => setTaxPct(Number(e.target.value))}
                    className="w-full bg-[#0E1722] border border-white/12 rounded px-2 py-1.5 font-mono text-[#F1F5F9]"
                  />
                </label>
              </div>
              <button
                onClick={() =>
                  onUpdateBorder(
                    country.code,
                    { mode: borderMode, visaFeeK: visaFee, importTariffPct: tariff, requirePermit: borderMode === 'selective' },
                    taxPct
                  )
                }
                className="w-full py-2 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                Enforce Border &amp; Tax Policy
              </button>
            </div>

            {/* Supply Chain Stockpiles */}
            <div className="bg-[#14202E] border border-white/10 rounded-lg p-5">
              <h3 className="font-display text-xl font-bold text-[#F1F5F9] mb-3">
                Supply Chain Stockpiles
              </h3>
              <div className="space-y-2.5">
                {RESOURCES.map((r) => (
                  <div key={r.key} className="flex items-center justify-between text-xs border-b border-white/5 pb-2">
                    <span className="text-[#CBD5E1]">{r.label}</span>
                    <span className="font-mono tabular-nums text-[#F1F5F9]">
                      {country.resources[r.key] ?? 0}{' '}
                      <span className="text-[#2EA075]">(+{country.production[r.key] ?? 0}/yield)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Manufacture Jets & Military Hardware */}
          <div className="lg:col-span-7 bg-[#14202E] border border-white/10 rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
                  Domestic Arms &amp; Jet Production
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Uses real supply-chain stockpiles (Steel, Semiconductors, Rare Earths, Oil).
                </p>
              </div>
              <Plane className="w-5 h-5 text-[#E2B155]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MILITARY_UNITS.map((u) => {
                const owned = country.military[u.key] ?? 0;
                const domCost = Math.round(u.basePriceM * 0.7);
                return (
                  <div key={u.key} className="bg-[#0E1722] border border-white/10 rounded-md p-3.5 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#F1F5F9]">{u.label}</div>
                        <div className="text-[11px] text-[#94A3B8]">
                          Power {u.power} · Fleet: <span className="font-mono text-[#E2B155]">{owned}</span>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#CBD5E1]">${domCost}M</span>
                    </div>
                    <div className="text-[11px] text-[#64748B] font-mono">
                      {Object.entries(u.recipe)
                        .map(([k, q]) => `${q} ${RESOURCE_MAP[k as ResourceKey].label.split(' ')[0]}`)
                        .join(' · ')}
                    </div>
                    <button
                      onClick={() => onProduceMilitary(country.code, u.key, 1)}
                      className="mt-1 w-full py-1.5 bg-[#1D3044] hover:bg-[#E2B155] hover:text-[#0E1722] text-[#F1F5F9] text-xs font-semibold rounded transition-colors cursor-pointer"
                    >
                      Produce 1 Unit
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CAREERS & MILITARY RANKS */}
      {tab === 'careers' && (
        <div className="space-y-5">
          <div className="bg-[#14202E] border border-white/10 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#E2B155]">
                Active Track: {CAREER_TRACKS[player.careerTrack].label}
              </div>
              <h2 className="font-display text-3xl font-bold text-[#F1F5F9]">
                {activeRank.title} (Rank {activeRank.rank})
              </h2>
              <div className="text-xs text-[#94A3B8] font-mono tabular-nums mt-1">
                {player.careerXp} XP · Salary ${activeRank.salaryK}K/shift + Villa Passive Income
              </div>
            </div>
            <button
              onClick={onWorkShift}
              className="px-5 py-2.5 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Complete Shift (+${activeRank.salaryK}K &amp; +65 XP)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {(Object.keys(CAREER_TRACKS) as CareerTrackId[]).map((trackId) => {
              const t = CAREER_TRACKS[trackId];
              const isSelected = player.careerTrack === trackId;
              return (
                <div
                  key={trackId}
                  className={`bg-[#14202E] border rounded-lg p-4 flex flex-col gap-3 ${
                    isSelected ? 'border-[#E2B155]' : 'border-white/10'
                  }`}
                >
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#F1F5F9]">{t.label}</h3>
                    <p className="text-xs text-[#94A3B8] mt-1">{t.summary}</p>
                  </div>
                  <div className="space-y-1.5 text-[11px] font-mono flex-1 border-t border-white/8 pt-2.5">
                    {t.ranks.map((r) => {
                      const reached = isSelected && player.careerXp >= r.xpRequired;
                      return (
                        <div
                          key={r.rank}
                          className={`flex items-center justify-between ${
                            reached ? 'text-[#2EA075]' : 'text-[#94A3B8]'
                          }`}
                        >
                          <span className="flex items-center gap-1 truncate">
                            {reached && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                            {r.rank}. {r.title}
                          </span>
                          <span>${r.salaryK}K</span>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => onSelectCareer(trackId)}
                    className={`w-full py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E2B155]/20 text-[#E2B155] border border-[#E2B155]/40'
                        : 'bg-[#1D3044] text-[#F1F5F9] hover:bg-[#E2B155] hover:text-[#0E1722]'
                    }`}
                  >
                    {isSelected ? 'Active Career' : `Switch to ${t.label}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
