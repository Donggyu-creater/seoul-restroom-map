import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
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

function getPinStyle(
  item: RestroomItem,
  isSelected: boolean,
  openNow: boolean,
  latestStatus?: string
): { background: string; borderColor: string; glyphColor: string } {
  if (isSelected) {
    return { background: '#111827', borderColor: '#ffffff', glyphColor: '#34d399' };
  }
  if (!openNow || latestStatus === 'closed_broken') {
    return { background: '#64748b', borderColor: '#334155', glyphColor: '#e2e8f0' };
  }
  if (latestStatus === 'no_paper') {
    return { background: '#f59e0b', borderColor: '#b45309', glyphColor: '#ffffff' };
  }
  if (item.category === 'subway') {
    return { background: '#2563eb', borderColor: '#1d4ed8', glyphColor: '#ffffff' };
  }
  if (item.source === 'user') {
    return { background: '#7c3aed', borderColor: '#5b21b6', glyphColor: '#ffffff' };
  }
  return { background: '#059669', borderColor: '#047857', glyphColor: '#ffffff' };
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
            <AdvancedMarker position={userLocation} title="내 현재 위치" zIndex={50}>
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
            const style = getPinStyle(item, isSelected, openNow, reports[0]?.status);

            return (
              <AdvancedMarker
                key={item.id}
                position={{ lat: item.lat, lng: item.lng }}
                title={item.name}
                zIndex={isSelected ? 40 : openNow ? 20 : 10}
                onClick={() => onSelect(item)}
              >
                <Pin
                  background={style.background}
                  borderColor={style.borderColor}
                  glyphColor={style.glyphColor}
                  scale={isSelected ? 1.25 : 1}
                />
              </AdvancedMarker>
            );
          })}
        </GoogleMap>
      </div>
    </APIProvider>
  );
}
