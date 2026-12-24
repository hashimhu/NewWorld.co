export type ResourceKey =
  | 'oil'
  | 'steel'
  | 'semiconductors'
  | 'grain'
  | 'rareEarths'
  | 'consumerGoods';

export type MilitaryUnitKey =
  | 'f35'
  | 'rafale'
  | 'su57'
  | 'j20'
  | 'eurofighter'
  | 'bomber'
  | 'awacs'
  | 'samSystem'
  | 'helicopter'
  | 'tank'
  | 'armoredBrigade'
  | 'frigate'
  | 'submarine';

export type BuildingCategory =
  | 'transport'
  | 'dining_retail'
  | 'landmark'
  | 'sports'
  | 'defense';

export type BuildingKey =
  | 'intl_airport'
  | 'regional_airport'
  | 'kfc'
  | 'mcdonalds'
  | 'mega_mall'
  | 'central_market'
  | 'grand_tower'
  | 'suspension_bridge'
  | 'opera_house'
  | 'royal_museum'
  | 'hsr_hub'
  | 'spaceport'
  | 'solar_array'
  | 'university'
  | 'football_stadium'
  | 'cricket_stadium'
  | 'airbase'
  | 'naval_port'
  | 'missile_shield'
  | 'munitions_plant';

export type CareerTrackId = 'military' | 'civil' | 'sports' | 'politics';

export type BorderMode = 'open' | 'selective' | 'closed';

export type ElectionOffice = 'president' | 'prime_minister';

export interface ResourceDef {
  key: ResourceKey;
  label: string;
  unit: string;
  basePriceM: number;
}

export interface MilitaryUnitDef {
  key: MilitaryUnitKey;
  label: string;
  category: 'jets' | 'air_defense' | 'ground' | 'naval';
  power: number;
  basePriceM: number;
  recipe: Partial<Record<ResourceKey, number>>;
  buildNote: string;
}

export interface BuildingDef {
  key: BuildingKey;
  label: string;
  category: BuildingCategory;
  costM: number;
  gdpBonusB: number;
  happinessBonus: number;
  defenseBonus: number;
  tourismBonus: number;
  supplyBonus: number;
  resources: Partial<Record<ResourceKey, number>>;
  description: string;
}

export interface VillaTierDef {
  level: number;
  label: string;
  upgradeCostK: number;
  incomePerTickK: number;
  prestige: number;
}

export interface CareerRankDef {
  rank: number;
  title: string;
  xpRequired: number;
  salaryK: number;
  powerBonus: number;
}

export interface VillaClaim {
  id: string; // `${countryCode}:${cityIndex}:${plotIndex}`
  countryCode: string;
  cityIndex: number;
  plotIndex: number;
  ownerId: string;
  ownerName: string;
  villaName: string;
  tier: number; // 1..4
  claimedAt: number;
}

export interface CityBuilding {
  id: string;
  key: BuildingKey;
  customLabel?: string;
  builtBy: string;
  builtAt: number;
  requestedBy?: string;
}

export interface BorderPolicy {
  mode: BorderMode;
  visaFeeK: number;
  importTariffPct: number;
  requirePermit: boolean;
}

export interface ElectionCandidate {
  playerId: string;
  playerName: string;
  office: ElectionOffice;
  platform: string;
  votes: number;
}

export interface CountryElection {
  cycle: number;
  endsAt: number;
  candidates: Record<ElectionOffice, ElectionCandidate[]>;
  voters: Record<ElectionOffice, string[]>; // playerIds who already voted
}

export interface TeamStats {
  name: string;
  stadium: string;
  rating: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
}

export interface CountrySeed {
  code: string;
  name: string;
  flag: string;
  region: 'Americas' | 'Europe' | 'Asia' | 'Middle East' | 'Africa' | 'Oceania';
  lat: number;
  lon: number;
  capital: string;
  gdpB: number;
  treasuryM: number;
  populationM: number;
  taxPct: number;
  happiness: number;
  resources: Record<ResourceKey, number>;
  production: Record<ResourceKey, number>;
  military: Record<MilitaryUnitKey, number>;
  football: { name: string; stadium: string; rating: number };
  cricket: { name: string; stadium: string; rating: number };
  cities: string[]; // 50 real cities per country
}

export interface CountryState {
  code: string;
  name: string;
  flag: string;
  region: CountrySeed['region'];
  lat: number;
  lon: number;
  capital: string;
  gdpB: number;
  treasuryM: number;
  populationM: number;
  taxPct: number;
  happiness: number;
  supplyChainIndex: number; // 0..100
  border: BorderPolicy;
  president: { name: string; playerId?: string; electedAt: number } | null;
  primeMinister: { name: string; playerId?: string; electedAt: number; lastActiveAt?: number } | null;
  lastMatchHostedAt?: number;
  election: CountryElection;
  resources: Record<ResourceKey, number>;
  production: Record<ResourceKey, number>;
  military: Record<MilitaryUnitKey, number>;
  football: TeamStats;
  cricket: TeamStats;
  cities: string[];
  // Keyed by cityIndex string -> list of buildings built in that city
  cityBuildings: Record<string, CityBuilding[]>;
  claimedVillaCount: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  homeCountry: string;
  cashK: number; // Personal wealth in $ thousands
  careerTrack: CareerTrackId;
  careerXp: number;
  careerRank: number;
  villaIds: string[];
  prestige: number;
  isWorldBuilder: boolean;
  lastShiftAt: number;
  lastSeenAt: number;
}

export type TradeAssetKind = 'military' | 'resource';

export interface TradeOffer {
  id: string;
  sellerCountry: string;
  buyerCountry?: string; // optional target country for direct treaty
  createdBy: string;
  createdByName: string;
  assetKind: TradeAssetKind;
  assetKey: string;
  quantity: number;
  totalPriceM: number;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  channel: 'world' | 'diplomacy' | 'country';
  senderId: string;
  senderName: string;
  countryCode: string;
  text: string;
  createdAt: number;
}

export interface BuildRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  countryCode: string;
  cityIndex: number;
  buildingKey: BuildingKey;
  note: string;
  upvotes: string[];
  status: 'open' | 'fulfilled';
  fulfilledBy?: string;
  createdAt: number;
  fulfilledAt?: number;
}

export interface CitizenPoll {
  id: string;
  countryCode: string;
  createdBy: string;
  createdByName: string;
  question: string;
  options: string[];
  voteCounts: Record<string, number>; // key: option index string "0".."3"
  voterIds: string[];
  status: 'open' | 'closed';
  createdAt: number;
}

export interface MatchEvent {
  minuteOrOver: string;
  team: 'home' | 'away';
  text: string;
  kind: 'goal' | 'wicket' | 'boundary' | 'highlight' | 'save';
}

export interface MatchResult {
  id: string;
  sport: 'football' | 'cricket';
  homeCode: string;
  awayCode: string;
  homeScore: string;
  awayScore: string;
  winnerCode: string | 'draw';
  stadium: string;
  revenueM: number;
  events: MatchEvent[];
  playedBy?: string;
  playedAt: number;
}

export interface WorldSnapshot {
  countries: CountryState[];
  villas: Record<string, VillaClaim>;
  trades: TradeOffer[];
  chat: ChatMessage[];
  requests: BuildRequest[];
  recentMatches: MatchResult[];
  players: PlayerProfile[];
  onlineCount: number;
  tickCount: number;
  lastTickAt: number;
  totalPlots: number; // 50,000
}

export interface ToastNotice {
  id: string;
  kind: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

// Client -> Server action messages
export type ClientAction =
  | { type: 'player:join'; playerId: string; name: string; homeCountry: string }
  | { type: 'player:toggleBuilder'; playerId: string; enabled: boolean }
  | { type: 'villa:claim'; playerId: string; countryCode: string; cityIndex: number; plotIndex: number; villaName: string }
  | { type: 'villa:upgrade'; playerId: string; villaId: string }
  | { type: 'villa:rename'; playerId: string; villaId: string; villaName: string }
  | { type: 'building:construct'; playerId: string; countryCode: string; cityIndex: number; buildingKey: BuildingKey; customLabel?: string; requestId?: string }
  | { type: 'career:select'; playerId: string; track: CareerTrackId }
  | { type: 'career:shift'; playerId: string }
  | { type: 'election:nominate'; playerId: string; countryCode: string; office: ElectionOffice; platform: string }
  | { type: 'election:vote'; playerId: string; countryCode: string; office: ElectionOffice; candidateId: string }
  | { type: 'election:close'; playerId: string; countryCode: string }
  | { type: 'border:update'; playerId: string; countryCode: string; border: BorderPolicy; taxPct?: number }
  | { type: 'military:produce'; playerId: string; countryCode: string; unitKey: MilitaryUnitKey; quantity: number }
  | { type: 'trade:create'; playerId: string; sellerCountry: string; buyerCountry?: string; assetKind: TradeAssetKind; assetKey: string; quantity: number; totalPriceM: number }
  | { type: 'trade:accept'; playerId: string; tradeId: string; buyerCountry: string }
  | { type: 'trade:cancel'; playerId: string; tradeId: string }
  | { type: 'sports:match'; playerId: string; sport: 'football' | 'cricket'; homeCode: string; awayCode: string }
  | { type: 'chat:send'; playerId: string; channel: 'world' | 'diplomacy'; text: string }
  | { type: 'request:create'; playerId: string; countryCode: string; cityIndex: number; buildingKey: BuildingKey; note: string }
  | { type: 'request:upvote'; playerId: string; requestId: string };

// Server -> Client broadcast messages
export type ServerMessage =
  | { type: 'snapshot'; data: WorldSnapshot }
  | { type: 'player:self'; player: PlayerProfile }
  | { type: 'country:update'; country: CountryState }
  | { type: 'countries:tick'; countries: Pick<CountryState, 'code' | 'gdpB' | 'treasuryM' | 'happiness' | 'supplyChainIndex' | 'resources'>[]; tickCount: number; lastTickAt: number }
  | { type: 'villa:update'; villa: VillaClaim; claimedVillaCount: number; countryCode: string }
  | { type: 'trades:update'; trades: TradeOffer[] }
  | { type: 'chat:append'; message: ChatMessage }
  | { type: 'requests:update'; requests: BuildRequest[] }
  | { type: 'match:result'; match: MatchResult }
  | { type: 'players:update'; players: PlayerProfile[]; onlineCount: number }
  | { type: 'notice'; kind: ToastNotice['kind']; message: string }
  | { type: 'error'; message: string };
