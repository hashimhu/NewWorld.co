import { useState } from 'react';
import { Globe2, Shield, Trophy, Building2, ArrowRight } from 'lucide-react';
import { COUNTRY_SEEDS } from '../../shared/countries.ts';

interface TitleScreenProps {
  mode: 'signin' | 'onboarding';
  signingIn: boolean;
  authError: string | null;
  defaultName?: string;
  onSignIn: () => void;
  onCreateProfile: (name: string, homeCountry: string) => void;
}

export function TitleScreen({
  mode,
  signingIn,
  authError,
  defaultName = '',
  onSignIn,
  onCreateProfile,
}: TitleScreenProps) {
  const [callsign, setCallsign] = useState(defaultName.slice(0, 24));
  const [countryCode, setCountryCode] = useState('PAK');
  const [search, setSearch] = useState('');

  const filteredCountries = COUNTRY_SEEDS.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0E1722] flex items-center justify-center p-6">
      {/* Generated Cartographic World Artwork Backdrop */}
      <img
        src="/src/assets/images/hero_atlas_world_1798136503424.jpg"
        alt="Stylized global atlas showing gold maritime trade routes"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0E1722] via-[#0E1722]/70 to-[#0E1722]/60" />

      <div className="relative z-10 max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="text-xs font-medium tracking-wider text-[#E2B155] mb-3">
            50 Nations · 2,500 Real Cities · 50,000 Villa Plots
          </div>
          <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#F1F5F9] leading-[1.02] mb-5">
            NewWorld.co
          </h1>
          <p className="text-base text-[#CBD5E1] max-w-lg leading-relaxed mb-8">
            Claim your villa estate across 50 real countries, request airports, KFC, McDonald&apos;s,
            malls and world landmarks, run for Prime Minister or President, trade fighter jets and
            missiles across guarded borders, and lead national football and cricket teams.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/15 pt-6">
            <div>
              <Globe2 className="w-4 h-4 text-[#E2B155] mb-1.5" />
              <div className="font-mono text-lg font-semibold text-[#F1F5F9] tabular-nums">50,000</div>
              <div className="text-xs text-[#94A3B8]">Villa Plots</div>
            </div>
            <div>
              <Building2 className="w-4 h-4 text-[#E2B155] mb-1.5" />
              <div className="font-mono text-lg font-semibold text-[#F1F5F9] tabular-nums">2,500</div>
              <div className="text-xs text-[#94A3B8]">Major Cities</div>
            </div>
            <div>
              <Shield className="w-4 h-4 text-[#E2B155] mb-1.5" />
              <div className="font-mono text-lg font-semibold text-[#F1F5F9] tabular-nums">13</div>
              <div className="text-xs text-[#94A3B8]">Arms & Jets</div>
            </div>
            <div>
              <Trophy className="w-4 h-4 text-[#E2B155] mb-1.5" />
              <div className="font-mono text-lg font-semibold text-[#F1F5F9] tabular-nums">100</div>
              <div className="text-xs text-[#94A3B8]">Sports Teams</div>
            </div>
          </div>
        </div>

        {/* Right Sign-In / Citizen Registration Panel */}
        <div className="lg:col-span-5 bg-[#14202E]/95 border border-white/12 rounded-lg p-6 flex flex-col justify-center">
          {mode === 'signin' ? (
            <>
              <h2 className="font-display text-2xl font-bold text-[#F1F5F9] mb-2">
                Enter the Live World
              </h2>
              <p className="text-sm text-[#94A3B8] mb-6 leading-relaxed">
                Sign in with Google to sync your villa ownership, election votes, military rank,
                arms trades, and global chat requests in real time.
              </p>

              {authError && (
                <div className="mb-4 text-xs text-red-300 bg-red-950/50 border border-red-500/30 rounded-md px-3 py-2">
                  {authError}
                </div>
              )}

              <button
                onClick={onSignIn}
                disabled={signingIn}
                className="w-full py-3 px-5 bg-[#E2B155] hover:bg-[#EBC06F] disabled:opacity-60 text-[#0E1722] font-semibold text-sm rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {signingIn ? 'Connecting...' : 'Sign in with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="mt-4 text-xs text-[#64748B] leading-relaxed">
                Starting grant: $650K cash to claim your first villa in any open nation immediately.
              </p>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCreateProfile(callsign, countryCode);
              }}
              className="flex flex-col gap-4"
            >
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F1F5F9] mb-1">
                  Register Citizenship
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Choose your public callsign and starting nation.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Callsign
                </label>
                <input
                  type="text"
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value)}
                  placeholder="e.g. Hashim.Creator, Admiral Khan"
                  maxLength={40}
                  required
                  className="w-full bg-[#0E1722] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Home Country ({COUNTRY_SEEDS.length} Nations)
                </label>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search country..."
                  className="w-full bg-[#0E1722] border border-white/15 rounded-md px-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155] mb-2"
                />
                <div className="max-h-44 overflow-y-auto bg-[#0E1722] border border-white/10 rounded-md divide-y divide-white/5">
                  {filteredCountries.map((c) => (
                    <button
                      type="button"
                      key={c.code}
                      onClick={() => setCountryCode(c.code)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        countryCode === c.code
                          ? 'bg-[#E2B155]/20 text-[#E2B155] font-semibold'
                          : 'text-[#CBD5E1] hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate">
                        {c.flag} {c.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">{c.code}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={signingIn}
                className="w-full py-2.5 px-4 bg-[#E2B155] hover:bg-[#EBC06F] disabled:opacity-60 text-[#0E1722] font-semibold text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {signingIn ? 'Creating Citizenship...' : 'Enter NewWorld.co'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
