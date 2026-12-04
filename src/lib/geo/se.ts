/**
 * Sverige i siffror: en förenklad kontur, orterna med riktnummer och en enkel
 * projektion. Allt är rena data och funktioner, utan beroenden, så att kartan
 * kan ritas på servern och samma tabell användas var som helst.
 */

export interface City {
  name: string
  lat: number
  lon: number
  /** Riktnummer utan inledande nolla. */
  codes: string[]
}

export const CITIES: City[] = [
  { name: 'Stockholm', lat: 59.33, lon: 18.07, codes: ['8'] },
  { name: 'Göteborg', lat: 57.71, lon: 11.97, codes: ['31'] },
  { name: 'Malmö', lat: 55.6, lon: 13.0, codes: ['40'] },
  { name: 'Lund', lat: 55.7, lon: 13.19, codes: ['46'] },
  { name: 'Helsingborg', lat: 56.05, lon: 12.69, codes: ['42'] },
  { name: 'Uppsala', lat: 59.86, lon: 17.64, codes: ['18'] },
  { name: 'Linköping', lat: 58.41, lon: 15.62, codes: ['13'] },
  { name: 'Norrköping', lat: 58.59, lon: 16.18, codes: ['11'] },
  { name: 'Örebro', lat: 59.27, lon: 15.21, codes: ['19'] },
  { name: 'Västerås', lat: 59.61, lon: 16.55, codes: ['21'] },
  { name: 'Eskilstuna', lat: 59.37, lon: 16.51, codes: ['16'] },
  { name: 'Halmstad', lat: 56.67, lon: 12.86, codes: ['35'] },
  { name: 'Jönköping', lat: 57.78, lon: 14.16, codes: ['36'] },
  { name: 'Karlstad', lat: 59.4, lon: 13.5, codes: ['54'] },
  { name: 'Sundsvall', lat: 62.39, lon: 17.31, codes: ['60'] },
  { name: 'Umeå', lat: 63.83, lon: 20.26, codes: ['90'] },
  { name: 'Luleå', lat: 65.58, lon: 22.15, codes: ['920'] },
  { name: 'Falun', lat: 60.61, lon: 15.63, codes: ['23'] },
  { name: 'Gävle', lat: 60.67, lon: 17.14, codes: ['26'] },
  { name: 'Kalmar', lat: 56.66, lon: 16.36, codes: ['480'] },
  { name: 'Växjö', lat: 56.88, lon: 14.81, codes: ['470'] },
  { name: 'Borås', lat: 57.72, lon: 12.94, codes: ['33'] },
  { name: 'Östersund', lat: 63.18, lon: 14.64, codes: ['63'] },
  { name: 'Kiruna', lat: 67.86, lon: 20.23, codes: ['980'] },
  { name: 'Visby', lat: 57.64, lon: 18.3, codes: ['498'] },
  { name: 'Karlskrona', lat: 56.16, lon: 15.59, codes: ['455'] },
  { name: 'Kristianstad', lat: 56.03, lon: 14.16, codes: ['44'] },
  { name: 'Nyköping', lat: 58.75, lon: 17.01, codes: ['155'] },
  { name: 'Trollhättan', lat: 58.28, lon: 12.29, codes: ['520'] },
  { name: 'Skövde', lat: 58.39, lon: 13.85, codes: ['500'] },
  { name: 'Skellefteå', lat: 64.75, lon: 20.95, codes: ['910'] },
  { name: 'Piteå', lat: 65.32, lon: 21.48, codes: ['911'] },
  { name: 'Örnsköldsvik', lat: 63.29, lon: 18.72, codes: ['660'] },
  { name: 'Härnösand', lat: 62.63, lon: 17.94, codes: ['611'] },
  { name: 'Hudiksvall', lat: 61.73, lon: 17.1, codes: ['650'] },
  { name: 'Varberg', lat: 57.11, lon: 12.25, codes: ['340'] },
  { name: 'Kungsbacka', lat: 57.49, lon: 12.08, codes: ['300'] },
  { name: 'Uddevalla', lat: 58.35, lon: 11.94, codes: ['522'] },
  { name: 'Ängelholm', lat: 56.24, lon: 12.86, codes: ['431'] },
  { name: 'Ystad', lat: 55.43, lon: 13.82, codes: ['411'] },
  { name: 'Trelleborg', lat: 55.38, lon: 13.16, codes: ['410'] },
]

const BY_NAME = new Map(CITIES.map((c) => [c.name.toLowerCase(), c]))
export const cityByName = (name: string) => BY_NAME.get(name.toLowerCase()) ?? null

// Kranskommuner och stadsdelar som räknas till närmaste stad på kartan.
const ALIASES: Record<string, string> = {
  solna: 'Stockholm',
  sundbyberg: 'Stockholm',
  nacka: 'Stockholm',
  täby: 'Stockholm',
  sollentuna: 'Stockholm',
  huddinge: 'Stockholm',
  lidingö: 'Stockholm',
  danderyd: 'Stockholm',
  järfälla: 'Stockholm',
  haninge: 'Stockholm',
  södertälje: 'Stockholm',
  kista: 'Stockholm',
  mölndal: 'Göteborg',
  partille: 'Göteborg',
  kungälv: 'Göteborg',
  hisingen: 'Göteborg',
  lerum: 'Göteborg',
  burlöv: 'Malmö',
  lomma: 'Malmö',
  staffanstorp: 'Malmö',
  vellinge: 'Malmö',
  enköping: 'Västerås',
  märsta: 'Uppsala',
  gothenburg: 'Göteborg',
  goteborg: 'Göteborg',
  malmo: 'Malmö',
}

// Längsta riktnumret först, så att 920 (Luleå) inte tas för något kortare.
const CODES = CITIES.flatMap((c) => c.codes.map((code) => [code, c] as const)).sort((a, b) => b[0].length - a[0].length)

/** Orten ur riktnumret. Mobilnummer och rikstäckande nummer säger ingenting om orten. */
export function cityFromPhone(phone: string | null | undefined): City | null {
  if (!phone) return null
  let digits = phone.replace(/\D/g, '')
  if (phone.trim().startsWith('+') || digits.startsWith('00')) {
    digits = digits.replace(/^00/, '')
    if (!digits.startsWith('46')) return null
    digits = digits.slice(2)
  }
  digits = digits.replace(/^0+/, '')
  if (digits.length < 6 || /^7/.test(digits)) return null
  return CODES.find(([code]) => digits.startsWith(code))?.[1] ?? null
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NAMES = [...CITIES.map((c) => c.name), ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length)
// Hela ord, med genitiv-s: "Göteborgs Bygg" räknas, "Lundgrens" gör det inte.
const WORD = new RegExp(`(^|[^\\p{L}])(${NAMES.map(escape).join('|')})s?(?![\\p{L}])`, 'iu')

/** En ort som nämns i en text, till exempel i bolagsnamnet. */
export function cityFromText(...texts: (string | null | undefined)[]): City | null {
  for (const t of texts) {
    const m = t ? WORD.exec(t) : null
    if (!m) continue
    const hit = m[2].toLowerCase()
    return cityByName(ALIASES[hit] ?? hit)
  }
  return null
}

export interface Region {
  name: string
  lat: number
  lon: number
  /** Ungefärlig radie i grader latitud. */
  r: number
}

// Landskap, län och vardagliga områden, som de skrivs i profilens säljområden.
const REGIONS: Record<string, Region> = {
  stockholm: { name: 'Stockholm', lat: 59.35, lon: 18.05, r: 0.55 },
  storstockholm: { name: 'Stockholm', lat: 59.35, lon: 18.05, r: 0.55 },
  'stockholms län': { name: 'Stockholm', lat: 59.4, lon: 18.2, r: 0.7 },
  uppland: { name: 'Uppland', lat: 60.0, lon: 17.6, r: 0.7 },
  mälardalen: { name: 'Mälardalen', lat: 59.45, lon: 16.6, r: 1.0 },
  södermanland: { name: 'Södermanland', lat: 59.05, lon: 16.7, r: 0.6 },
  östergötland: { name: 'Östergötland', lat: 58.4, lon: 15.7, r: 0.7 },
  västsverige: { name: 'Västsverige', lat: 58.0, lon: 12.6, r: 1.1 },
  'västra götaland': { name: 'Västra Götaland', lat: 58.1, lon: 12.9, r: 1.0 },
  göteborg: { name: 'Göteborg', lat: 57.71, lon: 12.0, r: 0.5 },
  halland: { name: 'Halland', lat: 56.9, lon: 12.7, r: 0.6 },
  skåne: { name: 'Skåne', lat: 55.85, lon: 13.5, r: 0.7 },
  öresund: { name: 'Öresund', lat: 55.75, lon: 12.95, r: 0.5 },
  öresundsregionen: { name: 'Öresund', lat: 55.75, lon: 12.95, r: 0.5 },
  sydsverige: { name: 'Sydsverige', lat: 56.2, lon: 14.0, r: 1.1 },
  småland: { name: 'Småland', lat: 57.1, lon: 14.9, r: 1.0 },
  blekinge: { name: 'Blekinge', lat: 56.25, lon: 15.2, r: 0.4 },
  gotland: { name: 'Gotland', lat: 57.5, lon: 18.55, r: 0.6 },
  värmland: { name: 'Värmland', lat: 59.8, lon: 13.2, r: 0.9 },
  dalarna: { name: 'Dalarna', lat: 61.0, lon: 14.6, r: 1.0 },
  gästrikland: { name: 'Gästrikland', lat: 60.6, lon: 16.8, r: 0.5 },
  hälsingland: { name: 'Hälsingland', lat: 61.6, lon: 16.5, r: 0.7 },
  norrland: { name: 'Norrland', lat: 65.0, lon: 18.5, r: 3.0 },
  norrbotten: { name: 'Norrbotten', lat: 66.8, lon: 20.5, r: 1.8 },
  västerbotten: { name: 'Västerbotten', lat: 64.6, lon: 18.5, r: 1.3 },
  jämtland: { name: 'Jämtland', lat: 63.2, lon: 14.3, r: 1.0 },
  västernorrland: { name: 'Västernorrland', lat: 63.0, lon: 17.5, r: 0.9 },
  medelpad: { name: 'Medelpad', lat: 62.4, lon: 16.6, r: 0.6 },
  ångermanland: { name: 'Ångermanland', lat: 63.3, lon: 17.8, r: 0.7 },
}

/** Ett säljområde ur profilen, som ett område på kartan. "Sverige" och okända namn ger inget. */
export function regionFromName(name: string): Region | null {
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ')
  if (REGIONS[key]) return REGIONS[key]
  const city = cityByName(ALIASES[key] ?? key)
  return city ? { name: city.name, lat: city.lat, lon: city.lon, r: 0.35 } : null
}

/*
 * Konturen, ungefärlig men igenkännbar: fastlandet medurs från Treriksröset,
 * längs Torne älv, Bottenviken, Östersjökusten, Skåne, Västkusten och fjällen.
 * Gotland och Öland som egna öar. Punkterna är [latitud, longitud].
 */
export const MAINLAND: [number, number][] = [
  [69.06, 20.55], [68.8, 21.4], [68.44, 22.48], [68.2, 23.15], [67.95, 23.65], [67.45, 23.75],
  [67.1, 23.6], [66.8, 23.9], [66.45, 23.67], [66.15, 23.9], [65.83, 24.15], [65.8, 23.5],
  [65.72, 22.7], [65.55, 22.3], [65.35, 21.7], [65.15, 21.55], [64.9, 21.3], [64.68, 21.3],
  [64.48, 21.58], [64.2, 21.0], [63.98, 20.9], [63.72, 20.4], [63.55, 19.7], [63.3, 19.0],
  [63.05, 18.6], [62.85, 18.4], [62.6, 17.98], [62.4, 17.5], [62.05, 17.45], [61.73, 17.18],
  [61.3, 17.15], [60.95, 17.25], [60.7, 17.3], [60.55, 17.7], [60.34, 18.44], [60.1, 18.8],
  [59.9, 19.0], [59.72, 19.07], [59.5, 18.95], [59.3, 19.0], [59.1, 18.35], [58.9, 17.95],
  [58.67, 17.1], [58.4, 16.85], [58.1, 16.75], [57.76, 16.65], [57.5, 16.6], [57.26, 16.45],
  [56.95, 16.4], [56.66, 16.36], [56.4, 16.05], [56.16, 15.85], [56.15, 15.4], [56.08, 14.95],
  [56.03, 14.65], [55.93, 14.3], [55.72, 14.25], [55.56, 14.36], [55.38, 14.19], [55.43, 13.82],
  [55.34, 13.36], [55.37, 13.15], [55.4, 12.82], [55.6, 12.98], [55.87, 12.83], [56.05, 12.69],
  [56.3, 12.45], [56.27, 12.85], [56.43, 12.82], [56.67, 12.85], [56.9, 12.5], [57.1, 12.24],
  [57.48, 12.07], [57.7, 11.85], [57.89, 11.58], [58.1, 11.6], [58.27, 11.43], [58.36, 11.22],
  [58.65, 11.2], [58.94, 11.17], [59.1, 11.27], [59.5, 11.84], [59.85, 11.95], [60.1, 12.5],
  [60.45, 12.6], [60.9, 12.25], [61.3, 12.6], [61.7, 12.5], [62.05, 12.15], [62.3, 12.25],
  [62.9, 12.1], [63.3, 12.1], [63.65, 12.6], [64.05, 13.9], [64.5, 14.1], [65.1, 14.4],
  [65.7, 14.55], [66.1, 15.4], [66.6, 15.6], [67.1, 16.4], [67.5, 16.15], [67.9, 17.3],
  [68.1, 18.0], [68.43, 18.13], [68.55, 19.0], [68.4, 19.9], [68.6, 20.2],
]

export const GOTLAND: [number, number][] = [
  [57.93, 19.2], [57.8, 18.95], [57.6, 18.82], [57.38, 18.75], [57.12, 18.42], [56.92, 18.14],
  [57.12, 18.12], [57.4, 18.12], [57.64, 18.3], [57.82, 18.7],
]

export const OLAND: [number, number][] = [
  [57.36, 17.08], [57.0, 16.95], [56.6, 16.68], [56.2, 16.43], [56.42, 16.42], [56.8, 16.62], [57.15, 16.85],
]

// Projektionen: platt (ekvirektangulär) med longituden krympt med cos(62°), mitten av landet.
const LAT_MAX = 69.2
const LON_MIN = 10.9
const K = Math.cos((62 * Math.PI) / 180)
export const SCALE = 40
export const PAD_X = 54
export const PAD_Y = 20
export const MAP_W = Math.round((24.4 - LON_MIN) * K * SCALE + PAD_X * 2)
export const MAP_H = Math.round((LAT_MAX - 55.2) * SCALE + PAD_Y * 2)

export function project(lat: number, lon: number): [number, number] {
  return [PAD_X + (lon - LON_MIN) * K * SCALE, PAD_Y + (LAT_MAX - lat) * SCALE]
}

/** Polygonen som en SVG-bana. */
export function pathOf(points: [number, number][]) {
  return (
    points
      .map(([lat, lon], i) => {
        const [x, y] = project(lat, lon)
        return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(' ') + ' Z'
  )
}
