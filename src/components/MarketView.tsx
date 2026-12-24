import { useState } from 'react';
import { ArrowLeftRight, Plane, Package, ShieldAlert } from 'lucide-react';
import { MILITARY_UNITS, MILITARY_UNIT_MAP, RESOURCES, RESOURCE_MAP } from '../../shared/catalog.ts';
import type { CountryState, MilitaryUnitKey, ResourceKey, TradeAssetKind } from '../../shared/types.ts';
import type { StoreTradeOffer } from '../hooks/useWorldStore.ts';

interface MarketViewProps {
  countries: CountryState[];
  countryMap: Record<string, CountryState>;
  homeCountry: string;
  currentUserId: string;
  trades: StoreTradeOffer[];
  onCreateOffer: (
    sellerCountry: string,
    assetKind: TradeAssetKind,
    assetKey: string,
    quantity: number,
    totalPriceM: number,
    buyerCountry?: string
  ) => void;
  onAcceptOffer: (trade: StoreTradeOffer, buyerCountry: string) => void;
  onCancelOffer: (tradeId: string) => void;
}

export function MarketView({
  countries,
  countryMap,
  homeCountry,
  currentUserId,
  trades,
  onCreateOffer,
  onAcceptOffer,
  onCancelOffer,
}: MarketViewProps) {
  const [sellerCode, setSellerCode] = useState(homeCountry);
  const [targetBuyer, setTargetBuyer] = useState('');
  const [assetKind, setAssetKind] = useState<TradeAssetKind>('military');
  const [assetKey, setAssetKey] = useState<string>('f35');
  const [qty, setQty] = useState(1);
  const [priceM, setPriceM] = useState(120);
  const [myBuyerCode, setMyBuyerCode] = useState(homeCountry);
  const [filterKind, setFilterKind] = useState<'all' | TradeAssetKind>('all');

  const seller = countryMap[sellerCode] ?? countries[0];
  const openTrades = trades.filter((t) => {
    if (t.status !== 'open') return false;
    if (filterKind !== 'all' && t.assetKind !== filterKind) return false;
    return true;
  });

  const handleKindChange = (kind: TradeAssetKind) => {
    setAssetKind(kind);
    const firstKey = kind === 'military' ? MILITARY_UNITS[0].key : RESOURCES[0].key;
    setAssetKey(firstKey);
    setPriceM(kind === 'military' ? MILITARY_UNITS[0].basePriceM : RESOURCES[0].basePriceM * 10);
    setQty(kind === 'military' ? 1 : 10);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#E2B155] mb-1">
            Global Arms, Jets &amp; Supply Chain Exchange
          </div>
          <h1 className="font-display text-4xl font-bold text-[#F1F5F9] leading-none">
            International Trade Market
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1.5 max-w-2xl">
            Export fighter jets, stealth bombers, SAM missile systems, tanks, submarines, oil, steel, and semiconductors between nations. Closed borders block deliveries and tariffs apply automatically.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#94A3B8]">Buying as:</span>
          <select
            value={myBuyerCode}
            onChange={(e) => setMyBuyerCode(e.target.value)}
            className="bg-[#14202E] border border-white/15 rounded-md px-3 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#E2B155]"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name} (${c.treasuryM.toLocaleString()}M · {c.border.importTariffPct}% tariff)
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Post New Arms / Supply Listing */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreateOffer(sellerCode, assetKind, assetKey, qty, priceM, targetBuyer || undefined);
          }}
          className="lg:col-span-4 bg-[#14202E] border border-white/10 rounded-lg p-5 space-y-4"
        >
          <h2 className="font-display text-2xl font-bold text-[#F1F5F9] flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-[#E2B155]" />
            List Export Offer
          </h2>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Exporting Nation</label>
            <select
              value={sellerCode}
              onChange={(e) => setSellerCode(e.target.value)}
              className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9]"
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} ({c.border.mode.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#0E1722] p-1 rounded-md">
            <button
              type="button"
              onClick={() => handleKindChange('military')}
              className={`py-1.5 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                assetKind === 'military' ? 'bg-[#E2B155] text-[#0E1722]' : 'text-[#94A3B8]'
              }`}
            >
              <Plane className="w-3.5 h-3.5" /> Jets &amp; Arms
            </button>
            <button
              type="button"
              onClick={() => handleKindChange('resource')}
              className={`py-1.5 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                assetKind === 'resource' ? 'bg-[#E2B155] text-[#0E1722]' : 'text-[#94A3B8]'
              }`}
            >
              <Package className="w-3.5 h-3.5" /> Supply Goods
            </button>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Asset</label>
            <select
              value={assetKey}
              onChange={(e) => {
                setAssetKey(e.target.value);
                if (assetKind === 'military') {
                  setPriceM((MILITARY_UNIT_MAP[e.target.value as MilitaryUnitKey]?.basePriceM ?? 50) * qty);
                } else {
                  setPriceM((RESOURCE_MAP[e.target.value as ResourceKey]?.basePriceM ?? 10) * qty);
                }
              }}
              className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9]"
            >
              {assetKind === 'military'
                ? MILITARY_UNITS.map((u) => (
                    <option key={u.key} value={u.key}>
                      {u.label} (In stock: {seller.military[u.key] ?? 0})
                    </option>
                  ))
                : RESOURCES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label} (In stock: {seller.resources[r.key] ?? 0})
                    </option>
                  ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="text-[#94A3B8] block mb-1">Quantity</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 font-mono text-[#F1F5F9]"
              />
            </label>
            <label className="block text-xs">
              <span className="text-[#94A3B8] block mb-1">Total Price ($M)</span>
              <input
                type="number"
                min={1}
                max={50000}
                value={priceM}
                onChange={(e) => setPriceM(Number(e.target.value))}
                className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 font-mono text-[#F1F5F9]"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Buyer Restriction (optional direct treaty)
            </label>
            <select
              value={targetBuyer}
              onChange={(e) => setTargetBuyer(e.target.value)}
              className="w-full bg-[#0E1722] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9]"
            >
              <option value="">Open to any eligible nation</option>
              {countries
                .filter((c) => c.code !== sellerCode)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name} only
                  </option>
                ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-sm font-semibold rounded-md transition-colors cursor-pointer"
          >
            Publish Live Listing
          </button>
        </form>

        {/* Right: Active Global Trade Board */}
        <div className="lg:col-span-8 bg-[#14202E] border border-white/10 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
              Active Contracts ({openTrades.length})
            </h2>
            <div className="flex items-center gap-1 bg-[#0E1722] p-1 rounded-md">
              {(['all', 'military', 'resource'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilterKind(f)}
                  className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                    filterKind === f ? 'bg-[#E2B155] text-[#0E1722]' : 'text-[#94A3B8]'
                  }`}
                >
                  {f === 'military' ? 'Jets & Arms' : f}
                </button>
              ))}
            </div>
          </div>

          {openTrades.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#64748B]">
              No open trade listings yet. Publish the first fighter jet or resource export offer on the left!
            </div>
          ) : (
            <div className="space-y-2.5">
              {openTrades.map((t) => {
                const sellerCountry = countryMap[t.sellerCountry];
                const label =
                  t.assetKind === 'military'
                    ? MILITARY_UNIT_MAP[t.assetKey as MilitaryUnitKey]?.label ?? t.assetKey
                    : RESOURCE_MAP[t.assetKey as ResourceKey]?.label ?? t.assetKey;
                const borderBlocked =
                  sellerCountry?.border.mode === 'closed' ||
                  countryMap[myBuyerCode]?.border.mode === 'closed';
                const tariffPct = countryMap[myBuyerCode]?.border.importTariffPct ?? 0;

                return (
                  <div
                    key={t.id}
                    className="bg-[#0E1722] border border-white/10 rounded-md p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#F1F5F9]">
                        {t.quantity}x {label}
                      </div>
                      <div className="text-xs text-[#94A3B8] mt-0.5">
                        From {sellerCountry?.flag} {sellerCountry?.name} · Listed by {t.createdByName}
                        {t.buyerCountry ? ` · Reserved for ${t.buyerCountry}` : ''}
                      </div>
                      {borderBlocked && (
                        <div className="text-[11px] text-[#E07070] flex items-center gap-1 mt-1">
                          <ShieldAlert className="w-3.5 h-3.5" /> Border closed — open border to execute trade
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold text-[#E2B155] tabular-nums">
                          ${t.totalPriceM.toLocaleString()}M
                        </div>
                        <div className="text-[10px] font-mono text-[#64748B]">
                          {tariffPct}% import tariff
                        </div>
                      </div>
                      {t.createdBy === currentUserId ? (
                        <button
                          onClick={() => onCancelOffer(t.id)}
                          className="px-3 py-1.5 bg-[#2A1B1D] border border-[#C94C4C]/40 text-[#F1A3A3] text-xs font-medium rounded hover:bg-[#3A2326] cursor-pointer"
                        >
                          Cancel
                        </button>
                      ) : (
                        <button
                          onClick={() => onAcceptOffer(t, myBuyerCode)}
                          className="px-3.5 py-1.5 bg-[#2EA075] hover:bg-[#36B586] text-[#0E1722] text-xs font-semibold rounded whitespace-nowrap cursor-pointer"
                        >
                          Import as {myBuyerCode}
                        </button>
                      )}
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
