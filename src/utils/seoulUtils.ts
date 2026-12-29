import type {
  AccessType,
  LatLng,
  ReportStatus,
  RestroomCategory,
  RestroomItem,
  StatusReportItem,
  SubwayGateType,
} from '../types';

export const SEOUL_DEFAULT_CENTER: LatLng = { lat: 37.5665, lng: 126.978 };

export const SEOUL_QUICK_HUBS: { label: string; query: string; center: LatLng }[] = [
  { label: '시청·명동', query: '서울 시청 명동 공중화장실 개방화장실', center: { lat: 37.5665, lng: 126.978 } },
  { label: '강남역', query: '강남역 공중화장실 개방화장실', center: { lat: 37.4979, lng: 127.0276 } },
  { label: '홍대입구', query: '홍대입구역 공중화장실 개방화장실', center: { lat: 37.5572, lng: 126.9245 } },
  { label: '여의도', query: '여의도 공중화장실 개방화장실', center: { lat: 37.5219, lng: 126.9245 } },
  { label: '잠실', query: '잠실역 공중화장실 개방화장실', center: { lat: 37.5133, lng: 127.1001 } },
  { label: '성수·건대', query: '성수역 건대입구 공중화장실 개방화장실', center: { lat: 37.5445, lng: 127.056 } },
];

export function getKstHour(): number {
  const now = new Date();
  const kstStr = now.toLocaleString('en-US', { timeZone: 'Asia/Seoul', hour12: false, hour: '2-digit' });
  const parsed = Number.parseInt(kstStr, 10);
  return Number.isFinite(parsed) ? parsed % 24 : now.getHours();
}

export function isRestroomOpenNow(item: RestroomItem, recentReports?: StatusReportItem[]): boolean {
  // Check if latest status report in the last 3 hours says closed_broken
  if (recentReports && recentReports.length > 0) {
    const latest = recentReports[0];
    const ageMs = Date.now() - Date.parse(latest.createdAt);
    if (ageMs < 3 * 60 * 60 * 1000) {
      if (latest.status === 'closed_broken') return false;
      if (latest.status === 'open_verified') return true;
    }
  }
  if (item.is24Hours) return true;
  if (typeof item.openNowOverride === 'boolean') return item.openNowOverride;
  const h = getKstHour();
  if (item.openHour <= item.closeHour) {
    return h >= item.openHour && h < item.closeHour;
  }
  return h >= item.openHour || h < item.closeHour;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * sinLng * sinLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

export function estimateWalkMinutes(meters: number): number {
  return Math.max(1, Math.ceil(meters / 67));
}

export function buildNavLinks(item: { name: string; lat: number; lng: number; googleMapsUri?: string }) {
  const encodedName = encodeURIComponent(item.name);
  return {
    kakao: `https://map.kakao.com/link/to/${encodedName},${item.lat},${item.lng}`,
    naver: `https://map.naver.com/v5/search/${encodedName}?c=${item.lng},${item.lat},17,0,0,0,dh`,
    google:
      item.googleMapsUri ||
      `https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}&travelmode=walking`,
  };
}

export function extractSeoulDistrict(address: string): string {
  const m = address.match(/([가-힣]{1,4}구)/);
  return m ? m[1] : '서울시';
}

export function containsRawDoorCode(text: string): boolean {
  // Block obvious door-lock PIN patterns like 1234*, #1234, 비번 1234, 비밀번호: 0000
  return /(비번|비밀번호|도어락|열쇠번호|pin|code)\s*[:：=]?\s*[#*]?[0-9]{3,8}[#*]?/i.test(text) ||
    /[*#][0-9]{3,8}|[0-9]{4,8}[*#]/.test(text);
}

export const CATEGORY_META: Record<RestroomCategory, { label: string; color: string }> = {
  public: { label: '공중·개방', color: '#059669' },
  subway: { label: '지하철역', color: '#2563eb' },
  building: { label: '건물·상가', color: '#7c3aed' },
  park: { label: '공원·광장', color: '#16a34a' },
};

export const ACCESS_TYPE_LABEL: Record<AccessType, string> = {
  free: '자유 출입 (비밀번호 없음)',
  key_or_code: '비밀번호·열쇠 필요',
  ask_staff: '영수증 표기 · 카운터 문의',
};

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  open_verified: {
    label: '방금 이용함 · 열림',
    shortLabel: '이용 확인',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  clean: {
    label: '깨끗하고 쾌적함',
    shortLabel: '깨끗함',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  },
  no_paper: {
    label: '휴지 없음',
    shortLabel: '휴지 없음',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  closed_broken: {
    label: '문 닫힘 · 고장',
    shortLabel: '닫힘/고장',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  },
};

export function inferCategoryFromPlace(name: string, types: string[] = []): RestroomCategory {
  if (name.includes('역') || types.includes('subway_station') || types.includes('transit_station')) {
    return 'subway';
  }
  if (name.includes('공원') || name.includes('한강') || types.includes('park')) {
    return 'park';
  }
  if (name.includes('공중화장실') || name.includes('개방화장실')) {
    return 'public';
  }
  return 'building';
}

export function mapGooglePlaceToRestroom(p: {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  accessibilityOptions?: { wheelchairAccessibleRestroom?: boolean; wheelchairAccessibleEntrance?: boolean };
  types?: string[];
  googleMapsUri?: string;
}): RestroomItem | null {
  if (!p.location) return null;
  const name = p.displayName?.text || '공중화장실';
  const address = p.formattedAddress || '서울특별시';
  const category = inferCategoryFromPlace(name, p.types);
  const desc = p.currentOpeningHours?.weekdayDescriptions?.[0] || p.regularOpeningHours?.weekdayDescriptions?.[0] || '';
  const is24Hours = /24시간|24 hours|상시/i.test(desc) || category === 'public' && /24/.test(name);
  const openNowOverride =
    typeof p.currentOpeningHours?.openNow === 'boolean'
      ? p.currentOpeningHours.openNow
      : typeof p.regularOpeningHours?.openNow === 'boolean'
        ? p.regularOpeningHours.openNow
        : null;

  return {
    id: `gplace_${p.id}`,
    name,
    address,
    district: extractSeoulDistrict(address),
    lat: p.location.latitude,
    lng: p.location.longitude,
    category,
    subwayGateType: category === 'subway' ? 'outside' : 'none',
    is24Hours,
    openingHoursText: is24Hours ? '24시간 상시 개방' : desc || '운영시간 현장 확인',
    openHour: is24Hours ? 0 : 6,
    closeHour: is24Hours ? 24 : 23,
    openNowOverride,
    accessType: 'free',
    accessTip: category === 'subway' ? '지하철역 화장실 (출구/대합실 안내표지 확인)' : '개방 화장실',
    isGenderSeparated: true,
    isWheelchairAccessible: Boolean(
      p.accessibilityOptions?.wheelchairAccessibleRestroom ||
        p.accessibilityOptions?.wheelchairAccessibleEntrance
    ),
    hasDiaperTable: false,
    source: 'places',
    googleMapsUri: p.googleMapsUri,
  };
}

export interface ParsedSeoulImportRecord {
  name: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  category: RestroomCategory;
  subwayGateType: SubwayGateType;
  is24Hours: boolean;
  openingHoursText: string;
  openHour: number;
  closeHour: number;
  accessType: AccessType;
  accessTip: string;
  isGenderSeparated: boolean;
  isWheelchairAccessible: boolean;
  hasDiaperTable: boolean;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseHoursText(raw: string): { is24Hours: boolean; openHour: number; closeHour: number; text: string } {
  const text = (raw || '').trim();
  if (!text || /상시|24시간|00:00\s*[~-]\s*24:00/i.test(text)) {
    return { is24Hours: true, openHour: 0, closeHour: 24, text: text || '24시간 상시 개방' };
  }
  const m = text.match(/(\d{1,2})[:시]\d{0,2}\s*[~-]\s*(\d{1,2})[:시]?/);
  if (m) {
    const openHour = Math.min(23, Math.max(0, Number(m[1])));
    const closeHour = Math.min(24, Math.max(1, Number(m[2])));
    return { is24Hours: openHour === 0 && closeHour === 24, openHour, closeHour, text };
  }
  return { is24Hours: false, openHour: 9, closeHour: 22, text };
}

export function parseSeoulPublicDataText(rawText: string): ParsedSeoulImportRecord[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  let rows: Record<string, string>[] = [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : parsed.DATA || parsed.records || parsed.items || [];
    if (Array.isArray(arr)) {
      rows = arr.map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [String(k).trim(), String(v ?? '').trim()]))
      );
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? '';
      });
      rows.push(obj);
    }
  }

  const pick = (row: Record<string, string>, keys: string[]) => {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== '') return row[k];
    }
    return '';
  };

  const results: ParsedSeoulImportRecord[] = [];
  for (const row of rows) {
    const name = pick(row, ['화장실명', '건물명', 'CONTS_NAME', 'FNAME', 'name']).slice(0, 120);
    const address = pick(row, [
      '소재지도로명주소',
      '도로명주소',
      '소재지지번주소',
      '지번주소',
      'ADDR_NEW',
      'ADDR_OLD',
      'address',
    ]).slice(0, 200);
    const lat = Number(pick(row, ['WGS84위도', '위도', 'Y_WGS84', 'LAT', 'lat', 'Y좌표']));
    const lng = Number(pick(row, ['WGS84경도', '경도', 'X_WGS84', 'LNG', 'lng', 'X좌표']));

    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    // Filter strictly to Seoul bounding box
    if (lat < 37.4 || lat > 37.72 || lng < 126.75 || lng > 127.2) continue;

    const hours = parseHoursText(pick(row, ['개방시간', '개방시간상세', 'OPEN_TIME', 'openingHoursText']));
    const typeStr = pick(row, ['구분', '유형', 'ANAME', 'category']);
    const category: RestroomCategory = /지하철|역사/.test(name + typeStr)
      ? 'subway'
      : /공원|한강/.test(name + typeStr)
        ? 'park'
        : /민간|개방|건물|상가/.test(typeStr)
          ? 'building'
          : 'public';

    const unisex = pick(row, ['남녀공용화장실여부', '남녀공용']);
    const isGenderSeparated = unisex ? !/^(Y|예|공용)$/i.test(unisex) : true;
    const wheelchair = pick(row, [
      '장애인용대변기수',
      '남성용-장애인용대변기수',
      '여성용-장애인용대변기수',
      '장애인화장실',
      'isWheelchairAccessible',
    ]);
    const isWheelchairAccessible = /^(Y|예|있음|true)$/i.test(wheelchair) || Number(wheelchair) > 0;
    const diaper = pick(row, ['기저귀교환대유무', '기저귀교환대장소', 'hasDiaperTable']);
    const hasDiaperTable = /^(Y|예|있음|true)$/i.test(diaper) || (diaper.length > 0 && !/^(N|없음|false)$/i.test(diaper));

    results.push({
      name,
      address: address || '서울특별시',
      district: extractSeoulDistrict(address || pick(row, ['구 명칭', '자치구', 'CNAME'])),
      lat,
      lng,
      category,
      subwayGateType: category === 'subway' ? 'outside' : 'none',
      is24Hours: hours.is24Hours,
      openingHoursText: hours.text.slice(0, 120),
      openHour: hours.openHour,
      closeHour: hours.closeHour,
      accessType: 'free',
      accessTip: '서울시 공공데이터 등록 개방화장실',
      isGenderSeparated,
      isWheelchairAccessible,
      hasDiaperTable,
    });
  }
  return results;
}
