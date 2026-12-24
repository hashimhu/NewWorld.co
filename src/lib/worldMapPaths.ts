// Equirectangular / Natural-feel projection helpers for the interactive 1000x500 SVG world atlas
export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 500;

export function projectLatLon(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * MAP_WIDTH;
  // Slightly compress extreme polar latitudes for balanced visual atlas framing
  const clampedLat = Math.max(-62, Math.min(76, lat));
  const y = ((82 - clampedLat) / 148) * MAP_HEIGHT;
  return { x, y };
}

// Simplified, handsome atlas continent silhouettes (designed cleanly for the 1000x500 viewBox)
export const CONTINENT_PATHS: { id: string; label: string; d: string }[] = [
  {
    id: 'north_america',
    label: 'North America',
    d: 'M72,92 L120,66 L195,58 L272,62 L308,88 L302,118 L278,136 L286,158 L266,184 L240,210 L214,230 L226,258 L244,274 L232,282 L202,262 L176,238 L152,208 L138,184 L120,164 L106,138 L82,126 Z',
  },
  {
    id: 'greenland',
    label: 'Greenland',
    d: 'M324,38 L374,32 L404,48 L390,78 L354,90 L330,72 Z',
  },
  {
    id: 'south_america',
    label: 'South America',
    d: 'M242,276 L278,272 L316,294 L348,320 L358,348 L342,386 L316,422 L292,456 L272,470 L264,442 L268,402 L252,358 L236,320 Z',
  },
  {
    id: 'europe',
    label: 'Europe',
    d: 'M454,108 L482,80 L526,64 L574,70 L590,104 L578,134 L556,152 L536,160 L516,158 L498,170 L476,166 L456,150 L446,130 Z',
  },
  {
    id: 'uk_ireland',
    label: 'British Isles',
    d: 'M442,102 L456,96 L462,118 L448,128 L438,118 Z',
  },
  {
    id: 'africa',
    label: 'Africa',
    d: 'M456,184 L518,176 L562,188 L586,216 L612,248 L602,286 L588,334 L568,386 L546,418 L518,414 L498,376 L486,326 L462,290 L442,254 L444,216 Z',
  },
  {
    id: 'madagascar',
    label: 'Madagascar',
    d: 'M616,348 L628,346 L630,382 L616,388 L610,368 Z',
  },
  {
    id: 'asia',
    label: 'Asia',
    d: 'M576,72 L646,58 L742,58 L838,70 L896,94 L876,136 L838,164 L824,202 L808,236 L782,258 L758,284 L742,262 L716,258 L694,282 L674,258 L646,238 L614,228 L584,214 L568,184 L564,148 L576,118 Z',
  },
  {
    id: 'arabia',
    label: 'Arabian Peninsula',
    d: 'M582,198 L618,196 L646,220 L632,250 L602,252 L584,228 Z',
  },
  {
    id: 'japan',
    label: 'Japan',
    d: 'M868,144 L882,148 L874,176 L856,188 L850,174 Z',
  },
  {
    id: 'indonesia',
    label: 'Maritime SE Asia',
    d: 'M766,294 L806,298 L848,308 L842,322 L798,314 L760,308 Z',
  },
  {
    id: 'philippines',
    label: 'Philippines',
    d: 'M828,242 L840,248 L838,278 L826,274 Z',
  },
  {
    id: 'australia',
    label: 'Australia',
    d: 'M802,356 L868,348 L912,374 L908,424 L868,448 L818,440 L792,414 L792,382 Z',
  },
  {
    id: 'new_zealand',
    label: 'New Zealand',
    d: 'M938,428 L954,424 L956,456 L936,466 L930,448 Z',
  },
];

export function buildArcPath(
  from: { x: number; y: number },
  to: { x: number; y: number }
): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const lift = Math.min(72, dist * 0.22);
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${(my - lift).toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}
