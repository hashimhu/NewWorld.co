import { useEffect, useState } from 'react';
import { X, Send, ThumbsUp, Hammer, Check, PlusCircle, BadgeCheck } from 'lucide-react';
import { BUILDINGS, BUILDING_MAP } from '../../shared/catalog.ts';
import type { BuildRequest, BuildingKey, ChatMessage, CountryState } from '../../shared/types.ts';

const VERIFIED_CREATOR_UID = '5YYcO9RBibOjKcc981cTReBaxLe2';

function BlueTick() {
  return (
    <BadgeCheck
      className="w-3.5 h-3.5 inline-block shrink-0 align-middle"
      fill="#3B82F6"
      stroke="#FFFFFF"
      strokeWidth={2.2}
      aria-label="Verified"
    />
  );
}

export type CommsTab = 'world' | 'country' | 'requests' | 'diplomacy';

interface CommsDrawerProps {
  open: boolean;
  initialTab?: CommsTab;
  onClose: () => void;
  countries: CountryState[];
  countryMap: Record<string, CountryState>;
  currentCountryCode: string;
  currentUserId: string;
  isAdmin: boolean;
  chat: ChatMessage[];
  requests: BuildRequest[];
  onSendChat: (channel: 'world' | 'diplomacy' | 'country', text: string, targetCountryCode?: string) => void;
  onCreateRequest: (countryCode: string, cityIndex: number, buildingKey: BuildingKey, note: string) => void;
  onUpvoteRequest: (req: BuildRequest) => void;
  onFulfillRequest: (req: BuildRequest) => void;
}

export function CommsDrawer({
  open,
  initialTab,
  onClose,
  countries,
  countryMap,
  currentCountryCode,
  currentUserId,
  isAdmin,
  chat,
  requests,
  onSendChat,
  onCreateRequest,
  onUpvoteRequest,
  onFulfillRequest,
}: CommsDrawerProps) {
  const [tab, setTab] = useState<CommsTab>(initialTab ?? 'country');
  const [draft, setDraft] = useState('');
  const [chatCountryCode, setChatCountryCode] = useState(currentCountryCode);
  const [showInlineDemand, setShowInlineDemand] = useState(false);

  // Build request composer state
  const [reqCountry, setReqCountry] = useState(currentCountryCode);
  const [reqCityIdx, setReqCityIdx] = useState(0);
  const [reqBuilding, setReqBuilding] = useState<BuildingKey>('kfc');
  const [reqNote, setReqNote] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    setChatCountryCode(currentCountryCode);
    setReqCountry(currentCountryCode);
  }, [currentCountryCode]);

  if (!open) return null;

  const activeChatCountry = countryMap[chatCountryCode] ?? countries[0];
  const targetCountry = countryMap[reqCountry] ?? countries[0];
  const worldMessages = chat.filter((m) => m.channel === 'world');
  const countryMessages = chat.filter((m) => m.channel === 'country' && m.countryCode === chatCountryCode);
  const diplomacyMessages = chat.filter((m) => m.channel === 'diplomacy');

  const canFulfillFor = (code: string) => {
    const c = countryMap[code];
    if (!c) return false;
    return isAdmin || c.primeMinister?.playerId === currentUserId;
  };

  return (
    <aside className="fixed top-14 right-0 bottom-0 w-full sm:w-[400px] z-40 bg-[#111B27] border-l border-white/12 flex flex-col animate-fade-in">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
          Chat &amp; Country Demands
        </h2>
        <button
          onClick={onClose}
          className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] rounded cursor-pointer"
          aria-label="Close chat drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Channel Switcher */}
      <div className="px-3 py-2 border-b border-white/10 grid grid-cols-4 gap-1 bg-[#0E1722]">
        {(
          [
            { id: 'country', label: `${activeChatCountry.flag} ${activeChatCountry.code}` },
            { id: 'world', label: 'World' },
            { id: 'requests', label: `Demands (${requests.filter((r) => r.status === 'open').length})` },
            { id: 'diplomacy', label: 'News' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`py-1.5 px-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap truncate cursor-pointer ${
              tab === t.id
                ? 'bg-[#E2B155] text-[#0E1722]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      {tab === 'requests' ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onCreateRequest(reqCountry, reqCityIdx, reqBuilding, reqNote);
              setReqNote('');
            }}
            className="bg-[#162332] border border-white/10 rounded-md p-3 space-y-2.5"
          >
            <div className="text-xs font-semibold text-[#E2B155]">
              Demand a Building (Posts to Country Chat too)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={reqCountry}
                onChange={(e) => {
                  setReqCountry(e.target.value);
                  setReqCityIdx(0);
                }}
                className="bg-[#0E1722] border border-white/12 rounded px-2 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#E2B155]"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
              <select
                value={reqCityIdx}
                onChange={(e) => setReqCityIdx(Number(e.target.value))}
                className="bg-[#0E1722] border border-white/12 rounded px-2 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#E2B155]"
              >
                {targetCountry.cities.map((city, idx) => (
                  <option key={idx} value={idx}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={reqBuilding}
              onChange={(e) => setReqBuilding(e.target.value as BuildingKey)}
              className="w-full bg-[#0E1722] border border-white/12 rounded px-2 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#E2B155]"
            >
              {BUILDINGS.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label} (${b.costM}M)
                </option>
              ))}
            </select>
            <input
              type="text"
              value={reqNote}
              onChange={(e) => setReqNote(e.target.value)}
              placeholder="Optional note for the Prime Minister..."
              maxLength={240}
              className="w-full bg-[#0E1722] border border-white/12 rounded px-2.5 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
            />
            <button
              type="submit"
              className="w-full py-2 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              Send Demand to PM &amp; Citizens
            </button>
          </form>

          <div className="space-y-2.5">
            {requests.length === 0 ? (
              <div className="text-center text-xs text-[#64748B] py-8">
                No demands yet. Request an Airport, KFC, McDonald&apos;s, or Mall!
              </div>
            ) : (
              requests.map((req) => {
                const c = countryMap[req.countryCode];
                const b = BUILDING_MAP[req.buildingKey];
                const upvoted = req.upvotes.includes(currentUserId);
                const allowed = canFulfillFor(req.countryCode);
                return (
                  <div
                    key={req.id}
                    className="bg-[#162332] border border-white/10 rounded-md p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#F1F5F9]">
                          {b?.label ?? req.buildingKey}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] flex items-center gap-1 flex-wrap">
                          <span>
                            {c?.flag} {c?.cities[req.cityIndex] ?? 'City'}, {c?.name ?? req.countryCode} · by {req.requesterName}
                          </span>
                          {req.requesterId === VERIFIED_CREATOR_UID && <BlueTick />}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono uppercase ${
                          req.status === 'fulfilled' ? 'text-[#2EA075]' : 'text-[#E2B155]'
                        }`}
                      >
                        {req.status === 'fulfilled' ? 'Built' : 'Open'}
                      </span>
                    </div>
                    {req.note && (
                      <p className="text-xs text-[#CBD5E1] leading-snug">{req.note}</p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => onUpvoteRequest(req)}
                        className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 border transition-colors cursor-pointer ${
                          upvoted
                            ? 'bg-[#E2B155]/20 border-[#E2B155]/60 text-[#E2B155]'
                            : 'bg-[#0E1722] border-white/10 text-[#94A3B8] hover:text-[#F1F5F9]'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" /> {req.upvotes.length}
                      </button>

                      {req.status === 'open' ? (
                        allowed ? (
                          <button
                            onClick={() => onFulfillRequest(req)}
                            className="px-2.5 py-1 bg-[#2EA075] hover:bg-[#36B586] text-[#0E1722] text-[11px] font-semibold rounded flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Hammer className="w-3 h-3" /> Build Now
                          </button>
                        ) : (
                          <span className="text-[10px] text-[#94A3B8]">
                            Awaiting PM {c?.primeMinister?.name ?? 'claim'}
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] text-[#2EA075] flex items-center gap-1">
                          <Check className="w-3 h-3" /> Built by {req.fulfilledBy || 'PM'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Country Chat Header: Switch country + PM/President display + inline demand trigger */}
          {tab === 'country' && (
            <div className="px-3 py-2.5 border-b border-white/10 bg-[#14202E] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={chatCountryCode}
                  onChange={(e) => {
                    setChatCountryCode(e.target.value);
                    setReqCountry(e.target.value);
                    setReqCityIdx(0);
                  }}
                  className="bg-[#0E1722] border border-white/12 rounded px-2 py-1 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#E2B155] flex-1"
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name} Chat
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setShowInlineDemand((v) => !v)}
                  className="px-2.5 py-1 bg-[#E2B155]/15 border border-[#E2B155]/50 text-[#E2B155] text-[11px] font-semibold rounded flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <PlusCircle className="w-3 h-3" /> Demand
                </button>
              </div>
              <div className="text-[11px] text-[#94A3B8] flex items-center justify-between gap-2">
                <span className="truncate flex items-center gap-1">
                  PM: <span className="text-[#E2B155]">{activeChatCountry.primeMinister?.name ?? '1st villa owner'}</span>
                  {activeChatCountry.primeMinister?.playerId === VERIFIED_CREATOR_UID && <BlueTick />}
                </span>
                <span className="truncate">
                  Pres: <span className="text-[#CBD5E1]">{activeChatCountry.president?.name ?? '2nd villa owner'}</span>
                </span>
              </div>
              {showInlineDemand && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onCreateRequest(chatCountryCode, reqCityIdx, reqBuilding, reqNote);
                    setReqNote('');
                    setShowInlineDemand(false);
                  }}
                  className="bg-[#0E1722] border border-white/10 rounded p-2.5 space-y-2"
                >
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={reqCityIdx}
                      onChange={(e) => setReqCityIdx(Number(e.target.value))}
                      className="bg-[#14202E] border border-white/12 rounded px-2 py-1 text-[11px] text-[#F1F5F9]"
                    >
                      {activeChatCountry.cities.map((city, idx) => (
                        <option key={idx} value={idx}>
                          {city}
                        </option>
                      ))}
                    </select>
                    <select
                      value={reqBuilding}
                      onChange={(e) => setReqBuilding(e.target.value as BuildingKey)}
                      className="bg-[#14202E] border border-white/12 rounded px-2 py-1 text-[11px] text-[#F1F5F9]"
                    >
                      {BUILDINGS.map((b) => (
                        <option key={b.key} value={b.key}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={reqNote}
                      onChange={(e) => setReqNote(e.target.value)}
                      placeholder="Note for PM..."
                      maxLength={200}
                      className="flex-1 bg-[#14202E] border border-white/12 rounded px-2 py-1 text-[11px] text-[#F1F5F9]"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 bg-[#E2B155] text-[#0E1722] text-[11px] font-semibold rounded cursor-pointer whitespace-nowrap"
                    >
                      Post
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {(tab === 'country' ? countryMessages : tab === 'world' ? worldMessages : diplomacyMessages).length === 0 ? (
              <div className="text-center text-xs text-[#64748B] py-10">
                {tab === 'country'
                  ? `No messages in ${activeChatCountry.name} Chat yet. Say hi or tap "Demand" to ask the Prime Minister to build in a city!`
                  : tab === 'world'
                  ? 'World chat is quiet. Say hello to all nations!'
                  : 'Global updates (villas, PM/President appointments, builds, elections, trades, matches) appear here.'}
              </div>
            ) : (
              (tab === 'country' ? countryMessages : tab === 'world' ? worldMessages : diplomacyMessages).map((m) => {
                const c = countryMap[m.countryCode];
                const isSelf = m.senderId === currentUserId;
                const isDemand = m.text.startsWith('DEMAND:');
                return (
                  <div
                    key={m.id}
                    className={`rounded-md p-2.5 text-xs ${
                      isDemand
                        ? 'bg-[#292213] border border-[#E2B155]/50 text-[#F1F5F9]'
                        : m.channel === 'diplomacy'
                        ? 'bg-[#14202E] border border-white/8 text-[#CBD5E1]'
                        : isSelf
                        ? 'bg-[#1F3248] border border-[#E2B155]/30 text-[#F1F5F9]'
                        : 'bg-[#162332] border border-white/8 text-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-[#F1F5F9] truncate flex items-center gap-1">
                        <span>{c?.flag} {m.senderName}</span>
                        {m.senderId === VERIFIED_CREATOR_UID && <BlueTick />}
                      </span>
                      <span className="text-[10px] text-[#64748B] font-mono shrink-0">
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className={`${isDemand ? 'text-[#E2B155] font-medium' : 'text-[#CBD5E1]'} leading-relaxed break-words`}>
                      {m.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {(tab === 'world' || tab === 'country') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                onSendChat(tab, draft, tab === 'country' ? chatCountryCode : undefined);
                setDraft('');
              }}
              className="p-3 border-t border-white/10 bg-[#0E1722] flex gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  tab === 'country'
                    ? `Message ${activeChatCountry.name} citizens or demand a build...`
                    : 'Message all players...'
                }
                maxLength={400}
                className="flex-1 bg-[#14202E] border border-white/12 rounded-md px-3 py-2 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#E2B155]"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-[#E2B155] hover:bg-[#EBC06F] text-[#0E1722] rounded-md transition-colors cursor-pointer"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </>
      )}
    </aside>
  );
}
