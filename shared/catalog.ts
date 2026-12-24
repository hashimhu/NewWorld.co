import type {
  BuildingDef,
  CareerRankDef,
  CareerTrackId,
  MilitaryUnitDef,
  ResourceDef,
  VillaTierDef,
} from './types.ts';

export const PLOTS_PER_CITY = 20;
export const CITIES_PER_COUNTRY = 50;
export const TOTAL_COUNTRIES = 50;
export const TOTAL_WORLD_PLOTS = TOTAL_COUNTRIES * CITIES_PER_COUNTRY * PLOTS_PER_CITY; // 50,000

export const RESOURCES: ResourceDef[] = [
  { key: 'oil', label: 'Crude Oil', unit: 'Mbbl', basePriceM: 12 },
  { key: 'steel', label: 'Industrial Steel', unit: 'kt', basePriceM: 8 },
  { key: 'semiconductors', label: 'Semiconductors', unit: 'k units', basePriceM: 28 },
  { key: 'grain', label: 'Grain & Food', unit: 'kt', basePriceM: 6 },
  { key: 'rareEarths', label: 'Rare Earths', unit: 't', basePriceM: 34 },
  { key: 'consumerGoods', label: 'Consumer Goods', unit: 'crates', basePriceM: 14 },
];

export const RESOURCE_MAP = Object.fromEntries(RESOURCES.map((r) => [r.key, r])) as Record<
  ResourceDef['key'],
  ResourceDef
>;

export const MILITARY_UNITS: MilitaryUnitDef[] = [
  {
    key: 'f35',
    label: 'F-35 Stealth Fighter',
    category: 'jets',
    power: 42,
    basePriceM: 110,
    recipe: { steel: 6, semiconductors: 10, rareEarths: 6, oil: 8 },
    buildNote: '5th-gen multirole stealth aircraft',
  },
  {
    key: 'rafale',
    label: 'Rafale Multirole Jet',
    category: 'jets',
    power: 35,
    basePriceM: 90,
    recipe: { steel: 5, semiconductors: 8, rareEarths: 4, oil: 6 },
    buildNote: 'Twin-engine omnirole air superiority jet',
  },
  {
    key: 'su57',
    label: 'Su-57 Felon Jet',
    category: 'jets',
    power: 38,
    basePriceM: 85,
    recipe: { steel: 7, semiconductors: 7, rareEarths: 5, oil: 8 },
    buildNote: 'Long-range twin-engine stealth interceptor',
  },
  {
    key: 'j20',
    label: 'J-20 Mighty Dragon',
    category: 'jets',
    power: 40,
    basePriceM: 95,
    recipe: { steel: 7, semiconductors: 9, rareEarths: 6, oil: 7 },
    buildNote: 'Heavy stealth air-dominance fighter',
  },
  {
    key: 'eurofighter',
    label: 'Eurofighter Typhoon',
    category: 'jets',
    power: 33,
    basePriceM: 82,
    recipe: { steel: 5, semiconductors: 7, rareEarths: 4, oil: 6 },
    buildNote: 'Agile interceptor with high climb rate',
  },
  {
    key: 'bomber',
    label: 'Strategic Stealth Bomber',
    category: 'jets',
    power: 68,
    basePriceM: 280,
    recipe: { steel: 14, semiconductors: 16, rareEarths: 10, oil: 16 },
    buildNote: 'Intercontinental precision strike wing',
  },
  {
    key: 'awacs',
    label: 'AWACS Radar Aircraft',
    category: 'air_defense',
    power: 30,
    basePriceM: 140,
    recipe: { steel: 6, semiconductors: 14, rareEarths: 8, oil: 8 },
    buildNote: 'Airborne early warning command center',
  },
  {
    key: 'samSystem',
    label: 'SAM Missile Battery',
    category: 'air_defense',
    power: 26,
    basePriceM: 75,
    recipe: { steel: 8, semiconductors: 6, rareEarths: 4 },
    buildNote: 'High-altitude air & missile shield',
  },
  {
    key: 'helicopter',
    label: 'Attack Helicopter',
    category: 'air_defense',
    power: 18,
    basePriceM: 42,
    recipe: { steel: 4, semiconductors: 3, oil: 4 },
    buildNote: 'Close air support & rapid response',
  },
  {
    key: 'tank',
    label: 'Main Battle Tank',
    category: 'ground',
    power: 12,
    basePriceM: 14,
    recipe: { steel: 6, oil: 2, semiconductors: 1 },
    buildNote: 'Heavy armored spearhead unit',
  },
  {
    key: 'armoredBrigade',
    label: 'Armored Brigade',
    category: 'ground',
    power: 28,
    basePriceM: 60,
    recipe: { steel: 14, oil: 6, consumerGoods: 4 },
    buildNote: 'Mechanized infantry & artillery group',
  },
  {
    key: 'frigate',
    label: 'Guided-Missile Frigate',
    category: 'naval',
    power: 46,
    basePriceM: 190,
    recipe: { steel: 20, semiconductors: 10, rareEarths: 5, oil: 10 },
    buildNote: 'Blue-water escort & anti-ship vessel',
  },
  {
    key: 'submarine',
    label: 'Attack Submarine',
    category: 'naval',
    power: 62,
    basePriceM: 320,
    recipe: { steel: 24, semiconductors: 14, rareEarths: 10, oil: 12 },
    buildNote: 'Stealth undersea deterrence vessel',
  },
];

export const MILITARY_UNIT_MAP = Object.fromEntries(
  MILITARY_UNITS.map((u) => [u.key, u])
) as Record<MilitaryUnitDef['key'], MilitaryUnitDef>;

export const BUILDINGS: BuildingDef[] = [
  {
    key: 'intl_airport',
    label: 'International Airport',
    category: 'transport',
    costM: 420,
    gdpBonusB: 38,
    happinessBonus: 6,
    defenseBonus: 5,
    tourismBonus: 18,
    supplyBonus: 12,
    resources: { steel: 18, consumerGoods: 10, oil: 6 },
    description: 'Opens global flight lanes, boosts tourism and import capacity.',
  },
  {
    key: 'regional_airport',
    label: 'Regional Air Terminal',
    category: 'transport',
    costM: 180,
    gdpBonusB: 16,
    happinessBonus: 3,
    defenseBonus: 2,
    tourismBonus: 8,
    supplyBonus: 6,
    resources: { steel: 10, consumerGoods: 5 },
    description: 'Connects domestic districts and accelerates supply delivery.',
  },
  {
    key: 'hsr_hub',
    label: 'High-Speed Rail Hub',
    category: 'transport',
    costM: 310,
    gdpBonusB: 28,
    happinessBonus: 7,
    defenseBonus: 0,
    tourismBonus: 10,
    supplyBonus: 14,
    resources: { steel: 22, semiconductors: 6 },
    description: 'Links major cities and cuts internal logistics bottlenecks.',
  },
  {
    key: 'kfc',
    label: 'KFC Flagship',
    category: 'dining_retail',
    costM: 45,
    gdpBonusB: 4,
    happinessBonus: 4,
    defenseBonus: 0,
    tourismBonus: 3,
    supplyBonus: 1,
    resources: { grain: 4, consumerGoods: 4 },
    description: 'Player-favorite fried chicken chain boosting city happiness.',
  },
  {
    key: 'mcdonalds',
    label: "McDonald's Plaza",
    category: 'dining_retail',
    costM: 48,
    gdpBonusB: 5,
    happinessBonus: 4,
    defenseBonus: 0,
    tourismBonus: 3,
    supplyBonus: 1,
    resources: { grain: 5, consumerGoods: 4 },
    description: 'Iconic global dining franchise lifting retail demand.',
  },
  {
    key: 'mega_mall',
    label: 'Mega Shopping Mall',
    category: 'dining_retail',
    costM: 220,
    gdpBonusB: 24,
    happinessBonus: 7,
    defenseBonus: 0,
    tourismBonus: 12,
    supplyBonus: 4,
    resources: { steel: 12, consumerGoods: 14 },
    description: 'Multi-level luxury retail, cinema, and commercial anchor.',
  },
  {
    key: 'central_market',
    label: 'Central Trade Market',
    category: 'dining_retail',
    costM: 95,
    gdpBonusB: 12,
    happinessBonus: 4,
    defenseBonus: 0,
    tourismBonus: 5,
    supplyBonus: 6,
    resources: { steel: 5, grain: 6, consumerGoods: 6 },
    description: 'Vibrant wholesale district stabilizing local food & goods.',
  },
  {
    key: 'grand_tower',
    label: 'Grand Skyline Tower',
    category: 'landmark',
    costM: 580,
    gdpBonusB: 52,
    happinessBonus: 8,
    defenseBonus: 0,
    tourismBonus: 26,
    supplyBonus: 4,
    resources: { steel: 30, semiconductors: 10, rareEarths: 4 },
    description: 'World-famous supertall landmark defining the nation skyline.',
  },
  {
    key: 'suspension_bridge',
    label: 'Iconic Suspension Bridge',
    category: 'landmark',
    costM: 290,
    gdpBonusB: 24,
    happinessBonus: 5,
    defenseBonus: 0,
    tourismBonus: 14,
    supplyBonus: 10,
    resources: { steel: 24, consumerGoods: 4 },
    description: 'Engineering marvel connecting bayfront districts and freight.',
  },
  {
    key: 'opera_house',
    label: 'National Opera House',
    category: 'landmark',
    costM: 260,
    gdpBonusB: 18,
    happinessBonus: 9,
    defenseBonus: 0,
    tourismBonus: 20,
    supplyBonus: 0,
    resources: { steel: 12, consumerGoods: 10 },
    description: 'Signature cultural icon attracting global travelers.',
  },
  {
    key: 'royal_museum',
    label: 'World Heritage Museum',
    category: 'landmark',
    costM: 190,
    gdpBonusB: 14,
    happinessBonus: 6,
    defenseBonus: 0,
    tourismBonus: 16,
    supplyBonus: 0,
    resources: { steel: 8, consumerGoods: 8 },
    description: 'Showcases national history and elevates global prestige.',
  },
  {
    key: 'spaceport',
    label: 'Orbital Spaceport',
    category: 'landmark',
    costM: 920,
    gdpBonusB: 85,
    happinessBonus: 10,
    defenseBonus: 25,
    tourismBonus: 28,
    supplyBonus: 15,
    resources: { steel: 35, semiconductors: 22, rareEarths: 14, oil: 16 },
    description: 'Apex technological triumph granting global prestige and power.',
  },
  {
    key: 'solar_array',
    label: 'National Solar Grid',
    category: 'landmark',
    costM: 210,
    gdpBonusB: 20,
    happinessBonus: 5,
    defenseBonus: 0,
    tourismBonus: 4,
    supplyBonus: 12,
    resources: { semiconductors: 8, rareEarths: 6, steel: 8 },
    description: 'Stabilizes power output and cuts factory energy drag.',
  },
  {
    key: 'university',
    label: 'Global Research University',
    category: 'landmark',
    costM: 250,
    gdpBonusB: 26,
    happinessBonus: 8,
    defenseBonus: 4,
    tourismBonus: 10,
    supplyBonus: 8,
    resources: { steel: 10, semiconductors: 8, consumerGoods: 6 },
    description: 'Trains engineers, boosting tech output and chip production.',
  },
  {
    key: 'football_stadium',
    label: 'National Football Stadium',
    category: 'sports',
    costM: 320,
    gdpBonusB: 24,
    happinessBonus: 10,
    defenseBonus: 0,
    tourismBonus: 18,
    supplyBonus: 2,
    resources: { steel: 18, consumerGoods: 10 },
    description: '80,000-seat arena raising Football team rating & gate income.',
  },
  {
    key: 'cricket_stadium',
    label: 'International Cricket Ground',
    category: 'sports',
    costM: 290,
    gdpBonusB: 22,
    happinessBonus: 10,
    defenseBonus: 0,
    tourismBonus: 16,
    supplyBonus: 2,
    resources: { steel: 15, consumerGoods: 9 },
    description: 'Floodlit oval arena raising Cricket team rating & match revenue.',
  },
  {
    key: 'airbase',
    label: 'Strategic Airbase',
    category: 'defense',
    costM: 340,
    gdpBonusB: 12,
    happinessBonus: 0,
    defenseBonus: 45,
    tourismBonus: 0,
    supplyBonus: 6,
    resources: { steel: 18, oil: 12, semiconductors: 6 },
    description: 'Hardened runways supporting fighter jet squadrons.',
  },
  {
    key: 'naval_port',
    label: 'Deep-Water Naval Port',
    category: 'defense',
    costM: 410,
    gdpBonusB: 20,
    happinessBonus: 0,
    defenseBonus: 55,
    tourismBonus: 0,
    supplyBonus: 14,
    resources: { steel: 24, oil: 10, consumerGoods: 6 },
    description: 'Secures maritime trade routes and docks frigates & submarines.',
  },
  {
    key: 'missile_shield',
    label: 'Air Defense Dome',
    category: 'defense',
    costM: 380,
    gdpBonusB: 8,
    happinessBonus: 4,
    defenseBonus: 65,
    tourismBonus: 0,
    supplyBonus: 0,
    resources: { steel: 14, semiconductors: 14, rareEarths: 8 },
    description: 'Integrated radar and interceptor shield protecting the city.',
  },
  {
    key: 'munitions_plant',
    label: 'Defense Industrial Plant',
    category: 'defense',
    costM: 280,
    gdpBonusB: 22,
    happinessBonus: -2,
    defenseBonus: 30,
    tourismBonus: 0,
    supplyBonus: 12,
    resources: { steel: 20, rareEarths: 6, oil: 8 },
    description: 'Expands domestic arms production and supply chain capacity.',
  },
];

export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map((b) => [b.key, b])) as Record<
  BuildingDef['key'],
  BuildingDef
>;

export const VILLA_TIERS: VillaTierDef[] = [
  { level: 1, label: 'Standard Villa', upgradeCostK: 0, incomePerTickK: 15, prestige: 10 },
  { level: 2, label: 'Courtyard Residence', upgradeCostK: 180, incomePerTickK: 38, prestige: 28 },
  { level: 3, label: 'Coastal Estate', upgradeCostK: 420, incomePerTickK: 85, prestige: 65 },
  { level: 4, label: 'Sovereign Palace', upgradeCostK: 950, incomePerTickK: 180, prestige: 140 },
];

export const VILLA_CLAIM_COST_K = 120;

export const CAREER_TRACKS: Record<
  CareerTrackId,
  { label: string; summary: string; ranks: CareerRankDef[] }
> = {
  military: {
    label: 'Military Service',
    summary: 'Rise from Recruit to Field Marshal, unlocking defense leadership.',
    ranks: [
      { rank: 1, title: 'Recruit', xpRequired: 0, salaryK: 45, powerBonus: 2 },
      { rank: 2, title: 'Corporal', xpRequired: 100, salaryK: 75, powerBonus: 5 },
      { rank: 3, title: 'Sergeant', xpRequired: 240, salaryK: 110, powerBonus: 9 },
      { rank: 4, title: 'Lieutenant', xpRequired: 420, salaryK: 155, powerBonus: 14 },
      { rank: 5, title: 'Captain', xpRequired: 660, salaryK: 210, powerBonus: 22 },
      { rank: 6, title: 'Colonel', xpRequired: 980, salaryK: 290, powerBonus: 34 },
      { rank: 7, title: 'General', xpRequired: 1400, salaryK: 410, powerBonus: 50 },
      { rank: 8, title: 'Field Marshal', xpRequired: 1950, salaryK: 580, powerBonus: 75 },
    ],
  },
  civil: {
    label: 'Civil & Economy',
    summary: 'Lead airports, malls, trade corridors, and national finance.',
    ranks: [
      { rank: 1, title: 'Trade Apprentice', xpRequired: 0, salaryK: 50, powerBonus: 1 },
      { rank: 2, title: 'Customs Officer', xpRequired: 100, salaryK: 85, powerBonus: 3 },
      { rank: 3, title: 'Franchise Director', xpRequired: 240, salaryK: 130, powerBonus: 6 },
      { rank: 4, title: 'Airport Chief', xpRequired: 420, salaryK: 195, powerBonus: 10 },
      { rank: 5, title: 'Supply Chain Head', xpRequired: 660, salaryK: 270, powerBonus: 16 },
      { rank: 6, title: 'Central Banker', xpRequired: 980, salaryK: 390, powerBonus: 25 },
    ],
  },
  sports: {
    label: 'Football & Cricket',
    summary: 'Represent your country on the pitch and manage national stadiums.',
    ranks: [
      { rank: 1, title: 'Academy Prospect', xpRequired: 0, salaryK: 45, powerBonus: 1 },
      { rank: 2, title: 'Domestic Starter', xpRequired: 100, salaryK: 90, powerBonus: 3 },
      { rank: 3, title: 'National Squad', xpRequired: 240, salaryK: 145, powerBonus: 7 },
      { rank: 4, title: 'Star International', xpRequired: 420, salaryK: 230, powerBonus: 12 },
      { rank: 5, title: 'National Captain', xpRequired: 660, salaryK: 330, powerBonus: 18 },
      { rank: 6, title: 'World Legend', xpRequired: 980, salaryK: 460, powerBonus: 28 },
    ],
  },
  politics: {
    label: 'State Politics',
    summary: 'Build voter support to win Prime Minister and President elections.',
    ranks: [
      { rank: 1, title: 'Civic Delegate', xpRequired: 0, salaryK: 48, powerBonus: 2 },
      { rank: 2, title: 'District Mayor', xpRequired: 100, salaryK: 85, powerBonus: 5 },
      { rank: 3, title: 'Senator', xpRequired: 240, salaryK: 135, powerBonus: 9 },
      { rank: 4, title: 'Cabinet Minister', xpRequired: 420, salaryK: 205, powerBonus: 16 },
      { rank: 5, title: 'Deputy Premier', xpRequired: 660, salaryK: 300, powerBonus: 24 },
      { rank: 6, title: 'Head of State', xpRequired: 980, salaryK: 440, powerBonus: 38 },
    ],
  },
};

export function getRankForXp(track: CareerTrackId, xp: number): CareerRankDef {
  const ranks = CAREER_TRACKS[track].ranks;
  let current = ranks[0];
  for (const r of ranks) {
    if (xp >= r.xpRequired) current = r;
  }
  return current;
}

export function getMilitaryPower(military: Record<MilitaryUnitDef['key'], number>): number {
  let total = 0;
  for (const u of MILITARY_UNITS) {
    total += (military[u.key] ?? 0) * u.power;
  }
  return total;
}

export function computeCountryPower(country: {
  gdpB: number;
  military: Record<MilitaryUnitDef['key'], number>;
  cityBuildings: Record<string, { key: BuildingDef['key'] }[]>;
  claimedVillaCount: number;
  football: { rating: number; wins: number };
  cricket: { rating: number; wins: number };
}): number {
  const milPower = getMilitaryPower(country.military);
  let infraScore = 0;
  for (const list of Object.values(country.cityBuildings)) {
    for (const b of list) {
      const def = BUILDING_MAP[b.key];
      if (def) infraScore += def.gdpBonusB * 0.8 + def.defenseBonus * 1.1 + def.tourismBonus * 0.9;
    }
  }
  const sportsScore =
    country.football.rating * 2 + country.cricket.rating * 2 + (country.football.wins + country.cricket.wins) * 8;
  return Math.round(
    country.gdpB * 0.18 + milPower * 0.55 + infraScore + country.claimedVillaCount * 15 + sportsScore * 0.4
  );
}
