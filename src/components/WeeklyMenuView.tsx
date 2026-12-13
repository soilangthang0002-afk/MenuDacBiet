import {
  ArrowLeftRight,
  Calendar,
  Check,
  Lock,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {
  addDays,
  formatDateTimeVi,
  formatDateVi,
  formatShortDateVi,
  formatWeekRangeVi,
  getMondayOfWeek,
  getNextMonday,
  getWeekdayNameVi,
  isSunday,
} from '../lib/date';
import {
  findReplacementForLockedSlot,
  getEligibleDishes,
  getLastServedMap,
  getReplacementCandidatesForDraftSlot,
  getSeasonLabel,
  proposeWeeklyMenu,
} from '../lib/menuLogic';
import type {Dish, HistoryRecord, Season, WeeklyMenu} from '../types';

interface WeeklyMenuViewProps {
  dishes: Dish[];
  history: HistoryRecord[];
  weeklyMenus: WeeklyMenu[];
  selectedSeason: Season;
  today: Date;
  onSaveMenu: (menu: WeeklyMenu) => Promise<void>;
  onRecordServed: (dishId: string, dishName: string, weekStart: string, slotIndex: number) => Promise<void>;
  onGoToDishes: () => void;
}

type WeekTarget = 'next' | 'current';

export const WeeklyMenuView: React.FC<WeeklyMenuViewProps> = ({
  dishes,
  history,
  weeklyMenus,
  selectedSeason,
  today,
  onSaveMenu,
  onRecordServed,
  onGoToDishes,
}) => {
  const todayIsSunday = isSunday(today);
  const currentMonday = getMondayOfWeek(today);
  const nextMonday = getNextMonday(today);

  // Vào Chủ nhật mặc định mở tuần tiếp theo để lập thực đơn; T2-T7 mặc định mở tuần hiện tại
  const [weekTarget, setWeekTarget] = useState<WeekTarget>(todayIsSunday ? 'next' : 'current');

  useEffect(() => {
    setWeekTarget(todayIsSunday ? 'next' : 'current');
  }, [todayIsSunday]);
  const [feedback, setFeedback] = useState<{type: 'info' | 'error'; text: string} | null>(null);
  const [draftPickSlot, setDraftPickSlot] = useState<number | null>(null);
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const [lockedReplacePreview, setLockedReplacePreview] = useState<{
    slotIndex: number;
    oldName: string;
    newDish: Dish;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const activeWeekStart = weekTarget === 'next' ? nextMonday : currentMonday;
  const activeMenu = useMemo(
    () => weeklyMenus.find((m) => m.weekStart === activeWeekStart),
    [weeklyMenus, activeWeekStart],
  );

  const dishMap = useMemo(() => {
    const map = new Map<string, Dish>();
    for (const d of dishes) map.set(d.id, d);
    return map;
  }, [dishes]);

  const lastServedMap = useMemo(() => getLastServedMap(history), [history]);
  const eligibleDishes = useMemo(
    () => getEligibleDishes(dishes, selectedSeason),
    [dishes, selectedSeason],
  );

  // Vào Chủ nhật được phép tạo đề xuất cho tuần tiếp theo.
  // Nếu ở T2-T7 mà tuần này chưa từng chốt, vẫn cho phép lập tuần này để tiện dùng ngay lần đầu;
  // còn tuần tiếp theo chỉ mở đề xuất khi đến Chủ nhật.
  const canCreateForActiveWeek =
    weekTarget === 'next' ? todayIsSunday : !activeMenu?.locked;

  const sundayOfCurrentWeek = addDays(currentMonday, 6);

  const handlePropose = async () => {
    if (activeMenu?.locked) return;
    if (weekTarget === 'next' && !todayIsSunday) {
      setFeedback({
        type: 'error',
        text: `Đề xuất cho tuần tới chỉ mở vào Chủ nhật (${formatShortDateVi(sundayOfCurrentWeek)}).`,
      });
      return;
    }

    const result = proposeWeeklyMenu(dishes, history, selectedSeason, activeWeekStart);
    if (!result.ok) {
      setFeedback({
        type: 'error',
        text: `Không đủ 6 món hợp lệ cho ${getSeasonLabel(selectedSeason)}. Còn thiếu ${result.missingCount} món (hiện có ${result.availableCount}/6 món).`,
      });
      return;
    }

    setBusy(true);
    try {
      await onSaveMenu(result.menu);
      setFeedback({
        type: 'info',
        text: 'Đã tạo đề xuất 6 món. Bạn có thể đổi món trước khi chốt.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDraftReplacement = async (slotIndex: number, replacement: Dish) => {
    if (!activeMenu || activeMenu.locked) return;
    const updatedSlots = activeMenu.slots.map((slot, idx) =>
      idx === slotIndex
        ? {
            ...slot,
            dishId: replacement.id,
            dishNameSnapshot: replacement.name,
            servedAt: undefined,
          }
        : slot,
    );
    setBusy(true);
    try {
      await onSaveMenu({
        ...activeMenu,
        updatedAt: Date.now(),
        slots: updatedSlots,
      });
      setDraftPickSlot(null);
      setFeedback({type: 'info', text: `Đã đổi sang món "${replacement.name}".`});
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmLock = async () => {
    if (!activeMenu || activeMenu.locked) return;
    setBusy(true);
    try {
      await onSaveMenu({
        ...activeMenu,
        locked: true,
        lockedAt: Date.now(),
        updatedAt: Date.now(),
      });
      setLockConfirmOpen(false);
      setFeedback({
        type: 'info',
        text: 'Đã chốt cố định thực đơn tuần này.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePrepareLockedReplace = (slotIndex: number) => {
    if (!activeMenu || !activeMenu.locked) return;
    const currentSlot = activeMenu.slots[slotIndex];
    const currentDish = dishMap.get(currentSlot.dishId);
    const oldName = currentDish?.name ?? currentSlot.dishNameSnapshot;

    const candidate = findReplacementForLockedSlot(
      dishes,
      history,
      activeMenu,
      slotIndex,
      selectedSeason,
    );

    if (!candidate) {
      setFeedback({
        type: 'error',
        text: `Không còn món hợp lệ nào khác cho ${getSeasonLabel(selectedSeason)} để thay thế (đã loại món Tạm hết và 5 món còn lại).`,
      });
      return;
    }

    setLockedReplacePreview({slotIndex, oldName, newDish: candidate});
  };

  const handleConfirmLockedReplace = async () => {
    if (!activeMenu || !activeMenu.locked || !lockedReplacePreview) return;
    const {slotIndex, newDish} = lockedReplacePreview;

    const updatedSlots = activeMenu.slots.map((slot, idx) =>
      idx === slotIndex
        ? {
            batch: slot.batch,
            dishId: newDish.id,
            dishNameSnapshot: newDish.name,
            servedAt: undefined,
          }
        : slot,
    );

    setBusy(true);
    try {
      await onSaveMenu({
        ...activeMenu,
        updatedAt: Date.now(),
        slots: updatedSlots,
      });
      setLockedReplacePreview(null);
      setFeedback({
        type: 'info',
        text: `Đã thay vị trí ${slotIndex + 1} sang "${newDish.name}".`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleServeSlot = async (slotIndex: number) => {
    if (!activeMenu || !activeMenu.locked) return;
    const slot = activeMenu.slots[slotIndex];
    const currentDish = dishMap.get(slot.dishId);
    const dishName = currentDish?.name ?? slot.dishNameSnapshot;

    setBusy(true);
    try {
      await onRecordServed(slot.dishId, dishName, activeMenu.weekStart, slotIndex);
      setFeedback({
        type: 'info',
        text: `Đã ghi nhận ra món "${dishName}".`,
      });
    } finally {
      setBusy(false);
    }
  };

  const draftCandidates = useMemo(() => {
    if (draftPickSlot === null || !activeMenu || activeMenu.locked) return [];
    return getReplacementCandidatesForDraftSlot(
      dishes,
      history,
      activeMenu,
      draftPickSlot,
      selectedSeason,
    );
  }, [draftPickSlot, activeMenu, dishes, history, selectedSeason]);

  const renderSlotCard = (slotIndex: number) => {
    if (!activeMenu) return null;
    const slot = activeMenu.slots[slotIndex];
    const dish = dishMap.get(slot.dishId);
    const displayName = dish?.name ?? slot.dishNameSnapshot;
    const isUnavailable = dish?.status === 'unavailable';
    const isDeleted = !dish;
    const isServed = typeof slot.servedAt === 'number';

    return (
      <div
        key={`${activeMenu.weekStart}-${slotIndex}`}
        className="border-b border-neutral-200 py-3.5 last:border-b-0"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-xs font-medium text-neutral-500 tabular-nums">
                Món {(slotIndex % 3) + 1}
              </span>
              {isServed && slot.servedAt && (
                <span className="text-xs font-medium text-[#0F5C4D] tabular-nums">
                  · Đã ra: {formatDateTimeVi(slot.servedAt)}
                </span>
              )}
            </div>
            <p className="mt-1 text-[17px] font-semibold leading-snug text-neutral-900">
              {displayName}
            </p>
            {(isUnavailable || isDeleted) && (
              <p className="mt-0.5 text-xs text-amber-700">
                {isDeleted ? 'Món này đã bị xóa khỏi danh sách' : 'Món này đang Tạm hết'}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!activeMenu.locked ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setFeedback(null);
                setDraftPickSlot(slotIndex);
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-100 active:scale-[0.98]"
            >
              <ArrowLeftRight className="h-4 w-4 text-neutral-600" />
              <span>Đổi món</span>
            </button>
          ) : (
            <>
              {isServed ? (
                <div className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EAF4F0] px-3.5 py-2 text-sm font-semibold text-[#0F5C4D]">
                  <Check className="h-4 w-4" />
                  <span>Đã ra món</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleServeSlot(slotIndex)}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white transition active:scale-[0.98]"
                >
                  <Check className="h-4 w-4" />
                  <span>Đã ra món</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setFeedback(null);
                  handlePrepareLockedReplace(slotIndex);
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-50 active:scale-[0.98]"
              >
                <ArrowLeftRight className="h-4 w-4 text-neutral-600" />
                <span>Thay món</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header info & Week Switcher */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-neutral-600">
            Hôm nay: <span className="font-medium text-neutral-900">{getWeekdayNameVi(today)}, {formatDateVi(today.getTime())}</span>
          </p>
          <p className="text-sm font-medium text-[#0F5C4D]">
            {getSeasonLabel(selectedSeason)}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-neutral-100 p-1">
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setWeekTarget('current');
            }}
            className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition ${
              weekTarget === 'current'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Tuần này
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setWeekTarget('next');
            }}
            className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition ${
              weekTarget === 'next'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Tuần tới{todayIsSunday ? ' (Chủ nhật)' : ''}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3 text-sm">
          <div className="flex items-center gap-2 text-neutral-800">
            <Calendar className="h-4 w-4 text-neutral-500" />
            <span className="font-medium tabular-nums">
              Thứ 2 – Chủ nhật: {formatWeekRangeVi(activeWeekStart)}
            </span>
          </div>
          {activeMenu && (
            <span
              className={`text-xs font-semibold ${
                activeMenu.locked ? 'text-[#0F5C4D]' : 'text-amber-700'
              }`}
            >
              {activeMenu.locked ? 'Đã chốt cố định' : 'Đề xuất chưa chốt'}
            </span>
          )}
        </div>
      </div>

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

      {/* Case 1: No menu yet for activeWeekStart */}
      {!activeMenu && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          {weekTarget === 'next' && !todayIsSunday ? (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-neutral-900">
                Chưa đến ngày lập thực đơn tuần tới
              </h2>
              <p className="text-sm leading-relaxed text-neutral-600">
                Theo quy tắc xoay vòng, việc tạo đề xuất thực đơn cho tuần tiếp theo (bắt đầu từ Thứ 2 ngày{' '}
                <span className="font-medium text-neutral-900 tabular-nums">
                  {formatShortDateVi(nextMonday)}
                </span>
                ) sẽ mở vào <strong>Chủ nhật ({formatShortDateVi(sundayOfCurrentWeek)})</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-neutral-900">
                  {weekTarget === 'next'
                    ? 'Đề xuất thực đơn tuần tới'
                    : 'Chưa có thực đơn tuần này'}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600">
                  Hệ thống sẽ chọn 6 món không trùng nhau (3 món Thứ 2 – Thứ 4, 3 món Thứ 5 – Chủ nhật), ưu tiên món chưa từng ra hoặc lâu chưa ra nhất theo{' '}
                  <strong className="text-neutral-800">{getSeasonLabel(selectedSeason)}</strong>.
                </p>
                <p className="mt-2 text-sm text-neutral-600 tabular-nums">
                  Số món hợp lệ hiện có:{' '}
                  <strong className={eligibleDishes.length >= 6 ? 'text-[#0F5C4D]' : 'text-amber-700'}>
                    {eligibleDishes.length}/6 món
                  </strong>
                </p>
              </div>

              {eligibleDishes.length < 6 ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                    Cần thêm ít nhất <strong>{6 - eligibleDishes.length} món</strong> hợp lệ (không Tạm hết, thuộc {getSeasonLabel(selectedSeason)} hoặc Cả hai mùa) để đủ 6 món không trùng.
                  </div>
                  <button
                    type="button"
                    onClick={onGoToDishes}
                    className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white transition active:scale-[0.99]"
                  >
                    Thêm món vào danh sách
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy || !canCreateForActiveWeek}
                  onClick={handlePropose}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white transition active:scale-[0.99]"
                >
                  <Sparkles className="h-5 w-5" />
                  <span>Tạo đề xuất thực đơn (6 món)</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Case 2: Menu exists (draft or locked) */}
      {activeMenu && (
        <>
          {!activeMenu.locked && activeMenu.season !== selectedSeason && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              Bản đề xuất này đang lập theo <strong>{getSeasonLabel(activeMenu.season)}</strong>. Bạn vừa đổi cài đặt sang <strong>{getSeasonLabel(selectedSeason)}</strong>, hãy nhấn <strong>Đề xuất lại toàn bộ</strong> nếu muốn cập nhật theo mùa mới.
            </div>
          )}

          {/* Batch 1: Mon - Wed */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-4">
            <div className="border-b border-neutral-200 pb-3">
              <h2 className="text-base font-bold text-neutral-900">Đợt 1: Thứ 2 – Thứ 4</h2>
              <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                {formatShortDateVi(activeMenu.weekStart)} – {formatShortDateVi(addDays(activeMenu.weekStart, 2))} · 3 món
              </p>
            </div>
            <div>
              {[0, 1, 2].map((idx) => renderSlotCard(idx))}
            </div>
          </section>

          {/* Batch 2: Thu - Sun */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-4">
            <div className="border-b border-neutral-200 pb-3">
              <h2 className="text-base font-bold text-neutral-900">Đợt 2: Thứ 5 – Chủ nhật</h2>
              <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                {formatShortDateVi(addDays(activeMenu.weekStart, 3))} – {formatShortDateVi(addDays(activeMenu.weekStart, 6))} · 3 món
              </p>
            </div>
            <div>
              {[3, 4, 5].map((idx) => renderSlotCard(idx))}
            </div>
          </section>

          {/* Draft Actions: ONLY visible when NOT locked */}
          {!activeMenu.locked && (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setLockConfirmOpen(true)}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white shadow-sm transition active:scale-[0.99]"
              >
                <Lock className="h-5 w-5" />
                <span>Chốt thực đơn</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handlePropose}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base font-semibold text-neutral-800 transition hover:bg-neutral-50 active:scale-[0.99]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Đề xuất lại toàn bộ</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Draft Slot Picker Sheet */}
      {draftPickSlot !== null && activeMenu && !activeMenu.locked && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-t-3xl bg-white sm:rounded-2xl">
            <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <div className="border-b border-neutral-200 px-5 py-3.5">
              <h3 className="text-lg font-bold text-neutral-900">
                Chọn món thay thế (Món {(draftPickSlot % 3) + 1})
              </h3>
              <p className="mt-0.5 text-sm text-neutral-600">
                Đã lọc theo {getSeasonLabel(selectedSeason)}, loại món Tạm hết và món đã có trong tuần.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-2">
              {draftCandidates.length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-600">
                  Không còn món hợp lệ nào khác để đổi.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {draftCandidates.map((candidate) => {
                    const lastServed = lastServedMap.get(candidate.id);
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectDraftReplacement(draftPickSlot, candidate)}
                        className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left transition active:bg-neutral-50"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-semibold text-neutral-900">
                            {candidate.name}
                          </p>
                          <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                            {getSeasonLabel(candidate.season)} ·{' '}
                            {lastServed ? `Lần gần nhất: ${formatDateVi(lastServed)}` : 'Chưa từng ra'}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-[#0F5C4D]">
                          Chọn
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-neutral-200 p-4 pb-safe">
              <button
                type="button"
                onClick={() => setDraftPickSlot(null)}
                className="min-h-[48px] w-full rounded-xl bg-neutral-100 px-4 py-3 text-base font-semibold text-neutral-800"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Lock Sheet */}
      {lockConfirmOpen && activeMenu && !activeMenu.locked && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe sm:rounded-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <h3 className="text-lg font-bold text-neutral-900">
              Chốt thực đơn tuần {formatWeekRangeVi(activeMenu.weekStart)}?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Mỗi tuần chỉ được chốt một lần. Sau khi chốt, 6 món sẽ được lưu cố định và không thể tạo lại đề xuất mới cho tuần này.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmLock}
                className="min-h-[48px] w-full rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white"
              >
                Xác nhận chốt thực đơn
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setLockConfirmOpen(false)}
                className="min-h-[48px] w-full rounded-xl bg-neutral-100 px-4 py-3 text-base font-semibold text-neutral-800"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Locked Single-Slot Replacement Sheet */}
      {lockedReplacePreview && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe sm:rounded-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <h3 className="text-lg font-bold text-neutral-900">
              Thay món ở vị trí {lockedReplacePreview.slotIndex + 1}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              5 món còn lại trong tuần được giữ nguyên. Món thay thế được chọn tự động theo mùa và ưu tiên lâu chưa ra nhất:
            </p>

            <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
              <p className="text-xs text-neutral-500">Món hiện tại</p>
              <p className="text-base font-medium text-neutral-700 line-through">
                {lockedReplacePreview.oldName}
              </p>
              <p className="mt-2.5 text-xs text-[#0F5C4D]">Thay bằng món mới</p>
              <p className="text-lg font-bold text-neutral-900">
                {lockedReplacePreview.newDish.name}
              </p>
              <p className="mt-0.5 text-xs text-neutral-600 tabular-nums">
                {getSeasonLabel(lockedReplacePreview.newDish.season)} ·{' '}
                {lastServedMap.has(lockedReplacePreview.newDish.id)
                  ? `Lần ra gần nhất: ${formatDateVi(lastServedMap.get(lockedReplacePreview.newDish.id)!)}`
                  : 'Chưa từng ra'}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmLockedReplace}
                className="min-h-[48px] w-full rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white"
              >
                Xác nhận thay món
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setLockedReplacePreview(null)}
                className="min-h-[48px] w-full rounded-xl bg-neutral-100 px-4 py-3 text-base font-semibold text-neutral-800"
              >
                Giữ món cũ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
