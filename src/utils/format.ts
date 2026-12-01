// Exact mapping synced with the `states` table in Supabase (`state_no` -> `state_name`),
// with fallback codes if new states are registered.
const DB_STATE_MAP: Record<string, string> = {
  '19': 'Maharashtra',
  '20': 'Karnataka',
  '21': 'Gujarat',
  '22': 'Goa',
  // Additional standard 2-letter / numeric fallbacks
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '18': 'Assam',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  MH: 'Maharashtra',
  KA: 'Karnataka',
  GJ: 'Gujarat',
  GA: 'Goa',
  DL: 'Delhi',
  TN: 'Tamil Nadu',
  UP: 'Uttar Pradesh',
  WB: 'West Bengal',
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function registerDynamicStates(rows: { state_no: string | number; state_name: string }[]): void {
  for (const r of rows) {
    const key = String(r.state_no).trim().padStart(2, '0')
    if (key && r.state_name) {
      DB_STATE_MAP[key] = toTitleCase(r.state_name.trim())
    }
  }
}

export function extractStatePrefixFromId(id: string | null | undefined): string | null {
  if (!id) return null
  const clean = id.trim().toUpperCase()
  if (clean.length >= 2 && /^\d{2}/.test(clean)) {
    return clean.slice(0, 2)
  }
  return null
}

export function resolveJurisdictionCode(
  tenderOrGstinId?: string | null,
  fallbackStateCode?: string | null
): string {
  const fromPrefix = extractStatePrefixFromId(tenderOrGstinId)
  if (fromPrefix) return fromPrefix
  if (!fallbackStateCode) return ''
  const clean = fallbackStateCode.trim().toUpperCase()
  return /^\d$/.test(clean) ? `0${clean}` : clean
}

export function formatStateName(code: string | null | undefined): string {
  if (!code) return '—'
  const clean = code.trim().toUpperCase()
  const padded = /^\d$/.test(clean) ? `0${clean}` : clean
  return DB_STATE_MAP[padded] ?? clean
}

export function formatStateWithCode(code: string | null | undefined): string {
  if (!code) return '—'
  const clean = code.trim().toUpperCase()
  const padded = /^\d$/.test(clean) ? `0${clean}` : clean
  const name = DB_STATE_MAP[padded]
  return name ? `${name} (${padded})` : clean
}

export function formatTenderJurisdiction(
  tenderId: string | null | undefined,
  fallbackStateCode?: string | null,
  withCode = false
): string {
  const code = resolveJurisdictionCode(tenderId, fallbackStateCode)
  if (!code) return '—'
  return withCode ? formatStateWithCode(code) : formatStateName(code)
}

export function formatDateTime(raw: string | null | undefined): string {
  if (!raw) return '—'
  const iso = raw.includes('T') ? raw : raw.replace(' ', 'T')
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return raw.slice(0, 19)
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

export function formatDateOnly(raw: string | null | undefined): string {
  if (!raw) return '—'
  const iso = raw.includes('T') ? raw : raw.replace(' ', 'T')
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10)
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

export function formatCrore(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '—'
  const n = typeof val === 'number' ? val : Number(val)
  if (Number.isNaN(n)) return String(val)
  return `₹ ${n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Cr`
}

export function isValidGstinFormat(raw: string): boolean {
  const clean = raw.trim().toUpperCase()
  return /^[0-9]{2}[A-Z0-9]{8,13}$/.test(clean)
}
