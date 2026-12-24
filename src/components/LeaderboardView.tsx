import { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { CAREER_TRACKS, computeCountryPower, getMilitaryPower, getRankForXp } from '../../shared/catalog.ts';
import type { CountryState, PlayerProfile } from '../../shared/types.ts';

interface LeaderboardViewProps {
  countries: CountryState[];
  countryMap: Record<string, CountryState>;
  players: PlayerProfile[];
  onOpenNation: (code: string) => void;
}

type SortKey = 'power' | 'gdp' | 'military' | 'villas' | 'sports';

export function LeaderboardView({
  countries,
  countryMap,
  players,
  onOpenNation,
}: LeaderboardViewProps) {
  const [sortBy, setSortBy] = useState<SortKey>('power');

  const rankedCountries = useMemo(() => {
    const rows = countries.map((c) => {
      const buildingCount = Object.values(c.cityBuildings).reduce((s, l) => s + l.length, 0);
      return {
        c,
        power: computeCountryPower(c),
        mil: getMilitaryPower(c.military),
        sports: c.football.rating + c.cricket.rating + (c.football.points + c.cricket.points) * 2,
        buildingCount,
      };
    });
    rows.sort((a, b) => {
      if (sortBy === 'gdp') return b.c.gdpB - a.c.gdpB;
      if (sortBy === 'military') return b.mil - a.mil;
      if (sortBy === 'villas') return b.c.claimedVillaCount - a.c.claimedVillaCount;
      if (sortBy === 'sports') return b.sports - a.sports;
      return b.power - a.power;
    });
    return rows;
  }, [countries, sortBy]);

  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => b.prestige - a.prestige || b.cashK - a.cashK);
  }, [players]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="text-xs font-medium text-[#E2B155] mb-1">
            Global Power Index · Real-Time Standings
          </div>
          <h1 className="font-display text-4xl font-bold text-[#F1F5F9] leading-none flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-[#E2B155]" />
            World Leaderboard
          </h1>
        </div>
        <div className="flex items-center gap-1 bg-[#14202E] p-1 rounded-md overflow-x-auto">
          {(
            [
              { id: 'power', label: 'Total Power' },
              { id: 'gdp', label: 'Economy GDP' },
              { id: 'military', label: 'Military' },
              { id: 'villas', label: 'Villas' },
              { id: 'sports', label: 'Sports' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              onClick={() => setSortBy(s.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortBy === s.id ? 'bg-[#E2B155] text-[#0E1722]' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Nations Leaderboard */}
        <div className="xl:col-span-8 bg-[#14202E] border border-white/10 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0E1722] text-[#94A3B8]">
                <tr>
                  <th className="py-3 px-4 font-medium">Rank</th>
                  <th className="py-3 px-3 font-medium">Nation</th>
                  <th className="py-3 px-2 font-medium text-right">Power</th>
                  <th className="py-3 px-2 font-medium text-right">GDP</th>
                  <th className="py-3 px-2 font-medium text-right">Military</th>
                  <th className="py-3 px-2 font-medium text-right">Buildings</th>
                  <th className="py-3 px-2 font-medium text-right">Villas</th>
                  <th className="py-3 px-4 font-medium">Leaders</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rankedCountries.map((row, idx) => (
                  <tr
                    key={row.c.code}
                    onClick={() => onOpenNation(row.c.code)}
                    className="hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#E2B155] font-semibold">
                      #{idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#F1F5F9] whitespace-nowrap">
                      {row.c.flag} {row.c.name}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right tabular-nums text-[#F1F5F9]">
                      {row.power.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right tabular-nums text-[#CBD5E1]">
                      ${row.c.gdpB.toLocaleString()}B
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right tabular-nums text-[#CBD5E1]">
                      {row.mil.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right tabular-nums text-[#94A3B8]">
                      {row.buildingCount}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right tabular-nums text-[#2EA075]">
                      {row.c.claimedVillaCount}
                    </td>
                    <td className="py-2.5 px-4 text-[#94A3B8] truncate max-w-[160px]">
                      {row.c.president?.name || row.c.primeMinister?.name || 'Open Election'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Citizens Leaderboard */}
        <div className="xl:col-span-4 bg-[#14202E] border border-white/10 rounded-lg p-5">
          <h2 className="font-display text-2xl font-bold text-[#F1F5F9] mb-4">
            Top Citizens &amp; Leaders
          </h2>
          {rankedPlayers.length === 0 ? (
            <div className="text-xs text-[#64748B] py-6">
              No registered citizens yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {rankedPlayers.slice(0, 20).map((p, idx) => {
                const c = countryMap[p.homeCountry];
                const r = getRankForXp(p.careerTrack, p.careerXp);
                return (
                  <div
                    key={p.id}
                    className="bg-[#0E1722] border border-white/8 rounded-md p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F1F5F9] truncate">
                        #{idx + 1} · {c?.flag} {p.name}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] truncate">
                        {r.title} · {CAREER_TRACKS[p.careerTrack].label}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-semibold text-[#E2B155] tabular-nums">
                        {p.prestige} pts
                      </div>
                      <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
                        ${p.cashK.toLocaleString()}K
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
