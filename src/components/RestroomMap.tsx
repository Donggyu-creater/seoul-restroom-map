import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { LatLng, RestroomItem, StatusReportItem, WalkingRouteInfo } from '../types';
import { isRestroomOpenNow } from '../utils/seoulUtils';

interface RestroomMapProps {
  center: LatLng;
  panTarget: { center: LatLng; zoom?: number; seq: number } | null;
  userLocation: LatLng | null;
  restrooms: RestroomItem[];
  reportsByRestroom: Record<string, StatusReportItem[]>;
  selectedId: string | null;
  walkingRoute: WalkingRouteInfo | null;
  onSelect: (item: RestroomItem) => void;
  onCameraCenterChange: (center: LatLng) => void;
}

function MapController({
  panTarget,
  walkingRoute,
  onCameraCenterChange,
}: {
  panTarget: { center: LatLng; zoom?: number; seq: number } | null;
  walkingRoute: WalkingRouteInfo | null;
  onCameraCenterChange: (center: LatLng) => void;
}) {
  const map = useMap();
  const geometryLib = useMapsLibrary('geometry');

  useEffect(() => {
    if (!map || !panTarget) return;
    map.panTo(panTarget.center);
    if (panTarget.zoom) {
      map.setZoom(panTarget.zoom);
    }
  }, [map, panTarget]);

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('idle', () => {
      const c = map.getCenter();
      if (c) {
        onCameraCenterChange({ lat: c.lat(), lng: c.lng() });
      }
    });
    return () => {
      listener.remove();
    };
  }, [map, onCameraCenterChange]);

  useEffect(() => {
    if (!map || !geometryLib || !walkingRoute?.encodedPolyline) return;
    const path = geometryLib.encoding.decodePath(walkingRoute.encodedPolyline);
    const polyline = new google.maps.Polyline({
      path,
      map,
      strokeColor: '#059669',
      strokeOpacity: 0.92,
      strokeWeight: 6,
    });

    if (path.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      path.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { top: 140, bottom: 260, left: 40, right: 40 });
    }

    return () => {
      polyline.setMap(null);
    };
  }, [map, geometryLib, walkingRoute]);

  return null;
}

function getPinTheme(
  item: RestroomItem,
  isSelected: boolean,
  openNow: boolean,
  latestStatus?: string
): { bg: string; ring: string; closed: boolean; warning: boolean } {
  if (!openNow || latestStatus === 'closed_broken') {
    return {
      bg: isSelected ? '#334155' : '#64748b',
      ring: isSelected ? '#fbbf24' : '#ffffff',
      closed: true,
      warning: latestStatus === 'closed_broken',
    };
  }
  if (latestStatus === 'no_paper') {
    return { bg: '#f59e0b', ring: isSelected ? '#111827' : '#ffffff', closed: false, warning: true };
  }
  if (item.category === 'subway') {
    return { bg: '#2563eb', ring: isSelected ? '#fbbf24' : '#ffffff', closed: false, warning: false };
  }
  if (item.source === 'user') {
    return { bg: '#7c3aed', ring: isSelected ? '#fbbf24' : '#ffffff', closed: false, warning: false };
  }
  return { bg: '#059669', ring: isSelected ? '#fbbf24' : '#ffffff', closed: false, warning: false };
}

function CuteToiletMarker({
  item,
  isSelected,
  openNow,
  latestStatus,
}: {
  item: RestroomItem;
  isSelected: boolean;
  openNow: boolean;
  latestStatus?: string;
}) {
  const theme = getPinTheme(item, isSelected, openNow, latestStatus);

  return (
    <div
      className={`group relative flex flex-col items-center transition-transform duration-150 ${
        isSelected ? 'scale-115 z-50' : 'hover:scale-110'
      }`}
    >
      {/* Selected floating name pill */}
      {isSelected && (
        <div className="mb-1 max-w-[160px] truncate rounded-full bg-slate-900/95 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-md ring-2 ring-white">
          {item.name}
        </div>
      )}

      {/* Main chunky circular badge */}
      <div
        style={{
          backgroundColor: theme.bg,
          borderColor: theme.ring,
        }}
        className={`relative flex items-center justify-center rounded-full border-[3px] shadow-[0_6px_14px_rgba(15,23,42,0.38)] transition-all ${
          isSelected ? 'h-14 w-14 ring-4 ring-emerald-300/60' : 'h-11 w-11'
        }`}
      >
        {/* Cute Kawaii Toilet SVG */}
        <svg
          viewBox="0 0 40 40"
          className={isSelected ? 'h-9 w-9' : 'h-7 w-7'}
          fill="none"
          aria-hidden="true"
        >
          {/* Water tank */}
          <rect
            x="11"
            y="6"
            width="18"
            height="13"
            rx="3.5"
            fill="#FFFFFF"
            stroke="#1E293B"
            strokeWidth="1.8"
          />
          {/* Tank lid highlight */}
          <rect x="9.5" y="4.5" width="21" height="3.2" rx="1.6" fill="#F8FAFC" stroke="#1E293B" strokeWidth="1.6" />
          {/* Cute flush lever */}
          <rect x="29.5" y="9" width="3.5" height="2" rx="1" fill="#CBD5E1" stroke="#1E293B" strokeWidth="1.2" />

          {/* Kawaii face on tank */}
          {theme.closed ? (
            <>
              <path d="M15.2 11.2L17.4 13.4M17.4 11.2L15.2 13.4" stroke="#475569" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M22.6 11.2L24.8 13.4M24.8 11.2L22.6 13.4" stroke="#475569" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M18.2 15.6C19.2 14.8 20.8 14.8 21.8 15.6" stroke="#475569" strokeWidth="1.3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="16.3" cy="12.2" r="1.35" fill="#1E293B" />
              <circle cx="23.7" cy="12.2" r="1.35" fill="#1E293B" />
              <circle cx="14.2" cy="14.1" r="1.3" fill="#FDA4AF" opacity="0.85" />
              <circle cx="25.8" cy="14.1" r="1.3" fill="#FDA4AF" opacity="0.85" />
              <path d="M18.3 14.2C19.2 15.4 20.8 15.4 21.7 14.2" stroke="#1E293B" strokeWidth="1.4" strokeLinecap="round" />
            </>
          )}

          {/* Toilet seat rim */}
          <rect
            x="8"
            y="19"
            width="24"
            height="4"
            rx="2"
            fill="#F1F5F9"
            stroke="#1E293B"
            strokeWidth="1.8"
          />
          {/* Toilet bowl */}
          <path
            d="M10.5 23H29.5C29.5 28 26.2 31.2 20 31.2C13.8 31.2 10.5 28 10.5 23Z"
            fill="#FFFFFF"
            stroke="#1E293B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Pedestal base */}
          <path
            d="M14.5 31L13.2 35.5H26.8L25.5 31"
            fill="#E2E8F0"
            stroke="#1E293B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>

        {/* 24H corner badge */}
        {item.is24Hours && !theme.closed && (
          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black leading-none text-slate-950 shadow ring-1 ring-white">
            24H
          </span>
        )}

        {/* Warning corner badge */}
        {theme.warning && (
          <span className="absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-black text-white shadow ring-1 ring-white">
            !
          </span>
        )}
      </div>

      {/* Pin pointer triangle */}
      <div
        style={{ borderTopColor: theme.bg }}
        className="-mt-0.5 h-0 w-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent drop-shadow"
      />
    </div>
  );
}

export function RestroomMap({
  center,
  panTarget,
  userLocation,
  restrooms,
  reportsByRestroom,
  selectedId,
  walkingRoute,
  onSelect,
  onCameraCenterChange,
}: RestroomMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      setAuthError(
        '지도 인증에 실패했습니다. API 키 도메인 제한 또는 서비스 설정을 확인해 주세요.'
      );
    };
    return () => {
      delete (window as unknown as { gm_authFailure?: () => void }).gm_authFailure;
    };
  }, []);

  if (!apiKey || authError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 p-6 dark:bg-slate-900">
        <div
          role="alert"
          className="max-w-md rounded-2xl border border-rose-200 bg-white p-5 text-sm text-rose-700 shadow-lg dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
        >
          <p className="font-semibold">지도를 불러올 수 없습니다</p>
          <p className="mt-1">
            {authError || 'VITE_GOOGLE_MAPS_API_KEY 환경 변수가 설정되지 않았습니다.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="ko" region="KR">
      <div className="h-full w-full">
        <GoogleMap
          defaultCenter={center}
          defaultZoom={15}
          mapId={mapId}
          internalUsageAttributionIds={['gmp_git_agentskills_v1']}
          gestureHandling="greedy"
          disableDefaultUI
          clickableIcons={false}
          style={{ width: '100%', height: '100%' }}
        >
          <MapController
            panTarget={panTarget}
            walkingRoute={walkingRoute}
            onCameraCenterChange={onCameraCenterChange}
          />

          {userLocation && (
            <AdvancedMarker position={userLocation} title="내 현재 위치" zIndex={60}>
              <div className="relative flex h-5 w-5 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-600 shadow" />
              </div>
            </AdvancedMarker>
          )}

          {restrooms.map((item) => {
            const reports = reportsByRestroom[item.id] || [];
            const openNow = isRestroomOpenNow(item, reports);
            const isSelected = item.id === selectedId;

            return (
              <AdvancedMarker
                key={item.id}
                position={{ lat: item.lat, lng: item.lng }}
                title={item.name}
                zIndex={isSelected ? 50 : openNow ? 20 : 10}
                onClick={() => onSelect(item)}
              >
                <CuteToiletMarker
                  item={item}
                  isSelected={isSelected}
                  openNow={openNow}
                  latestStatus={reports[0]?.status}
                />
              </AdvancedMarker>
            );
          })}
        </GoogleMap>
      </div>
    </APIProvider>
  );
}
