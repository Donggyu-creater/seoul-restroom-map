import React, { useState } from 'react';
import {
  Accessibility,
  Baby,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Footprints,
  KeyRound,
  MapPin,
  Navigation,
  Sparkles,
  Trash2,
  TrainFront,
  AlertTriangle,
  X,
} from 'lucide-react';
import type {
  LatLng,
  ReportStatus,
  RestroomItem,
  StatusReportItem,
  WalkingRouteInfo,
} from '../types';
import {
  ACCESS_TYPE_LABEL,
  CATEGORY_META,
  REPORT_STATUS_META,
  buildNavLinks,
  containsRawDoorCode,
  estimateWalkMinutes,
  formatDistance,
  haversineMeters,
  isRestroomOpenNow,
} from '../utils/seoulUtils';

interface RestroomDetailSheetProps {
  restrooms: RestroomItem[];
  referencePoint: LatLng;
  selected: RestroomItem | null;
  reportsByRestroom: Record<string, StatusReportItem[]>;
  walkingRoute: WalkingRouteInfo | null;
  routeLoading: boolean;
  currentUserId: string | null;
  onSelect: (item: RestroomItem | null) => void;
  onRequestRoute: (item: RestroomItem) => void;
  onClearRoute: () => void;
  onSubmitReport: (item: RestroomItem, status: ReportStatus, tip: string) => Promise<void>;
  onDeleteReport: (reportId: string) => Promise<void>;
  onDeleteRestroom: (restroomId: string) => Promise<void>;
}

export function RestroomDetailSheet({
  restrooms,
  referencePoint,
  selected,
  reportsByRestroom,
  walkingRoute,
  routeLoading,
  currentUserId,
  onSelect,
  onRequestRoute,
  onClearRoute,
  onSubmitReport,
  onDeleteReport,
  onDeleteRestroom,
}: RestroomDetailSheetProps) {
  const [expanded, setExpanded] = useState(false);
  const [tipInput, setTipInput] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState<ReportStatus | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  const nearestOpen = restrooms.find((r) => isRestroomOpenNow(r, reportsByRestroom[r.id])) || restrooms[0] || null;

  const handleQuickReport = async (status: ReportStatus) => {
    if (!selected) return;
    setReportError(null);
    const trimmedTip = tipInput.trim();
    if (trimmedTip && containsRawDoorCode(trimmedTip)) {
      setReportError('보안 및 법적 분쟁 방지를 위해 실제 도어락 비밀번호 숫자는 입력할 수 없습니다. 출입 방법(예: 1층 카운터 문의)만 남겨 주세요.');
      return;
    }
    setSubmittingStatus(status);
    try {
      await onSubmitReport(selected, status, trimmedTip);
      setTipInput('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : '상태 제보 저장 중 오류가 발생했습니다.');
    } finally {
      setSubmittingStatus(null);
    }
  };

  // Detail View for Selected Restroom
  if (selected) {
    const reports = reportsByRestroom[selected.id] || [];
    const openNow = isRestroomOpenNow(selected, reports);
    const dist = haversineMeters(referencePoint, { lat: selected.lat, lng: selected.lng });
    const nav = buildNavLinks(selected);
    const activeRoute = walkingRoute?.restroomId === selected.id ? walkingRoute : null;
    const isOwner = Boolean(currentUserId && selected.ownerId && currentUserId === selected.ownerId);

    return (
      <div className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 mx-auto max-w-2xl rounded-t-3xl border-t border-slate-200 bg-white/95 shadow-2xl backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="max-h-[72vh] overflow-y-auto px-5 pb-6 pt-4">
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    openNow
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {openNow ? '지금 이용 가능' : '운영 종료/주의'}
                </span>
                {selected.is24Hours && (
                  <span className="inline-flex items-center rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                    24시간
                  </span>
                )}
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {CATEGORY_META[selected.category].label}
                </span>
                {selected.source === 'user' && (
                  <span className="inline-flex items-center rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800 dark:bg-violet-900/40 dark:text-violet-300">
                    사용자 제보
                  </span>
                )}
                {selected.source === 'seoul_open_data' && (
                  <span className="inline-flex items-center rounded-full bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                    공공데이터
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 truncate text-lg font-bold text-slate-900 dark:text-white">
                {selected.name}
              </h2>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{selected.address}</span>
                <span className="shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                  · {formatDistance(dist)} (도보 약 {estimateWalkMinutes(dist)}분)
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearRoute();
                onSelect(null);
              }}
              aria-label="상세 닫기"
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Route + External Navigation Buttons */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => onRequestRoute(selected)}
              disabled={routeLoading}
              className="col-span-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 sm:col-span-1"
            >
              <Footprints className="h-4 w-4" />
              {routeLoading
                ? '경로 계산 중...'
                : activeRoute
                  ? `${formatDistance(activeRoute.distanceMeters)} · ${activeRoute.durationText}`
                  : '도보 경로'}
            </button>
            <a
              href={nav.kakao}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-xl bg-amber-300 px-3 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-amber-400"
            >
              카카오맵 <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={nav.naver}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-xl bg-green-500 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-green-600"
            >
              네이버지도 <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={nav.google}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600"
            >
              구글맵 <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Info Cards */}
          <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/70">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Clock className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="font-medium">운영시간:</span>
              <span>{selected.openingHoursText}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <KeyRound className="h-4 w-4 shrink-0 text-violet-600" />
              <span className="font-medium">출입 방식:</span>
              <span>{ACCESS_TYPE_LABEL[selected.accessType]}</span>
            </div>
            {selected.accessTip && (
              <p className="pl-6 text-slate-500 dark:text-slate-400">팁: {selected.accessTip}</p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selected.subwayGateType !== 'none' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-blue-100 px-2 py-1 font-medium text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                  <TrainFront className="h-3.5 w-3.5" />
                  {selected.subwayGateType === 'outside' ? '개찰구 밖 (무료 이용)' : '개찰구 안'}
                </span>
              )}
              {selected.isGenderSeparated && (
                <span className="rounded-lg bg-slate-200/80 px-2 py-1 font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  남녀분리
                </span>
              )}
              {selected.isWheelchairAccessible && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2 py-1 font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  <Accessibility className="h-3.5 w-3.5" /> 장애인용
                </span>
              )}
              {selected.hasDiaperTable && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2 py-1 font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  <Baby className="h-3.5 w-3.5" /> 기저귀교환대
                </span>
              )}
            </div>
          </div>

          {/* One-Tap Live Status Check */}
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                원탭 실시간 상태 체크
              </h3>
              <span className="text-[11px] text-slate-400">제보 시 Google 로그인</span>
            </div>
            <input
              type="text"
              maxLength={160}
              value={tipInput}
              onChange={(e) => setTipInput(e.target.value)}
              placeholder="선택: 한줄 팁 (예: 2층 엘리베이터 옆, 비데 있음 · 비밀번호 숫자 입력 금지)"
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {reportError && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                {reportError}
              </p>
            )}
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['open_verified', 'clean', 'no_paper', 'closed_broken'] as ReportStatus[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={submittingStatus !== null}
                    onClick={() => handleQuickReport(st)}
                    className={`flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-60 ${REPORT_STATUS_META[st].badgeClass}`}
                  >
                    {st === 'open_verified' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {st === 'clean' && <Sparkles className="h-3.5 w-3.5" />}
                    {st === 'no_paper' && <AlertTriangle className="h-3.5 w-3.5" />}
                    {st === 'closed_broken' && <X className="h-3.5 w-3.5" />}
                    {submittingStatus === st ? '저장 중...' : REPORT_STATUS_META[st].shortLabel}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Recent Community Reports */}
          <div className="mt-4">
            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
              최근 현장 제보 ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <p className="mt-1.5 text-xs text-slate-400">
                아직 현장 제보가 없습니다. 이용 후 첫 상태를 남겨 주세요!
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {reports.slice(0, 6).map((rep) => (
                  <li
                    key={rep.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${REPORT_STATUS_META[rep.status].badgeClass}`}
                        >
                          {REPORT_STATUS_META[rep.status].label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {rep.reporterName} · {new Date(rep.createdAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {rep.tip && (
                        <p className="mt-1 text-slate-700 dark:text-slate-200">{rep.tip}</p>
                      )}
                    </div>
                    {currentUserId === rep.ownerId && (
                      <button
                        type="button"
                        onClick={() => onDeleteReport(rep.id)}
                        aria-label="내 제보 삭제"
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isOwner && (
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onDeleteRestroom(selected.id)}
                className="flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> 내가 등록한 화장실 삭제
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Collapsed Emergency Hero Card + Expandable Nearby List
  return (
    <div className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 mx-auto max-w-2xl rounded-t-3xl border-t border-slate-200 bg-white/95 shadow-2xl backdrop-blur transition-all dark:border-slate-800 dark:bg-slate-900/95">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-5 pb-2 pt-3 text-left"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            주변 이용 가능 화장실 {restrooms.length}곳
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {expanded ? (
            <>
              지도 크게 보기 <ChevronDown className="h-4 w-4" />
            </>
          ) : (
            <>
              목록 펼치기 <ChevronUp className="h-4 w-4" />
            </>
          )}
        </span>
      </button>

      {!expanded && nearestOpen && (
        <div className="px-4 pb-4">
          <div
            onClick={() => onSelect(nearestOpen)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelect(nearestOpen)}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 transition hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  가장 가까운 곳
                </span>
                {nearestOpen.is24Hours && (
                  <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                    24시간
                  </span>
                )}
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {formatDistance(
                    haversineMeters(referencePoint, {
                      lat: nearestOpen.lat,
                      lng: nearestOpen.lng,
                    })
                  )}{' '}
                  · 도보{' '}
                  {estimateWalkMinutes(
                    haversineMeters(referencePoint, {
                      lat: nearestOpen.lat,
                      lng: nearestOpen.lng,
                    })
                  )}
                  분
                </span>
              </div>
              <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                {nearestOpen.name}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {nearestOpen.openingHoursText} · {nearestOpen.address}
              </p>
            </div>
            <a
              href={buildNavLinks(nearestOpen).kakao}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Navigation className="h-4 w-4" />
              <span className="mt-0.5 text-[11px]">바로가기</span>
            </a>
          </div>
        </div>
      )}

      {expanded && (
        <div className="max-h-[55vh] overflow-y-auto px-4 pb-5">
          {restrooms.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              현재 필터 조건에 맞는 화장실이 없습니다. 필터를 완화하거나 지도를 이동해 재검색해 보세요.
            </div>
          ) : (
            <ul className="space-y-2">
              {restrooms.map((item) => {
                const dist = haversineMeters(referencePoint, { lat: item.lat, lng: item.lng });
                const reports = reportsByRestroom[item.id] || [];
                const openNow = isRestroomOpenNow(item, reports);
                const latest = reports[0];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(false);
                        onSelect(item);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-left transition hover:border-emerald-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-700"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              openNow
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {openNow ? '열림' : '종료/주의'}
                          </span>
                          {item.is24Hours && (
                            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              24H
                            </span>
                          )}
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {CATEGORY_META[item.category].label}
                          </span>
                          {latest && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${REPORT_STATUS_META[latest.status].badgeClass}`}
                            >
                              {REPORT_STATUS_META[latest.status].shortLabel}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.address}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatDistance(dist)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          도보 {estimateWalkMinutes(dist)}분
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
