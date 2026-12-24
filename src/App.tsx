import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { WorldMapView } from './components/WorldMapView.tsx';
import { NationCityView } from './components/NationCityView.tsx';
import { MarketView } from './components/MarketView.tsx';
import { SportsView } from './components/SportsView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { CommsDrawer, type CommsTab } from './components/CommsDrawer.tsx';
import { useWorldStore } from './hooks/useWorldStore.ts';

function SovereignRealmApp() {
  const store = useWorldStore();
  const [view, setView] = useState<AppView>('world');
  const [selectedCode, setSelectedCode] = useState<string>('PAK');
  const [commsOpen, setCommsOpen] = useState(false);
  const [commsTab, setCommsTab] = useState<CommsTab>('country');

  const activeCountry = store.countryMap[selectedCode] ?? store.countries[0];
  const openRequestsCount = useMemo(
    () => store.requests.filter((r) => r.status === 'open').length,
    [store.requests]
  );
  const totalVillasClaimed = useMemo(
    () => store.countries.reduce((sum, c) => sum + c.claimedVillaCount, 0),
    [store.countries]
  );

  // Guarded one-time silent PM 20-day inactivity check per country per session (only writes if >= 20d inactive)
  const checkedPmRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!store.player || view !== 'nation' || !activeCountry) return;
    if (checkedPmRef.current.has(activeCountry.code)) return;
    const pm = activeCountry.primeMinister;
    if (!pm || !pm.electedAt || pm.electedAt <= 0) return;
    checkedPmRef.current.add(activeCountry.code);
    const inactiveMs = Date.now() - (pm.lastActiveAt ?? pm.electedAt);
    if (inactiveMs >= 20 * 24 * 60 * 60 * 1000) {
      void store.checkPmInactivity(activeCountry.code, true);
    }
  }, [store.player, view, activeCountry, store.checkPmInactivity]);

  // Loading gate while Firebase Auth initializes
  if (!store.authReady) {
    return (
      <div className="min-h-screen bg-[#0E1722] text-[#94A3B8] flex items-center justify-center text-sm">
        Connecting to NewWorld.co...
      </div>
    );
  }

  // Google Sign-In Gate
  if (!store.user) {
    return (
      <TitleScreen
        mode="signin"
        signingIn={store.signingIn}
        authError={store.authError}
        onSignIn={store.signInGoogle}
        onCreateProfile={store.createProfile}
      />
    );
  }

  // New Citizen Onboarding Gate
  if (store.needsProfile || !store.player) {
    return (
      <TitleScreen
        mode="onboarding"
        signingIn={store.creatingProfile}
        authError={store.authError}
        defaultName={store.user.displayName || ''}
        onSignIn={store.signInGoogle}
        onCreateProfile={(name, code) => {
          setSelectedCode(code);
          void store.createProfile(name, code);
        }}
      />
    );
  }

  const handleEnterNation = (code: string) => {
    setSelectedCode(code);
    setView('nation');
  };

  return (
    <div className="min-h-screen bg-[#0E1722] text-[#F1F5F9] flex flex-col">
      <TopBar
        view={view}
        onChangeView={setView}
        openRequestsCount={openRequestsCount}
        commsOpen={commsOpen}
        onToggleComms={() => setCommsOpen((v) => !v)}
      />

      <main className="flex-1 pb-12">
        {view === 'world' && (
          <WorldMapView
            countries={store.countries}
            countryMap={store.countryMap}
            selectedCode={selectedCode}
            player={store.player}
            trades={store.trades}
            totalVillasClaimed={totalVillasClaimed}
            onSelectCountry={setSelectedCode}
            onEnterNation={handleEnterNation}
            onOpenMarket={() => setView('market')}
            onOpenSports={() => setView('sports')}
            onLogout={() => void store.logout()}
          />
        )}

        {view === 'nation' && (
          <NationCityView
            country={activeCountry}
            countries={store.countries}
            player={store.player}
            isAdmin={store.isAdmin}
            isPakPM={store.isPakPM}
            villas={store.villas}
            requests={store.requests}
            polls={store.polls}
            onBack={() => setView('world')}
            onSelectCountry={setSelectedCode}
            onClaimVilla={(cc, ci, pi, vn) => void store.claimVilla(cc, ci, pi, vn)}
            onUpgradeVilla={(villa) => void store.upgradeVilla(villa)}
            onConstructBuilding={(cc, ci, key, custom, reqId) =>
              void store.constructBuilding(cc, ci, key, custom, reqId)
            }
            onSelectCareer={(track) => void store.selectCareerTrack(track)}
            onWorkShift={() => void store.workCareerShift()}
            onNominate={(cc, office, plat) => void store.nominateForOffice(cc, office, plat)}
            onVote={(cc, office, candId) => void store.castVote(cc, office, candId)}
            onCloseElection={(cc) => void store.closeElection(cc)}
            onUpdateBorder={(cc, border, taxPct) => void store.updateBorderPolicy(cc, border, taxPct)}
            onProduceMilitary={(cc, unit, qty) => void store.produceMilitary(cc, unit, qty)}
            onCollectYield={(cc) => void store.collectEconomyYield(cc)}
            onOpenCountryChat={() => {
              setCommsTab('country');
              setCommsOpen(true);
            }}
            onCreatePoll={(cc, q, opts) => void store.createPoll(cc, q, opts)}
            onVotePoll={(poll, idx) => void store.votePoll(poll, idx)}
            onClosePoll={(poll) => void store.closePoll(poll)}
            onCheckPmInactivity={(cc) => void store.checkPmInactivity(cc, false)}
          />
        )}

        {view === 'market' && (
          <MarketView
            countries={store.countries}
            countryMap={store.countryMap}
            homeCountry={store.player.homeCountry}
            currentUserId={store.player.id}
            trades={store.trades}
            onCreateOffer={(seller, kind, key, qty, price, buyer) =>
              void store.createTradeOffer(seller, kind, key, qty, price, buyer)
            }
            onAcceptOffer={(trade, buyerCode) => void store.acceptTradeOffer(trade, buyerCode)}
            onCancelOffer={(tradeId) => void store.cancelTradeOffer(tradeId)}
          />
        )}

        {view === 'sports' && (
          <SportsView
            countries={store.countries}
            countryMap={store.countryMap}
            homeCountry={store.player.homeCountry}
            currentUserId={store.player.id}
            isPakPM={store.isPakPM}
            pmLastMatchAt={store.pmLastMatchAt}
            matches={store.matches}
            onPlayMatch={store.playSportsMatch}
          />
        )}

        {view === 'leaderboard' && (
          <LeaderboardView
            countries={store.countries}
            countryMap={store.countryMap}
            players={store.players}
            onOpenNation={handleEnterNation}
          />
        )}
      </main>

      <CommsDrawer
        open={commsOpen}
        initialTab={commsTab}
        onClose={() => setCommsOpen(false)}
        countries={store.countries}
        countryMap={store.countryMap}
        currentCountryCode={selectedCode}
        currentUserId={store.player.id}
        isAdmin={store.isAdmin}
        chat={store.chat}
        requests={store.requests}
        onSendChat={(channel, text, targetCode) => void store.sendChat(channel, text, targetCode)}
        onCreateRequest={(cc, ci, key, note) => void store.createBuildRequest(cc, ci, key, note)}
        onUpvoteRequest={(req) => void store.toggleRequestUpvote(req)}
        onFulfillRequest={(req) =>
          void store.constructBuilding(req.countryCode, req.cityIndex, req.buildingKey, undefined, req.id)
        }
      />

      {/* Toast Notifications */}
      {store.toasts.length > 0 && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
          {store.toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto px-3.5 py-2.5 rounded-md border text-xs font-medium flex items-center justify-between gap-3 animate-fade-in ${
                t.kind === 'error'
                  ? 'bg-[#2C1619] border-[#C94C4C]/60 text-red-200'
                  : t.kind === 'warn'
                  ? 'bg-[#2B2212] border-[#E2B155]/60 text-amber-100'
                  : t.kind === 'success'
                  ? 'bg-[#122922] border-[#2EA075]/60 text-emerald-100'
                  : 'bg-[#162332] border-white/15 text-[#F1F5F9]'
              }`}
            >
              <span>{t.message}</span>
              <button
                onClick={() => store.dismissToast(t.id)}
                className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SovereignRealmApp />
    </ErrorBoundary>
  );
}
