import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
} from 'firebase/firestore';
import {
  Crosshair,
  FileSpreadsheet,
  LogIn,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  WifiOff,
} from 'lucide-react';
import { AddRestroomModal } from './components/AddRestroomModal';
import { ImportSeoulDataModal } from './components/ImportSeoulDataModal';
import { RestroomDetailSheet } from './components/RestroomDetailSheet';
import { RestroomMap } from './components/RestroomMap';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import type {
  FilterState,
  LatLng,
  ReportStatus,
  RestroomItem,
  StatusReportItem,
  WalkingRouteInfo,
} from './types';
import {
  SEOUL_DEFAULT_CENTER,
  SEOUL_QUICK_HUBS,
  haversineMeters,
  isRestroomOpenNow,
  mapGooglePlaceToRestroom,
  type ParsedSeoulImportRecord,
} from './utils/seoulUtils';

const OFFLINE_CACHE_KEY = 'seoul_restroom_offline_cache_v1';

interface AutocompleteSuggestionItem {
  placeId: string;
  text: string;
}

export function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBanner, setAuthBanner] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  const [mapCenter, setMapCenter] = useState<LatLng>(SEOUL_DEFAULT_CENTER);
  const [cameraCenter, setCameraCenter] = useState<LatLng>(SEOUL_DEFAULT_CENTER);
  const [panTarget, setPanTarget] = useState<{ center: LatLng; zoom?: number; seq: number } | null>(
    null
  );
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [showReSearchBtn, setShowReSearchBtn] = useState(false);

  const [placesRestrooms, setPlacesRestrooms] = useState<RestroomItem[]>([]);
  const [firestoreRestrooms, setFirestoreRestrooms] = useState<RestroomItem[]>([]);
  const [statusReports, setStatusReports] = useState<StatusReportItem[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [selected, setSelected] = useState<RestroomItem | null>(null);
  const [walkingRoute, setWalkingRoute] = useState<WalkingRouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestionItem[]>([]);
  const sessionTokenRef = useRef<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    openNowOnly: true,
    is24HoursOnly: false,
    subwayOutsideOnly: false,
    genderSeparatedOnly: false,
    wheelchairOnly: false,
    diaperTableOnly: false,
    userReportedOnly: false,
    category: 'all',
  });

  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auth listener
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) setAuthBanner(null);
    });
  }, []);

  // Realtime Firestore public restrooms directory
  useEffect(() => {
    const q = query(collection(db, 'restrooms'), orderBy('createdAt', 'desc'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: RestroomItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            address: String(data.address || ''),
            district: String(data.district || '서울시'),
            lat: Number(data.lat),
            lng: Number(data.lng),
            category: data.category || 'building',
            subwayGateType: data.subwayGateType || 'none',
            is24Hours: Boolean(data.is24Hours),
            openingHoursText: String(data.openingHoursText || ''),
            openHour: Number(data.openHour ?? 0),
            closeHour: Number(data.closeHour ?? 24),
            accessType: data.accessType || 'free',
            accessTip: String(data.accessTip || ''),
            isGenderSeparated: Boolean(data.isGenderSeparated),
            isWheelchairAccessible: Boolean(data.isWheelchairAccessible),
            hasDiaperTable: Boolean(data.hasDiaperTable),
            source: data.source === 'seoul_open_data' ? 'seoul_open_data' : 'user',
            ownerId: String(data.ownerId || ''),
            reporterName: String(data.reporterName || '익명 제보자'),
            createdAt: String(data.createdAt || ''),
            updatedAt: String(data.updatedAt || ''),
          };
        });
        setFirestoreRestrooms(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'restrooms');
        } catch {
          // handled gracefully in console
        }
      }
    );
    return () => unsub();
  }, []);

  // Realtime Firestore live status reports
  useEffect(() => {
    const q = query(collection(db, 'status_reports'), orderBy('createdAt', 'desc'), limit(300));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: StatusReportItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            restroomId: String(data.restroomId || ''),
            restroomName: String(data.restroomName || ''),
            status: data.status || 'open_verified',
            tip: String(data.tip || ''),
            ownerId: String(data.ownerId || ''),
            reporterName: String(data.reporterName || '제보자'),
            createdAt: String(data.createdAt || ''),
          };
        });
        setStatusReports(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'status_reports');
        } catch {
          // handled gracefully in console
        }
      }
    );
    return () => unsub();
  }, []);

  // Fetch real Seoul restrooms via backend Google Places API proxy
  const fetchNearbyRestrooms = useCallback(async (targetCenter: LatLng, customQuery?: string) => {
    setLoadingPlaces(true);
    setApiError(null);
    setShowReSearchBtn(false);
    try {
      const queries = customQuery
        ? [customQuery]
        : ['공중화장실 개방화장실', '지하철역 화장실'];
      const responses = await Promise.all(
        queries.map((q) =>
          fetch('/api/places/restrooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: q,
              center: targetCenter,
              radiusMeters: 2500,
            }),
          })
        )
      );

      const merged = new Map<string, RestroomItem>();
      let firstErr: string | null = null;

      for (const resp of responses) {
        const data = await resp.json().catch(() => null);
        if (!resp.ok) {
          firstErr = data?.error || `주변 화장실 조회 실패 (${resp.status})`;
          continue;
        }
        for (const p of data?.places ?? []) {
          const item = mapGooglePlaceToRestroom(p);
          if (item) merged.set(item.id, item);
        }
      }

      if (merged.size > 0) {
        const list = Array.from(merged.values());
        setPlacesRestrooms(list);
        try {
          localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(list));
        } catch {
          // ignore storage quota
        }
      } else if (firstErr) {
        setApiError(firstErr);
        // Offline read-only cache fallback
        try {
          const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
          if (cached) setPlacesRestrooms(JSON.parse(cached));
        } catch {
          // ignore
        }
      }
    } catch {
      setApiError('네트워크 연결이 불안정해 마지막으로 저장된 주변 목록을 표시합니다.');
      try {
        const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
        if (cached) setPlacesRestrooms(JSON.parse(cached));
      } catch {
        // ignore
      }
    } finally {
      setLoadingPlaces(false);
    }
  }, []);

  // Initial load + GPS location attempt
  useEffect(() => {
    fetchNearbyRestrooms(SEOUL_DEFAULT_CENTER);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          // Only auto-pan if inside greater Seoul bounds
          if (loc.lat >= 37.4 && loc.lat <= 37.72 && loc.lng >= 126.75 && loc.lng <= 127.2) {
            setUserLocation(loc);
            setMapCenter(loc);
            setPanTarget({ center: loc, zoom: 16, seq: Date.now() });
            fetchNearbyRestrooms(loc);
          }
        },
        () => {
          // GPS denied — keep Seoul City Hall default
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  }, [fetchNearbyRestrooms]);

  // Autocomplete search
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        sessionTokenRef.current ??= crypto.randomUUID();
        const resp = await fetch('/api/places/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ input: trimmed, sessionToken: sessionTokenRef.current }),
        });
        if (!resp.ok) return;
        const data = await resp.json();
        const items: AutocompleteSuggestionItem[] = (data?.suggestions ?? [])
          .map((s: { placePrediction?: { placeId?: string; text?: { text?: string } } }) => ({
            placeId: s.placePrediction?.placeId || '',
            text: s.placePrediction?.text?.text || '',
          }))
          .filter((x: AutocompleteSuggestionItem) => x.placeId && x.text);
        setSuggestions(items);
      } catch {
        // ignore autocomplete errors
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const handleSelectSuggestion = async (item: AutocompleteSuggestionItem) => {
    setSearchText(item.text);
    setSuggestions([]);
    try {
      const token = sessionTokenRef.current;
      sessionTokenRef.current = null;
      const url = `/api/places/${encodeURIComponent(item.placeId)}${token ? `?sessionToken=${encodeURIComponent(token)}` : ''}`;
      const resp = await fetch(url);
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.location) {
        const nextCenter = { lat: data.location.latitude, lng: data.location.longitude };
        setMapCenter(nextCenter);
        setPanTarget({ center: nextCenter, zoom: 16, seq: Date.now() });
        fetchNearbyRestrooms(nextCenter);
      }
    } catch {
      // ignore
    }
  };

  const handleLocateMe = () => {
    if (!('geolocation' in navigator)) {
      setApiError('이 브라우저는 위치 정보(GPS)를 지원하지 않습니다.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setMapCenter(loc);
        setPanTarget({ center: loc, zoom: 16, seq: Date.now() });
        fetchNearbyRestrooms(loc);
      },
      () => {
        setApiError('위치 권한이 거부되었습니다. 브라우저 위치 설정을 허용하거나 지역을 검색해 주세요.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const ensureSignedIn = async (): Promise<User> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const signedIn = await signInWithGoogle();
      if (!signedIn) {
        throw new Error('로그인 창으로 이동했습니다. 다시 시도해 주세요.');
      }
      return signedIn;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        isEmbedded ||
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setAuthBanner(
          '팝업이 차단되었거나 내장 미리보기 화면입니다. 새 브라우저 탭에서 열어 Google 로그인을 진행해 주세요.'
        );
      }
      throw new Error('Google 로그인이 필요합니다.');
    }
  };

  const handleRequestRoute = async (item: RestroomItem) => {
    setRouteLoading(true);
    setApiError(null);
    const origin = userLocation ?? mapCenter;
    try {
      const resp = await fetch('/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin,
          destination: { lat: item.lat, lng: item.lng },
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        throw new Error(data?.error || `도보 경로 계산 실패 (${resp.status})`);
      }
      const route = data?.routes?.[0];
      if (!route?.polyline?.encodedPolyline) {
        throw new Error('도보 경로를 찾지 못했습니다. 외부 지도 앱 길안내를 이용해 주세요.');
      }
      const sec = Number(String(route.duration || '0s').replace('s', '')) || 60;
      setWalkingRoute({
        restroomId: item.id,
        distanceMeters: Number(route.distanceMeters || 0),
        durationText: `도보 ${Math.max(1, Math.ceil(sec / 60))}분`,
        encodedPolyline: route.polyline.encodedPolyline,
      });
    } catch (err) {
      setApiError(err instanceof Error ? err.message : '도보 경로를 불러오지 못했습니다.');
    } finally {
      setRouteLoading(false);
    }
  };

  const handleSubmitReport = async (item: RestroomItem, status: ReportStatus, tip: string) => {
    const currentUser = await ensureSignedIn();
    const payload = {
      restroomId: item.id,
      restroomName: item.name.slice(0, 120),
      status,
      tip: tip.slice(0, 160),
      ownerId: currentUser.uid,
      reporterName: (currentUser.displayName || '서울 시민').slice(0, 60),
      createdAt: new Date().toISOString(),
    };
    try {
      await addDoc(collection(db, 'status_reports'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'status_reports');
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    try {
      await deleteDoc(doc(db, 'status_reports', reportId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `status_reports/${reportId}`);
    }
  };

  const handleAddRestroom = async (payload: {
    name: string;
    address: string;
    district: string;
    lat: number;
    lng: number;
    category: RestroomItem['category'];
    subwayGateType: RestroomItem['subwayGateType'];
    is24Hours: boolean;
    openingHoursText: string;
    openHour: number;
    closeHour: number;
    accessType: RestroomItem['accessType'];
    accessTip: string;
    isGenderSeparated: boolean;
    isWheelchairAccessible: boolean;
    hasDiaperTable: boolean;
  }) => {
    const currentUser = await ensureSignedIn();
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'restrooms'), {
        ...payload,
        source: 'user',
        ownerId: currentUser.uid,
        reporterName: (currentUser.displayName || '서울 시민').slice(0, 60),
        createdAt: now,
        updatedAt: now,
      });
      setPanTarget({ center: { lat: payload.lat, lng: payload.lng }, zoom: 16, seq: Date.now() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'restrooms');
    }
  };

  const handleDeleteRestroom = async (restroomId: string) => {
    try {
      await deleteDoc(doc(db, 'restrooms', restroomId));
      setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `restrooms/${restroomId}`);
    }
  };

  const handleImportRecords = async (records: ParsedSeoulImportRecord[]): Promise<number> => {
    const currentUser = await ensureSignedIn();
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    const colRef = collection(db, 'restrooms');
    for (const r of records) {
      const ref = doc(colRef);
      batch.set(ref, {
        ...r,
        source: 'seoul_open_data',
        ownerId: currentUser.uid,
        reporterName: (currentUser.displayName || '공공데이터 동기화').slice(0, 60),
        createdAt: now,
        updatedAt: now,
      });
    }
    try {
      await batch.commit();
      return records.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'restrooms');
    }
  };

  const reportsByRestroom = useMemo(() => {
    const grouped: Record<string, StatusReportItem[]> = {};
    for (const r of statusReports) {
      if (!grouped[r.restroomId]) grouped[r.restroomId] = [];
      grouped[r.restroomId].push(r);
    }
    return grouped;
  }, [statusReports]);

  const referencePoint = userLocation ?? mapCenter;

  const filteredRestrooms = useMemo(() => {
    const combined = [...firestoreRestrooms, ...placesRestrooms];
    return combined
      .filter((item) => {
        const reports = reportsByRestroom[item.id];
        if (filters.openNowOnly && !isRestroomOpenNow(item, reports)) return false;
        if (filters.is24HoursOnly && !item.is24Hours) return false;
        if (filters.subwayOutsideOnly && item.subwayGateType !== 'outside') return false;
        if (filters.genderSeparatedOnly && !item.isGenderSeparated) return false;
        if (filters.wheelchairOnly && !item.isWheelchairAccessible) return false;
        if (filters.diaperTableOnly && !item.hasDiaperTable) return false;
        if (filters.userReportedOnly && item.source !== 'user') return false;
        if (filters.category !== 'all' && item.category !== filters.category) return false;
        return true;
      })
      .sort(
        (a, b) =>
          haversineMeters(referencePoint, { lat: a.lat, lng: a.lng }) -
          haversineMeters(referencePoint, { lat: b.lat, lng: b.lng })
      );
  }, [firestoreRestrooms, placesRestrooms, reportsByRestroom, filters, referencePoint]);

  const handleCameraCenterChange = useCallback(
    (nextCenter: LatLng) => {
      setCameraCenter(nextCenter);
      if (haversineMeters(mapCenter, nextCenter) > 450) {
        setShowReSearchBtn(true);
      }
    },
    [mapCenter]
  );

  const toggleFilter = (key: keyof Omit<FilterState, 'category'>) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
      {/* Fullscreen Map */}
      <RestroomMap
        center={mapCenter}
        panTarget={panTarget}
        userLocation={userLocation}
        restrooms={filteredRestrooms}
        reportsByRestroom={reportsByRestroom}
        selectedId={selected?.id ?? null}
        walkingRoute={walkingRoute}
        onSelect={(item) => {
          setSelected(item);
          setPanTarget({ center: { lat: item.lat, lng: item.lng }, seq: Date.now() });
        }}
        onCameraCenterChange={handleCameraCenterChange}
      />

      {/* Top Floating Search + Filter Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 mx-auto max-w-2xl px-3 pt-3">
        <div className="pointer-events-auto rounded-2xl border border-slate-200/80 bg-white/95 p-2.5 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          {/* Row 1: Brand + Search + Quick Actions */}
          <div className="flex items-center gap-2">
            <div className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-white">
              <span className="text-xs font-extrabold tracking-tight">급할땐 서울</span>
            </div>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="역명, 동네, 건물 검색 (예: 강남역)"
                className="w-full rounded-xl bg-slate-100 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:text-white"
              />
              {suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {suggestions.map((s) => (
                    <li key={s.placeId}>
                      <button
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-emerald-50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {s.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="다크모드 전환"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => signOutUser()}
                title={`${user.displayName || user.email} 로그아웃`}
                className="flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">로그아웃</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => ensureSignedIn().catch(() => {})}
                className="flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>로그인</span>
              </button>
            )}
          </div>

          {/* Row 2: Quick Filter Chips */}
          <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['openNowOnly', '지금 열림'],
                ['is24HoursOnly', '24시간'],
                ['subwayOutsideOnly', '개찰구 밖'],
                ['genderSeparatedOnly', '남녀분리'],
                ['wheelchairOnly', '장애인용'],
                ['diaperTableOnly', '기저귀교환대'],
                ['userReportedOnly', '사용자 제보'],
              ] as const
            ).map(([key, label]) => {
              const active = filters[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleFilter(key)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Row 3: Seoul Quick Hubs */}
          <div className="no-scrollbar mt-1.5 flex items-center gap-1.5 overflow-x-auto">
            <span className="shrink-0 text-[11px] font-medium text-slate-400">주요 권역:</span>
            {SEOUL_QUICK_HUBS.map((hub) => (
              <button
                key={hub.label}
                type="button"
                onClick={() => {
                  setMapCenter(hub.center);
                  setPanTarget({ center: hub.center, zoom: 15, seq: Date.now() });
                  fetchNearbyRestrooms(hub.center, hub.query);
                }}
                className="shrink-0 rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300"
              >
                {hub.label}
              </button>
            ))}
          </div>
        </div>

        {/* Status / Alert Banners */}
        {isOffline && (
          <div
            role="alert"
            className="pointer-events-auto mt-2 flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 shadow"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            오프라인 상태입니다. 마지막으로 불러온 주변 화장실 목록을 표시합니다.
          </div>
        )}

        {apiError && (
          <div
            role="alert"
            className="pointer-events-auto mt-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 shadow dark:border-rose-800 dark:bg-rose-950/90 dark:text-rose-200"
          >
            <span>{apiError}</span>
            <button
              type="button"
              onClick={() => setApiError(null)}
              className="shrink-0 font-bold underline"
            >
              닫기
            </button>
          </div>
        )}

        {authBanner && (
          <div
            role="alert"
            className="pointer-events-auto mt-2 flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 shadow"
          >
            <span>{authBanner}</span>
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-lg bg-sky-600 px-2.5 py-1 font-bold text-white"
            >
              새 탭에서 로그인
            </a>
          </div>
        )}

        {/* Re-search this area pill */}
        {showReSearchBtn && (
          <div className="mt-2 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setMapCenter(cameraCenter);
                fetchNearbyRestrooms(cameraCenter);
              }}
              disabled={loadingPlaces}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:bg-slate-800 dark:bg-emerald-600"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPlaces ? 'animate-spin' : ''}`} />
              이 지역 화장실 재검색
            </button>
          </div>
        )}
      </header>

      {/* Floating Right Action Buttons */}
      <div className="fixed bottom-44 right-3 z-20 flex flex-col gap-2 sm:bottom-48 sm:right-5">
        <button
          type="button"
          onClick={handleLocateMe}
          title="내 위치로 이동"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Crosshair className="h-5 w-5 text-emerald-600" />
        </button>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          title="새 화장실 제보"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition hover:bg-emerald-700"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setShowImportModal(true)}
          title="서울시 공공데이터 CSV/JSON 가져오기"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FileSpreadsheet className="h-5 w-5 text-teal-600" />
        </button>
      </div>

      {/* Bottom Sheet: Emergency Nearest Card / List / Detail */}
      <RestroomDetailSheet
        restrooms={filteredRestrooms}
        referencePoint={referencePoint}
        selected={selected}
        reportsByRestroom={reportsByRestroom}
        walkingRoute={walkingRoute}
        routeLoading={routeLoading}
        currentUserId={user?.uid ?? null}
        onSelect={(item) => setSelected(item)}
        onRequestRoute={handleRequestRoute}
        onClearRoute={() => setWalkingRoute(null)}
        onSubmitReport={handleSubmitReport}
        onDeleteReport={handleDeleteReport}
        onDeleteRestroom={handleDeleteRestroom}
      />

      {showAddModal && (
        <AddRestroomModal
          defaultCenter={cameraCenter}
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddRestroom}
        />
      )}

      {showImportModal && (
        <ImportSeoulDataModal
          onClose={() => setShowImportModal(false)}
          onImportRecords={handleImportRecords}
        />
      )}
    </div>
  );
}

export default App;
