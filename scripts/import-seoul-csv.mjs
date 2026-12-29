#!/usr/bin/env node
/**
 * Seoul Open Data (OA-22586) / data.go.kr Public Restroom CSV/JSON Normalizer
 * Usage:
 *   node scripts/import-seoul-csv.mjs <input.csv|input.json> [output.json]
 */
import fs from 'node:fs';
import path from 'node:path';

const [, , inputPath, outputPath] = process.argv;
if (!inputPath) {
  console.error('Usage: node scripts/import-seoul-csv.mjs <input.csv|input.json> [output.json]');
  process.exit(1);
}

const rawBuf = fs.readFileSync(path.resolve(inputPath));
let text = new TextDecoder('utf-8').decode(rawBuf);
if (!text.includes('화장실') && !text.includes('건물명') && !text.includes('WGS84')) {
  try {
    text = new TextDecoder('euc-kr').decode(rawBuf);
  } catch {
    // keep utf-8
  }
}

function splitCsvLine(line) {
  const out = [];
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

let rows = [];
if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
  const parsed = JSON.parse(text);
  rows = Array.isArray(parsed) ? parsed : parsed.DATA || parsed.records || [];
} else {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
  rows = lines.slice(1).map((line) => {
    const cols = splitCsvLine(line);
    return Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? '']));
  });
}

const pick = (row, keys) => {
  for (const k of keys) {
    if (row[k] !== undefined && String(row[k]).trim() !== '') return String(row[k]).trim();
  }
  return '';
};

const normalized = [];
for (const row of rows) {
  const name = pick(row, ['화장실명', '건물명', 'CONTS_NAME', 'FNAME', 'name']);
  const address = pick(row, ['소재지도로명주소', '도로명주소', '소재지지번주소', '지번주소', 'ADDR_NEW', 'address']);
  const lat = Number(pick(row, ['WGS84위도', '위도', 'Y_WGS84', 'LAT', 'lat']));
  const lng = Number(pick(row, ['WGS84경도', '경도', 'X_WGS84', 'LNG', 'lng']));
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  if (lat < 37.4 || lat > 37.72 || lng < 126.75 || lng > 127.2) continue;

  normalized.push({
    name: name.slice(0, 120),
    address: (address || '서울특별시').slice(0, 200),
    lat,
    lng,
    openingHoursText: (pick(row, ['개방시간', '개방시간상세', 'OPEN_TIME']) || '24시간 상시 개방').slice(0, 120),
  });
}

const target = outputPath || path.resolve('seoul-restrooms-normalized.json');
fs.writeFileSync(target, JSON.stringify(normalized, null, 2), 'utf-8');
console.log(`Normalized ${normalized.length} Seoul restroom records -> ${target}`);
