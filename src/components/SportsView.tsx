import { useEffect, useMemo, useState } from 'react';
import { Trophy, Play, Clock, ShieldCheck } from 'lucide-react';
import type { CountryState, MatchResult } from '../../shared/types.ts';

const MATCH_COOLDOWN_MS = 24 * 60 * 60 * 1000;

interface SportsViewProps {
  countries: CountryState[];
  countryMap: Record<string, CountryState>;
  homeCountry: string;
  currentUserId: string;
  isPakPM: boolean;
  pmLastMatchAt: number;
  matches: MatchResult[];
  onPlayMatch: (sport: 'football' | 'cricket', homeCode: string, awayCode: string) => Promise<MatchResult | null>;
}

function formatRemaining(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / 60000));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export function SportsView({
  countries,
  countryMap,
  homeCountry,
  currentUserId,
  isPakPM,
  pmLastMatchAt,
  matches,
  onPlayMatch,
}: SportsViewProps) {
  const pmCountry = useMemo(() => {
    return (
      countries.find((c) => c.primeMinister?.playerId === currentUserId) ||
      (isPakPM ? countryMap['PAK'] : undefined)
    );
  }, [countries, countryMap, currentUserId, isPakPM]);
  const defaultHome = pmCountry?.code || homeCountry;

  const [sport, setSport] = useState<'football' | 'cricket'>('football');
  const [homeCode, setHomeCode] = useState(defaultHome);
  const [awayCode, setAwayCode] = useState(defaultHome === 'BRA' ? 'ARG' : defaultHome === 'PAK' ? 'IND' : 'AUS');
  const [playing, setPlaying] = useState(false);
  const [latestResult, setLatestResult] = useState<MatchResult | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Sync homeCode once when the user's PM country loads (handles PAK PM seat)
  useEffect(() => {
    if (!pmCountry) return;
    setHomeCode((prev) => {
      const cur = countryMap[prev];
      const isCurPM = cur && (cur.primeMinister?.playerId === currentUserId || (cur.code === 'PAK' && isPakPM));
      return isCurPM ? prev : pmCountry.code;
    });
    setAwayCode((prev) => (prev === pmCountry.code ? (pmCountry.code === 'PAK' ? 'IND' : 'AUS') : prev));
  }, [pmCountry?.code]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const standings = useMemo(() => {
    return [...countries].sort((a, b) => {
      const ta = a[sport];
      const tb = b[sport];
      if (tb.points !== ta.points) return tb.points - ta.points;
      if (tb.rating !== ta.rating) return tb.rating - ta.rating;
      return a.name.localeCompare(b.name);
    });
  }, [countries, sport]);

  const home = countryMap[homeCode] ?? countries[0];
  const away = countryMap[awayCode] ?? countries[1];

  const isHomePM = home.primeMinister?.playerId === currentUserId || (home.code === 'PAK' && isPakPM);
  const recentByUserMs = matches.reduce(
    (max, m) => (m.playedBy === currentUserId ? Math.max(max, m.playedAt) : max),
    0
  );
  const recentByHomeMs = matches.reduce(
    (max, m) => (m.homeCode === homeCode ? Math.max(max, m.playedAt) : max),
    0
  );
  const lastPmMs = Math.max(pmLastMatchAt, recentByUserMs);
  const lastCountryMs = Math.max(home.lastMatchHostedAt ?? 0, recentByHomeMs);
  const lastHosted = Math.max(lastPmMs, lastCountryMs);
  const remainingMs = Math.max(0, lastHosted + MATCH_COOLDOWN_MS - nowMs);
  const onCooldown = remainingMs > 0;
  const cooldownLabel =
    lastPmMs >= lastCountryMs
      ? `You already hosted a match today — next match in ${formatRemaining(remainingMs)}`
      : `${home.name} already hosted a match today — next match in ${formatRemaining(remainingMs)}`;
  const canHost = isHomePM && !onCooldown && homeCode !== awayCode;

  const handleKickoff = async () => {
    if (!canHost) return;
    setPlaying(true);
    try {
      const res = await onPlayMatch(sport, homeCode, awayCode);
      setNowMs(Date.now());
      if (res) setLatestResult(res);
    } finally {
      setPlaying(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Stadium Banner */}
      <div className="relative h-48 rounded-lg overflow-hidden border border-white/10">
        <img
          src="/src/assets/images/stadium_sports_arena_1798136503499.jpg"
          alt="Floodlit national football and cricket stadium complex"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1722]/92 via-[#0E1722]/60 to-transparent" />
        <div className="absolute inset-0 p-6 flex flex-col justify-center">
          <div className="text-xs font-medium text-[#E2B155] mb-1">
            50 National Football Teams · 50 National Cricket Teams · PM Hosts 1 Match / 24h
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F9] leading-none">
            World Sports Arena
          </h1>
          <div className="mt-4 inline-flex items-center gap-1 bg-[#0E1722]/85 p-1 rounded-md w-fit border border-white/10">
            <button
              onClick={() => setSport('football')}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                sport === 'football' ? 'bg-[#E2B155] text-[#0E1722]' : 'text-[#CBD5E1]'
              }`}
            >
              Football ⚽
            </button>
            <button
              onClick={() => setSport('cricket')}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                sport === 'cricket' ? 'bg-[#E2B155] text-[#0E1722]' : 'text-[#CBD5E1]'
              }`}
            >
              Cricket T20 🏏
            </button>
          </div>
        </div>
      </div>

      {/* Match Simulator + Latest Scoreboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-[#14202E] border border-white/10 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
            Host International {sport === 'football' ? 'Fixture' : 'T20 Match'}
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Home Team (PM Host Required)</label>
              <select
                value={homeCode}
                onChange={(e) => setHomeCode(e.target.value)}
                className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9]"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c[sport].name} ({c[sport].rating} OVR)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Away Team</label>
              <select
                value={awayCode}
                onChange={(e) => setAwayCode(e.target.value)}
                className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9]"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c[sport].name} ({c[sport].rating} OVR)
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs border-t border-white/10 pt-3 space-y-1.5">
              <div className="text-[#94A3B8]">
                Venue: <span className="text-[#F1F5F9]">{home[sport].stadium}</span> · {home.name}
              </div>
              {isHomePM ? (
                onCooldown ? (
                  <div className="text-[#E2B155] flex items-center gap-1.5 font-mono text-[11px]">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    {cooldownLabel}
                  </div>
                ) : (
                  <div className="text-[#2EA075] flex items-center gap-1.5 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    PM verified · 1 match available today
                  </div>
                )
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[#E07070] text-[11px]">
                    Only Prime Minister {home.primeMinister?.name || '(first villa owner)'} can host matches for {home.name}.
                  </div>
                  {pmCountry && pmCountry.code !== home.code && (
                    <button
                      type="button"
                      onClick={() => {
                        setHomeCode(pmCountry.code);
                        if (awayCode === pmCountry.code) {
                          setAwayCode(pmCountry.code === 'PAK' ? 'IND' : 'AUS');
                        }
                      }}
                      className="text-[11px] font-semibold text-[#E2B155] hover:underline cursor-pointer"
                    >
                      Switch Home to {pmCountry.flag} {pmCountry.name} (Your PM Seat)
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={handleKickoff}
              disabled={playing || !canHost}
              className="w-full py-2.5 bg-[#E2B155] hover:bg-[#EBC06F] disabled:opacity-45 disabled:cursor-not-allowed text-[#0E1722] text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {playing
                ? 'Simulating Match...'
                : onCooldown && isHomePM
                ? `Cooldown (${formatRemaining(remainingMs)})`
                : !isHomePM
                ? `PM of ${home.code} Only`
                : `Host ${home.code} vs ${away.code}`}
            </button>
          </div>

          {latestResult && (
            <div className="bg-[#0E1722] border border-[#E2B155]/40 rounded-md p-4 space-y-2.5 animate-fade-in">
              <div className="text-[11px] font-mono text-[#E2B155] uppercase">
                Final · {latestResult.stadium} · Gate +${latestResult.revenueM}M
              </div>
              <div className="flex items-center justify-between text-lg font-display font-bold text-[#F1F5F9]">
                <span>{countryMap[latestResult.homeCode]?.flag} {latestResult.homeCode}</span>
                <span className="font-mono text-[#E2B155] tabular-nums">
                  {latestResult.homeScore} — {latestResult.awayScore}
                </span>
                <span>{latestResult.awayCode} {countryMap[latestResult.awayCode]?.flag}</span>
              </div>
              <div className="space-y-1 border-t border-white/10 pt-2">
                {latestResult.events.map((ev, i) => (
                  <div key={i} className="text-xs text-[#CBD5E1] flex gap-2">
                    <span className="font-mono text-[#E2B155] w-12 shrink-0">{ev.minuteOrOver}</span>
                    <span>{ev.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Global Matches */}
          <div className="pt-2">
            <div className="text-xs font-semibold text-[#94A3B8] mb-2">Recent Results</div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {matches.length === 0 ? (
                <div className="text-xs text-[#64748B]">No matches played yet. Start the first fixture!</div>
              ) : (
                matches.slice(0, 10).map((m) => (
                  <div
                    key={m.id}
                    className="bg-[#0E1722] border border-white/8 rounded px-3 py-2 text-xs flex items-center justify-between"
                  >
                    <span className="text-[#CBD5E1] truncate">
                      {m.sport === 'football' ? '⚽' : '🏏'} {countryMap[m.homeCode]?.flag} {m.homeCode} vs {m.awayCode} {countryMap[m.awayCode]?.flag}
                    </span>
                    <span className="font-mono text-[#E2B155] tabular-nums shrink-0 ml-2">
                      {m.homeScore} – {m.awayScore}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: All 50 Teams Standings Table */}
        <div className="lg:col-span-7 bg-[#14202E] border border-white/10 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F9] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#E2B155]" />
              Global {sport === 'football' ? 'Football' : 'Cricket'} Rankings (50 Nations)
            </h2>
          </div>
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0E1722] text-[#94A3B8] sticky top-0">
                <tr>
                  <th className="py-2.5 px-4 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">Team &amp; Stadium</th>
                  <th className="py-2.5 px-2 font-medium text-right">OVR</th>
                  <th className="py-2.5 px-2 font-medium text-right">W</th>
                  <th className="py-2.5 px-2 font-medium text-right">D</th>
                  <th className="py-2.5 px-2 font-medium text-right">L</th>
                  <th className="py-2.5 px-4 font-medium text-right">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {standings.map((c, idx) => {
                  const t = c[sport];
                  return (
                    <tr key={c.code} className="hover:bg-white/5 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[#94A3B8] tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#F1F5F9]">
                          {c.flag} {t.name}
                        </div>
                        <div className="text-[11px] text-[#64748B]">{t.stadium}</div>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-right text-[#CBD5E1] tabular-nums">{t.rating}</td>
                      <td className="py-2.5 px-2 font-mono text-right text-[#2EA075] tabular-nums">{t.wins}</td>
                      <td className="py-2.5 px-2 font-mono text-right text-[#94A3B8] tabular-nums">{t.draws}</td>
                      <td className="py-2.5 px-2 font-mono text-right text-[#C94C4C] tabular-nums">{t.losses}</td>
                      <td className="py-2.5 px-4 font-mono text-right font-semibold text-[#E2B155] tabular-nums">{t.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
