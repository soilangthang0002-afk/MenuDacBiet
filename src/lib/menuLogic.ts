import type {
  BackupPayload,
  Dish,
  DishSeason,
  DishStatus,
  HistoryRecord,
  MenuSlot,
  Season,
  WeeklyMenu,
} from '../types';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getSeasonLabel(season: DishSeason | Season): string {
  if (season === 'hot') return 'Mùa nóng';
  if (season === 'cold') return 'Mùa lạnh';
  return 'Cả hai mùa';
}

export function getStatusLabel(status: DishStatus): string {
  return status === 'unavailable' ? 'Tạm hết' : 'Bình thường';
}

export function isDishMatchingSeason(dish: Dish, selectedSeason: Season): boolean {
  return dish.season === selectedSeason || dish.season === 'both';
}

export function getEligibleDishes(dishes: Dish[], selectedSeason: Season): Dish[] {
  return dishes.filter(
    (dish) => dish.status === 'normal' && isDishMatchingSeason(dish, selectedSeason),
  );
}

export function getLastServedMap(history: HistoryRecord[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of history) {
    const prev = map.get(item.dishId);
    if (prev === undefined || item.servedAt > prev) {
      map.set(item.dishId, item.servedAt);
    }
  }
  return map;
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sortDishesByRotationPriority(
  dishes: Dish[],
  lastServedMap: Map<string, number>,
  randomizeTies: boolean,
): Dish[] {
  const neverServed: Dish[] = [];
  const served: Dish[] = [];

  for (const dish of dishes) {
    if (!lastServedMap.has(dish.id)) {
      neverServed.push(dish);
    } else {
      served.push(dish);
    }
  }

  if (randomizeTies) {
    shuffleInPlace(neverServed);
  } else {
    neverServed.sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name, 'vi'));
  }

  served.sort((a, b) => {
    const timeA = lastServedMap.get(a.id) ?? 0;
    const timeB = lastServedMap.get(b.id) ?? 0;
    if (timeA !== timeB) {
      return timeA - timeB; // Lâu nhất lên đầu
    }
    return a.createdAt - b.createdAt || a.name.localeCompare(b.name, 'vi');
  });

  return [...neverServed, ...served];
}

export type ProposalResult =
  | {
      ok: true;
      menu: WeeklyMenu;
    }
  | {
      ok: false;
      availableCount: number;
      missingCount: number;
    };

export function proposeWeeklyMenu(
  dishes: Dish[],
  history: HistoryRecord[],
  selectedSeason: Season,
  weekStart: string,
): ProposalResult {
  const eligible = getEligibleDishes(dishes, selectedSeason);

  if (eligible.length < 6) {
    return {
      ok: false,
      availableCount: eligible.length,
      missingCount: 6 - eligible.length,
    };
  }

  const lastServedMap = getLastServedMap(history);
  const prioritized = sortDishesByRotationPriority(eligible, lastServedMap, true);
  const chosen = prioritized.slice(0, 6);
  const now = Date.now();

  const slots: MenuSlot[] = chosen.map((dish, index) => ({
    batch: index < 3 ? 1 : 2,
    dishId: dish.id,
    dishNameSnapshot: dish.name,
  }));

  return {
    ok: true,
    menu: {
      weekStart,
      season: selectedSeason,
      locked: false,
      createdAt: now,
      updatedAt: now,
      slots,
    },
  };
}

export function findReplacementForLockedSlot(
  dishes: Dish[],
  history: HistoryRecord[],
  menu: WeeklyMenu,
  slotIndex: number,
  selectedSeason: Season,
): Dish | null {
  const excludedIds = new Set(menu.slots.map((s) => s.dishId));
  const candidates = getEligibleDishes(dishes, selectedSeason).filter(
    (dish) => !excludedIds.has(dish.id),
  );

  if (candidates.length === 0) {
    return null;
  }

  const lastServedMap = getLastServedMap(history);
  const prioritized = sortDishesByRotationPriority(candidates, lastServedMap, false);
  return prioritized[0] ?? null;
}

export function getReplacementCandidatesForDraftSlot(
  dishes: Dish[],
  history: HistoryRecord[],
  menu: WeeklyMenu,
  slotIndex: number,
  selectedSeason: Season,
): Dish[] {
  const otherIds = new Set(
    menu.slots
      .filter((_, idx) => idx !== slotIndex)
      .map((slot) => slot.dishId),
  );
  const currentId = menu.slots[slotIndex]?.dishId;

  const candidates = getEligibleDishes(dishes, selectedSeason).filter(
    (dish) => !otherIds.has(dish.id) && dish.id !== currentId,
  );

  const lastServedMap = getLastServedMap(history);
  return sortDishesByRotationPriority(candidates, lastServedMap, false);
}

export interface BackupValidationResult {
  ok: true;
  payload: BackupPayload;
}

export interface BackupValidationError {
  ok: false;
  error: string;
}

const VALID_DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function validateBackupData(
  raw: unknown,
): BackupValidationResult | BackupValidationError {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {ok: false, error: 'Tệp JSON không đúng cấu trúc đối tượng sao lưu.'};
  }

  const obj = raw as Record<string, unknown>;

  if (obj.selectedSeason !== 'hot' && obj.selectedSeason !== 'cold') {
    return {ok: false, error: 'Giá trị mùa đang chọn trong tệp không hợp lệ.'};
  }

  if (!Array.isArray(obj.dishes)) {
    return {ok: false, error: 'Thiếu danh sách món ăn hợp lệ trong tệp.'};
  }
  if (!Array.isArray(obj.history)) {
    return {ok: false, error: 'Thiếu lịch sử ra món hợp lệ trong tệp.'};
  }
  if (!Array.isArray(obj.weeklyMenus)) {
    return {ok: false, error: 'Thiếu danh sách thực đơn tuần hợp lệ trong tệp.'};
  }

  const dishes: Dish[] = [];
  const dishIds = new Set<string>();
  for (let i = 0; i < obj.dishes.length; i++) {
    const item = obj.dishes[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return {ok: false, error: `Món ăn thứ ${i + 1} không hợp lệ.`};
    }
    if (typeof item.id !== 'string' || !item.id.trim()) {
      return {ok: false, error: `Món ăn thứ ${i + 1} thiếu mã định danh.`};
    }
    if (dishIds.has(item.id)) {
      return {ok: false, error: `Phát hiện mã món trùng lặp (${item.id}).`};
    }
    dishIds.add(item.id);
    if (typeof item.name !== 'string' || !item.name.trim()) {
      return {ok: false, error: `Món ăn thứ ${i + 1} thiếu tên món.`};
    }
    if (item.season !== 'hot' && item.season !== 'cold' && item.season !== 'both') {
      return {ok: false, error: `Mùa của món "${item.name}" không hợp lệ.`};
    }
    if (item.status !== 'normal' && item.status !== 'unavailable') {
      return {ok: false, error: `Trạng thái của món "${item.name}" không hợp lệ.`};
    }
    const createdAt =
      typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now();
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
        ? item.updatedAt
        : createdAt;

    dishes.push({
      id: item.id,
      name: item.name.trim(),
      season: item.season,
      status: item.status,
      createdAt,
      updatedAt,
    });
  }

  const history: HistoryRecord[] = [];
  const historyIds = new Set<string>();
  for (let i = 0; i < obj.history.length; i++) {
    const item = obj.history[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return {ok: false, error: `Bản ghi lịch sử thứ ${i + 1} không hợp lệ.`};
    }
    if (typeof item.id !== 'string' || !item.id.trim()) {
      return {ok: false, error: `Bản ghi lịch sử thứ ${i + 1} thiếu mã.`};
    }
    if (historyIds.has(item.id)) {
      return {ok: false, error: `Phát hiện mã lịch sử trùng lặp.`};
    }
    historyIds.add(item.id);
    if (typeof item.dishId !== 'string' || !item.dishId.trim()) {
      return {ok: false, error: `Bản ghi lịch sử thứ ${i + 1} thiếu mã món.`};
    }
    if (typeof item.dishName !== 'string' || !item.dishName.trim()) {
      return {ok: false, error: `Bản ghi lịch sử thứ ${i + 1} thiếu tên món.`};
    }
    if (typeof item.servedAt !== 'number' || !Number.isFinite(item.servedAt)) {
      return {ok: false, error: `Thời gian ra món ở bản ghi lịch sử thứ ${i + 1} không hợp lệ.`};
    }

    history.push({
      id: item.id,
      dishId: item.dishId,
      dishName: item.dishName.trim(),
      servedAt: item.servedAt,
      weekStart: typeof item.weekStart === 'string' ? item.weekStart : undefined,
    });
  }

  const weeklyMenus: WeeklyMenu[] = [];
  const weekStarts = new Set<string>();
  for (let i = 0; i < obj.weeklyMenus.length; i++) {
    const item = obj.weeklyMenus[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return {ok: false, error: `Thực đơn tuần thứ ${i + 1} không hợp lệ.`};
    }
    if (typeof item.weekStart !== 'string' || !VALID_DATE_KEY.test(item.weekStart)) {
      return {ok: false, error: `Ngày bắt đầu tuần thứ ${i + 1} không đúng định dạng YYYY-MM-DD.`};
    }
    if (weekStarts.has(item.weekStart)) {
      return {ok: false, error: `Phát hiện thực đơn bị trùng tuần ${item.weekStart}.`};
    }
    weekStarts.add(item.weekStart);

    if (item.season !== 'hot' && item.season !== 'cold') {
      return {ok: false, error: `Mùa của thực đơn tuần ${item.weekStart} không hợp lệ.`};
    }
    if (typeof item.locked !== 'boolean') {
      return {ok: false, error: `Trạng thái chốt của tuần ${item.weekStart} không hợp lệ.`};
    }
    if (!Array.isArray(item.slots) || item.slots.length !== 6) {
      return {ok: false, error: `Thực đơn tuần ${item.weekStart} phải có đủ 6 món.`};
    }

    const slotDishIds = new Set<string>();
    const slots: MenuSlot[] = [];
    for (let j = 0; j < 6; j++) {
      const slot = item.slots[j] as Record<string, unknown> | null;
      if (!slot || typeof slot !== 'object') {
        return {ok: false, error: `Món thứ ${j + 1} của tuần ${item.weekStart} không hợp lệ.`};
      }
      if (typeof slot.dishId !== 'string' || !slot.dishId.trim()) {
        return {ok: false, error: `Thiếu mã món ở vị trí ${j + 1} tuần ${item.weekStart}.`};
      }
      if (slotDishIds.has(slot.dishId)) {
        return {ok: false, error: `Thực đơn tuần ${item.weekStart} có món bị trùng.`};
      }
      slotDishIds.add(slot.dishId);

      if (typeof slot.dishNameSnapshot !== 'string' || !slot.dishNameSnapshot.trim()) {
        return {ok: false, error: `Thiếu tên món ở vị trí ${j + 1} tuần ${item.weekStart}.`};
      }
      const batch: 1 | 2 = slot.batch === 2 || j >= 3 ? 2 : 1;
      slots.push({
        batch,
        dishId: slot.dishId,
        dishNameSnapshot: slot.dishNameSnapshot.trim(),
        servedAt:
          typeof slot.servedAt === 'number' && Number.isFinite(slot.servedAt)
            ? slot.servedAt
            : undefined,
      });
    }

    const createdAt =
      typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now();
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
        ? item.updatedAt
        : createdAt;

    weeklyMenus.push({
      weekStart: item.weekStart,
      season: item.season,
      locked: item.locked,
      lockedAt:
        typeof item.lockedAt === 'number' && Number.isFinite(item.lockedAt)
          ? item.lockedAt
          : undefined,
      createdAt,
      updatedAt,
      slots,
    });
  }

  return {
    ok: true,
    payload: {
      version: 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      selectedSeason: obj.selectedSeason,
      dishes,
      history,
      weeklyMenus,
    },
  };
}
