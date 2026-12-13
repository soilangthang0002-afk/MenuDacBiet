import {PauseCircle, Pencil, PlayCircle, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {createId, getSeasonLabel, getStatusLabel} from '../lib/menuLogic';
import type {Dish, DishSeason, DishStatus} from '../types';

interface DishListViewProps {
  dishes: Dish[];
  onSaveDish: (dish: Dish) => Promise<void>;
  onDeleteDish: (dishId: string) => Promise<void>;
}

type SeasonFilter = 'all' | DishSeason;

export const DishListView: React.FC<DishListViewProps> = ({
  dishes,
  onSaveDish,
  onDeleteDish,
}) => {
  const [filter, setFilter] = useState<SeasonFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [seasonInput, setSeasonInput] = useState<DishSeason>('both');
  const [statusInput, setStatusInput] = useState<DishStatus>('normal');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Dish | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dishes
      .filter((d) => {
        if (filter !== 'all' && d.season !== filter) return false;
        if (q && !d.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'normal' ? -1 : 1;
        return a.name.localeCompare(b.name, 'vi');
      });
  }, [dishes, filter, searchQuery]);

  const openAddSheet = () => {
    setEditingDish(null);
    setNameInput('');
    setSeasonInput('both');
    setStatusInput('normal');
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditSheet = (dish: Dish) => {
    setEditingDish(dish);
    setNameInput(dish.name);
    setSeasonInput(dish.season);
    setStatusInput(dish.status);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFormError('Vui lòng nhập tên món.');
      return;
    }

    const duplicate = dishes.find(
      (d) => d.id !== editingDish?.id && d.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setFormError('Tên món này đã có trong danh sách.');
      return;
    }

    const now = Date.now();
    const dishToSave: Dish = editingDish
      ? {
          ...editingDish,
          name: trimmed,
          season: seasonInput,
          status: statusInput,
          updatedAt: now,
        }
      : {
          id: createId(),
          name: trimmed,
          season: seasonInput,
          status: 'normal',
          createdAt: now,
          updatedAt: now,
        };

    setBusy(true);
    try {
      await onSaveDish(dishToSave);
      setEditorOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (dish: Dish) => {
    setBusy(true);
    try {
      await onSaveDish({
        ...dish,
        status: dish.status === 'normal' ? 'unavailable' : 'normal',
        updatedAt: Date.now(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await onDeleteDish(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const normalCount = dishes.filter((d) => d.status === 'normal').length;
  const unavailableCount = dishes.length - normalCount;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-neutral-600 tabular-nums">
              Tổng: <strong className="text-neutral-900">{dishes.length}</strong> món · Bình thường: <strong className="text-[#0F5C4D]">{normalCount}</strong> · Tạm hết: <strong className="text-amber-700">{unavailableCount}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddSheet}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white transition active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" />
          <span>Thêm món mới</span>
        </button>

        {dishes.length > 0 && (
          <>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên món..."
                className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pr-4 pl-10 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-neutral-100 p-1">
              {(
                [
                  ['all', 'Tất cả'],
                  ['hot', 'Mùa nóng'],
                  ['cold', 'Mùa lạnh'],
                  ['both', 'Cả hai'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={`min-h-[40px] rounded-lg px-1.5 py-1.5 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                    filter === value
                      ? 'bg-white text-neutral-900 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {dishes.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center">
          <p className="text-base font-semibold text-neutral-900">Chưa có món ăn nào</p>
          <p className="mt-1.5 text-sm text-neutral-600">
            Hãy thêm ít nhất 6 món phù hợp theo mùa để tạo thực đơn xoay vòng hàng tuần.
          </p>
        </div>
      ) : filteredDishes.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center">
          <p className="text-sm text-neutral-600">Không tìm thấy món nào phù hợp bộ lọc.</p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white px-4">
          {filteredDishes.map((dish) => {
            const isUnavailable = dish.status === 'unavailable';
            return (
              <div key={dish.id} className="py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[17px] font-semibold leading-snug ${
                        isUnavailable ? 'text-neutral-400 line-through' : 'text-neutral-900'
                      }`}
                    >
                      {dish.name}
                    </p>
                    <p className="mt-1 text-sm text-neutral-600">
                      <span>{getSeasonLabel(dish.season)}</span>
                      <span aria-hidden="true"> · </span>
                      <span className={isUnavailable ? 'font-medium text-amber-700' : 'text-neutral-600'}>
                        {getStatusLabel(dish.status)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleStatus(dish)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition active:scale-[0.98] ${
                      isUnavailable
                        ? 'border-[#CFE3DC] bg-[#EAF4F0] text-[#0F5C4D]'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {isUnavailable ? (
                      <>
                        <PlayCircle className="h-4 w-4" />
                        <span>Mở lại</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-4 w-4" />
                        <span>Tạm hết</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditSheet(dish)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-50 active:scale-[0.98]"
                  >
                    <Pencil className="h-4 w-4 text-neutral-600" />
                    <span>Sửa</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(dish)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 active:scale-[0.98]"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Dish Sheet */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe sm:rounded-2xl"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <h3 className="text-lg font-bold text-neutral-900">
              {editingDish ? 'Sửa món ăn' : 'Thêm món ăn mới'}
            </h3>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="dish-name-input" className="block text-sm font-semibold text-neutral-800">
                  Tên món
                </label>
                <input
                  id="dish-name-input"
                  type="text"
                  autoFocus
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="Ví dụ: Canh chua cá lóc"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-[#0F5C4D] focus:outline-none"
                />
              </div>

              <div>
                <p className="text-sm font-semibold text-neutral-800">Mùa áp dụng</p>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      ['hot', 'Mùa nóng'],
                      ['cold', 'Mùa lạnh'],
                      ['both', 'Cả hai'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSeasonInput(val)}
                      className={`min-h-[48px] rounded-xl border px-2 py-2.5 text-sm font-semibold transition ${
                        seasonInput === val
                          ? 'border-[#0F5C4D] bg-[#EAF4F0] text-[#0F5C4D]'
                          : 'border-neutral-300 bg-white text-neutral-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {editingDish && (
                <div>
                  <p className="text-sm font-semibold text-neutral-800">Trạng thái</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStatusInput('normal')}
                      className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        statusInput === 'normal'
                          ? 'border-[#0F5C4D] bg-[#EAF4F0] text-[#0F5C4D]'
                          : 'border-neutral-300 bg-white text-neutral-700'
                      }`}
                    >
                      Bình thường
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusInput('unavailable')}
                      className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        statusInput === 'unavailable'
                          ? 'border-amber-600 bg-amber-50 text-amber-800'
                          : 'border-neutral-300 bg-white text-neutral-700'
                      }`}
                    >
                      Tạm hết
                    </button>
                  </div>
                </div>
              )}

              {formError && (
                <p className="text-sm font-medium text-red-700">{formError}</p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="submit"
                disabled={busy}
                className="min-h-[48px] w-full rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white"
              >
                {editingDish ? 'Lưu thay đổi' : 'Thêm món'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditorOpen(false)}
                className="min-h-[48px] w-full rounded-xl bg-neutral-100 px-4 py-3 text-base font-semibold text-neutral-800"
              >
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Sheet */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe sm:rounded-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <h3 className="text-lg font-bold text-neutral-900">
              Xóa món "{deleteTarget.name}"?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Món ăn sẽ bị xóa khỏi danh sách, nhưng toàn bộ lịch sử các lần đã ra trước đây vẫn được giữ nguyên.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="min-h-[48px] w-full rounded-xl bg-red-600 px-4 py-3 text-base font-semibold text-white"
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTarget(null)}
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
