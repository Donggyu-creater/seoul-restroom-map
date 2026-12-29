import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

const app = express();
app.use(express.json({ limit: '16kb' }));

const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/;
const SEOUL_BOUNDS = {
  low: { latitude: 37.413, longitude: 126.764 },
  high: { latitude: 37.701, longitude: 127.184 },
};

const toLatLng = (c) => {
  const latitude = Number(c?.latitude ?? c?.lat);
  const longitude = Number(c?.longitude ?? c?.lng);
  if (
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
  ) {
    return { latitude, longitude };
  }
  return null;
};

async function forwardMaps(res, { url, fieldMask, body }) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '서버에 GOOGLE_MAPS_API_KEY가 설정되지 않았습니다.' });
  }
  try {
    const resp = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(fieldMask ? { 'X-Goog-FieldMask': fieldMask } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data?.error?.message || `Google Maps API 오류 (${resp.status})`;
      return res.status(resp.status).json({ error: msg });
    }
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({ error: 'Google Maps API 서버에 연결하지 못했습니다.' });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'seoul-restroom-map' });
});

// Search real restrooms in Seoul via Places API (New)
app.post('/api/places/restrooms', (req, res) => {
  const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const query = rawQuery && rawQuery.length <= 120 ? rawQuery : '공중화장실 개방화장실';
  const center = toLatLng(req.body?.center) ?? { latitude: 37.5665, longitude: 126.978 };
  const radius = Math.min(Math.max(Number(req.body?.radiusMeters) || 2500, 300), 15000);
  const openNow = Boolean(req.body?.openNow);

  return forwardMaps(res, {
    url: 'https://places.googleapis.com/v1/places:searchText',
    fieldMask: [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.regularOpeningHours',
      'places.currentOpeningHours',
      'places.accessibilityOptions',
      'places.types',
      'places.primaryType',
      'places.googleMapsUri',
    ].join(','),
    body: {
      textQuery: query,
      languageCode: 'ko',
      regionCode: 'KR',
      pageSize: 20,
      ...(openNow ? { openNow: true } : {}),
      locationBias: {
        circle: { center, radius },
      },
    },
  });
});

// Place autocomplete biased to Seoul for quick station/district jump
app.post('/api/places/autocomplete', (req, res) => {
  const input = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (input.length < 1 || input.length > 120) {
    return res.status(400).json({ error: '검색어를 1~120자로 입력해 주세요.' });
  }
  const sessionToken =
    typeof req.body?.sessionToken === 'string' && req.body.sessionToken.length <= 128
      ? req.body.sessionToken
      : undefined;

  return forwardMaps(res, {
    url: 'https://places.googleapis.com/v1/places:autocomplete',
    fieldMask: 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',
    body: {
      input,
      languageCode: 'ko',
      regionCode: 'KR',
      locationBias: { rectangle: SEOUL_BOUNDS },
      ...(sessionToken ? { sessionToken } : {}),
    },
  });
});

// Place details for jumping to selected autocomplete place
app.get('/api/places/:placeId', (req, res) => {
  const placeId = String(req.params.placeId).replace(/^places\//, '');
  if (!PLACE_ID_RE.test(placeId)) {
    return res.status(400).json({ error: '유효하지 않은 placeId입니다.' });
  }
  const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  u.searchParams.set('languageCode', 'ko');
  if (typeof req.query.sessionToken === 'string' && req.query.sessionToken.length <= 128) {
    u.searchParams.set('sessionToken', req.query.sessionToken);
  }
  return forwardMaps(res, {
    url: u.toString(),
    fieldMask: 'id,displayName,formattedAddress,location,viewport',
  });
});

// Walking route polyline & distance via Routes API
app.post('/api/routes', (req, res) => {
  const origin = toLatLng(req.body?.origin);
  const destination = toLatLng(req.body?.destination);
  if (!origin || !destination) {
    return res.status(400).json({ error: '출발지와 도착지 좌표가 필요합니다.' });
  }
  return forwardMaps(res, {
    url: 'https://routes.googleapis.com/directions/v2:computeRoutes',
    fieldMask: 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
    body: {
      origin: { location: { latLng: origin } },
      destination: { location: { latLng: destination } },
      travelMode: 'WALK',
      languageCode: 'ko',
    },
  });
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  return res.sendFile(path.join(distDir, 'index.html'), (err) => err && next());
});

const portArg = process.argv.find((a) => a.startsWith('--port='))?.split('=')[1];
const port = Number(process.env.PORT || portArg) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Seoul Restroom Map listening on http://localhost:${port}`);
});
