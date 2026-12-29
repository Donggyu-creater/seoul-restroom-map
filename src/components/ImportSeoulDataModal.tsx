import React, { useState } from 'react';
import { FileSpreadsheet, Upload, X, CheckCircle2 } from 'lucide-react';
import {
  type ParsedSeoulImportRecord,
  parseSeoulPublicDataText,
} from '../utils/seoulUtils';

interface ImportSeoulDataModalProps {
  onClose: () => void;
  onImportRecords: (records: ParsedSeoulImportRecord[]) => Promise<number>;
}

export function ImportSeoulDataModal({ onClose, onImportRecords }: ImportSeoulDataModalProps) {
  const [parsed, setParsed] = useState<ParsedSeoulImportRecord[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setImportedCount(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buf = await file.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buf);
      let records = parseSeoulPublicDataText(text);
      if (records.length === 0) {
        // Fallback for Korean government EUC-KR CSV files
        try {
          text = new TextDecoder('euc-kr').decode(buf);
          records = parseSeoulPublicDataText(text);
        } catch {
          // ignore unsupported decoder
        }
      }
      if (records.length === 0) {
        setError(
          '서울 범위 내 유효한 화장실 좌표(위도/경도)가 포함된 행을 찾지 못했습니다. 서울 열린데이터광장(OA-22586) 또는 공공데이터포털(전국공중화장실표준데이터) CSV/JSON 파일을 업로드해 주세요.'
        );
      }
      setParsed(records);
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일을 읽는 중 오류가 발생했습니다.');
      setParsed([]);
    }
  };

  const handleImport = async () => {
    if (parsed.length === 0) return;
    setError(null);
    setImporting(true);
    try {
      const count = await onImportRecords(parsed.slice(0, 100));
      setImportedCount(count);
    } catch (err) {
      setError(err instanceof Error ? err.message : '가져오기 중 오류가 발생했습니다.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              서울시 공공데이터 동기화
            </h2>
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

        <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          서울 열린데이터광장(<strong>OA-22586 서울시 공중화장실 위치정보</strong>) 또는
          공공데이터포털(<strong>전국공중화장실표준데이터</strong>)에서 내려받은 CSV(UTF-8/EUC-KR)나
          JSON 파일을 업로드하면 서울 좌표만 자동 필터링해 지도에 일괄 반영합니다.
        </p>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800/60">
          <Upload className="h-7 w-7 text-emerald-600" />
          <span className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            {fileName || 'CSV 또는 JSON 파일 선택'}
          </span>
          <span className="mt-1 text-xs text-slate-400">1회 최대 100건 일괄 등록 지원</span>
          <input
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {parsed.length > 0 && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="font-bold text-emerald-800 dark:text-emerald-300">
              서울 지역 화장실 {parsed.length}건 인식 완료 (상위 {Math.min(parsed.length, 100)}건 등록)
            </p>
            <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-slate-600 dark:text-slate-300">
              {parsed.slice(0, 6).map((item, idx) => (
                <li key={`${item.name}-${idx}`} className="truncate">
                  • {item.name} ({item.district} · {item.openingHoursText})
                </li>
              ))}
              {parsed.length > 6 && (
                <li className="text-slate-400">외 {parsed.length - 6}건...</li>
              )}
            </ul>
          </div>
        )}

        {importedCount !== null && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-100 p-3 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {importedCount}건의 공공데이터 화장실이 지도에 반영되었습니다!
          </div>
        )}

        {error && (
          <div role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            닫기
          </button>
          <button
            type="button"
            disabled={parsed.length === 0 || importing}
            onClick={handleImport}
            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {importing ? '동기화 중...' : '지도에 일괄 반영'}
          </button>
        </div>
      </div>
    </div>
  );
}
