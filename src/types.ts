export type Season = 'hot' | 'cold';

export type DishSeason = 'hot' | 'cold' | 'both';

export type DishStatus = 'normal' | 'unavailable';

export interface Dish {
  id: string;
  name: string;
  season: DishSeason;
  status: DishStatus;
  createdAt: number;
  updatedAt: number;
}

export interface HistoryRecord {
  id: string;
  dishId: string;
  dishName: string;
  servedAt: number;
  weekStart?: string;
}

export interface MenuSlot {
  batch: 1 | 2;
  dishId: string;
  dishNameSnapshot: string;
  servedAt?: number;
}

export interface WeeklyMenu {
  weekStart: string; // YYYY-MM-DD (Thứ 2)
  season: Season;
  locked: boolean;
  lockedAt?: number;
  createdAt: number;
  updatedAt: number;
  slots: MenuSlot[]; // Always 6 items: 0..2 batch 1, 3..5 batch 2
}

export interface AppSettings {
  key: 'app_settings';
  selectedSeason: Season;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  selectedSeason: Season;
  dishes: Dish[];
  history: HistoryRecord[];
  weeklyMenus: WeeklyMenu[];
}

export type TabId = 'menu' | 'dishes' | 'history' | 'settings';
