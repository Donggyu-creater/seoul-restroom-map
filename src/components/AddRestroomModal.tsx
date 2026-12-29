import React, { useState } from 'react';
import { X, MapPin, ShieldAlert } from 'lucide-react';
import type { AccessType, LatLng, RestroomCategory, SubwayGateType } from '../types';
import { containsRawDoorCode, extractSeoulDistrict } from '../utils/seoulUtils';

interface AddRestroomModalProps {
  defaultCenter: LatLng;
  onClose: () => void;
  onSubmit: (payload: {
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
  }) => Promise<void>;
}

export function AddRestroomModal({ defaultCenter, onClose, onSubmit }: AddRestroomModalProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('서울특별시 ');
  const [lat, setLat] = useState(defaultCenter.lat.toFixed(6));
  const [lng, setLng] = useState(defaultCenter.lng.toFixed(6));
  const [category, setCategory] = useState<RestroomCategory>('building');
  const [subwayGateType, setSubwayGateType] = useState<SubwayGateType>('none');
  const [is24Hours, setIs24Hours] = useState(true);
  const [openHour, setOpenHour] = useState(7);
  const [closeHour, setCloseHour] = useState(23);
  const [accessType, setAccessType] = useState<AccessType>('free');
  const [accessTip, setAccessTip] = useState('');
  const [isGenderSeparated, setIsGenderSeparated] = useState(true);
  const [isWheelchairAccessible, setIsWheelchairAccessible] = useState(false);
  const [hasDiaperTable, setHasDiaperTable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedAddress = address.trim();
    const trimmedTip = accessTip.trim();
    const numLat = Number(lat);
    const numLng = Number(lng);

    if (!trimmedName || trimmedName.length > 120) {
      setError('화장실/건물 이름을 1~120자로 입력해 주세요.');
      return;
    }
    if (!trimmedAddress || trimmedAddress.length > 200) {
      setError('서울 주소를 입력해 주세요.');
      return;
    }
    if (
      !Number.isFinite(numLat) ||
      !Number.isFinite(numLng) ||
      numLat < 37.4 ||
      numLat > 37.72 ||
      numLng < 126.75 ||
      numLng > 127.2
    ) {
      setError('서울특별시 범위 내 유효한 좌표(위도 37.40~37.72, 경도 126.75~127.20)를 입력해 주세요.');
      return;
    }
    if (trimmedTip && containsRawDoorCode(trimmedTip)) {
      setError('보안 정책상 실제 도어락 비밀번호 숫자는 등록할 수 없습니다. 출입 안내 팁만 입력해 주세요.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: trimmedName,
        address: trimmedAddress,
        district: extractSeoulDistrict(trimmedAddress),
        lat: numLat,
        lng: numLng,
        category,
        subwayGateType: category === 'subway' ? (subwayGateType === 'none' ? 'outside' : subwayGateType) : 'none',
        is24Hours,
        openingHoursText: is24Hours
          ? '24시간 상시 개방'
          : `매일 ${String(openHour).padStart(2, '0')}:00 ~ ${String(closeHour).padStart(2, '0')}:00`,
        openHour: is24Hours ? 0 : openHour,
        closeHour: is24Hours ? 24 : closeHour,
        accessType,
        accessTip: trimmedTip,
        isGenderSeparated,
        isWheelchairAccessible,
        hasDiaperTable,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">새 화장실 제보</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              등록 즉시 지도에 반영되며 ‘사용자 제보’ 배지가 표시됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              화장실 / 건물명 *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 강남파이낸스센터 1층 개방화장실"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              주소 *
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="서울특별시 강남구 테헤란로 152"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" /> 위도 (현재 지도 중심)
              </label>
              <input
                type="number"
                step="0.000001"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                경도
              </label>
              <input
                type="number"
                step="0.000001"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                구분
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RestroomCategory)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="building">건물·상가 개방화장실</option>
                <option value="public">공중화장실</option>
                <option value="subway">지하철역 화장실</option>
                <option value="park">공원·광장</option>
              </select>
            </div>
            {category === 'subway' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  개찰구 위치
                </label>
                <select
                  value={subwayGateType === 'none' ? 'outside' : subwayGateType}
                  onChange={(e) => setSubwayGateType(e.target.value as SubwayGateType)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="outside">개찰구 밖 (교통카드 불필요)</option>
                  <option value="inside">개찰구 안</option>
                </select>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={is24Hours}
                onChange={(e) => setIs24Hours(e.target.checked)}
                className="h-4 w-4 rounded text-emerald-600"
              />
              24시간 연중무휴 개방
            </label>
            {!is24Hours && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={openHour}
                  onChange={(e) => setOpenHour(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                />
                <span>시 ~</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={closeHour}
                  onChange={(e) => setCloseHour(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                />
                <span>시</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              출입 방식
            </label>
            <select
              value={accessType}
              onChange={(e) => setAccessType(e.target.value as AccessType)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="free">자유 출입 (비밀번호 없음)</option>
              <option value="key_or_code">비밀번호·열쇠 필요</option>
              <option value="ask_staff">영수증 표기 · 카운터 문의</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              출입 팁 (선택)
            </label>
            <input
              type="text"
              maxLength={200}
              value={accessTip}
              onChange={(e) => setAccessTip(e.target.value)}
              placeholder="예: 건물 정문 로비 오른쪽 복도 끝, 영수증 하단 안내"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              법적 분쟁 방지를 위해 실제 도어락 비밀번호 숫자는 공유하지 마세요.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isGenderSeparated}
                onChange={(e) => setIsGenderSeparated(e.target.checked)}
                className="h-4 w-4 rounded text-emerald-600"
              />
              남녀분리
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isWheelchairAccessible}
                onChange={(e) => setIsWheelchairAccessible(e.target.checked)}
                className="h-4 w-4 rounded text-emerald-600"
              />
              장애인용
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={hasDiaperTable}
                onChange={(e) => setHasDiaperTable(e.target.checked)}
                className="h-4 w-4 rounded text-emerald-600"
              />
              기저귀교환대
            </label>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? '등록 중...' : '지도에 바로 등록하기'}
          </button>
        </form>
      </div>
    </div>
  );
}
