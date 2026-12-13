import {Download, Flame, Snowflake, Upload} from 'lucide-react';
import React, {useRef, useState} from 'react';
import {formatDateKey} from '../lib/date';
import {validateBackupData} from '../lib/menuLogic';
import type {BackupPayload, Dish, HistoryRecord, Season, WeeklyMenu} from '../types';
import {PWAInstallSection} from './PWAInstallSection';

interface SettingsViewProps {
  selectedSeason: Season;
  dishes: Dish[];
  history: HistoryRecord[];
  weeklyMenus: WeeklyMenu[];
  onChangeSeason: (season: Season) => Promise<void>;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  selectedSeason,
  dishes,
  history,
  weeklyMenus,
  onChangeSeason,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{type: 'info' | 'error'; text: string} | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = () => {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      selectedSeason,
      dishes,
      history,
      weeklyMenus,
    };

    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `thuc-don-sao-luu-${formatDateKey(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setFeedback({
      type: 'info',
      text: 'Đã xuất tệp sao lưu JSON thành công.',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validation = validateBackupData(parsed);
      if (!validation.ok) {
        setFeedback({type: 'error', text: validation.error});
        return;
      }
      setPendingImport(validation.payload);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Không thể đọc tệp JSON. Vui lòng chọn đúng tệp sao lưu đã xuất từ ứng dụng.',
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBusy(true);
    try {
      await onImportBackup(pendingImport);
      setPendingImport(null);
      setFeedback({
        type: 'info',
        text: 'Đã khôi phục dữ liệu từ tệp sao lưu thành công.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Khôi phục dữ liệu thất bại. Dữ liệu hiện tại vẫn được giữ nguyên.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border p-3.5 text-sm leading-relaxed ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-[#CFE3DC] bg-[#EAF4F0] text-[#0F5C4D]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Chọn mùa */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-4">
        <h2 className="text-base font-bold text-neutral-900">Mùa đang áp dụng</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Chỉ đề xuất những món thuộc mùa đang chọn hoặc thuộc Cả hai mùa.
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangeSeason('hot')}
            className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border px-3 py-3 text-base font-semibold transition ${
              selectedSeason === 'hot'
                ? 'border-[#0F5C4D] bg-[#EAF4F0] text-[#0F5C4D]'
                : 'border-neutral-300 bg-white text-neutral-700'
            }`}
          >
            <Flame className="h-5 w-5" />
            <span>Mùa nóng</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeSeason('cold')}
            className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border px-3 py-3 text-base font-semibold transition ${
              selectedSeason === 'cold'
                ? 'border-[#0F5C4D] bg-[#EAF4F0] text-[#0F5C4D]'
                : 'border-neutral-300 bg-white text-neutral-700'
            }`}
          >
            <Snowflake className="h-5 w-5" />
            <span>Mùa lạnh</span>
          </button>
        </div>
      </section>

      {/* 2. Sao lưu JSON */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-4">
        <h2 className="text-base font-bold text-neutral-900">Sao lưu dữ liệu</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Dữ liệu được lưu trực tiếp trên thiết bị. Hãy xuất tệp JSON định kỳ để giữ bản sao an toàn.
        </p>

        <div className="mt-3.5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white transition active:scale-[0.99]"
          >
            <Download className="h-5 w-5" />
            <span>Xuất dữ liệu (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-base font-semibold text-neutral-900 transition hover:bg-neutral-100 active:scale-[0.99]"
          >
            <Upload className="h-5 w-5 text-[#0F5C4D]" />
            <span>Nhập lại tệp JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </section>

      {/* 3. PWA Install on iPhone */}
      <PWAInstallSection />

      {/* Confirm Backup Import Sheet */}
      {pendingImport && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe sm:rounded-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <h3 className="text-lg font-bold text-neutral-900">Xác nhận nhập dữ liệu</h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Tệp sao lưu hợp lệ gồm{' '}
              <strong className="text-neutral-900 tabular-nums">{pendingImport.dishes.length} món</strong>,{' '}
              <strong className="text-neutral-900 tabular-nums">{pendingImport.history.length} lượt ra món</strong> và{' '}
              <strong className="text-neutral-900 tabular-nums">{pendingImport.weeklyMenus.length} thực đơn tuần</strong>.
            </p>
            <p className="mt-2 text-sm text-amber-800">
              Lưu ý: Nhập dữ liệu sẽ thay thế toàn bộ dữ liệu đang có trên thiết bị này.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmImport}
                className="min-h-[48px] w-full rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white"
              >
                Đồng ý nhập dữ liệu
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingImport(null)}
                className="min-h-[48px] w-full rounded-xl bg-neutral-100 px-4 py-3 text-base font-semibold text-neutral-800"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
