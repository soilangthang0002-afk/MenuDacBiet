import type {AppSettings, BackupPayload, Dish, HistoryRecord, Season, WeeklyMenu} from '../types';

const DB_NAME = 'xoay-vong-thuc-don-db';
const DB_VERSION = 1;

const STORE_DISHES = 'dishes';
const STORE_HISTORY = 'history';
const STORE_WEEKLY_MENUS = 'weeklyMenus';
const STORE_SETTINGS = 'settings';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_DISHES)) {
        db.createObjectStore(STORE_DISHES, {keyPath: 'id'});
      }

      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const historyStore = db.createObjectStore(STORE_HISTORY, {keyPath: 'id'});
        historyStore.createIndex('byDishId', 'dishId', {unique: false});
        historyStore.createIndex('byServedAt', 'servedAt', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORE_WEEKLY_MENUS)) {
        db.createObjectStore(STORE_WEEKLY_MENUS, {keyPath: 'weekStart'});
      }

      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, {keyPath: 'key'});
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Không thể mở cơ sở dữ liệu IndexedDB.'));
    };
  });

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Lỗi thao tác IndexedDB.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Giao dịch IndexedDB thất bại.'));
    tx.onabort = () => reject(tx.error ?? new Error('Giao dịch IndexedDB bị hủy.'));
  });
}

export interface LoadedDatabaseState {
  dishes: Dish[];
  history: HistoryRecord[];
  weeklyMenus: WeeklyMenu[];
  selectedSeason: Season;
}

export async function loadAllData(): Promise<LoadedDatabaseState> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_DISHES, STORE_HISTORY, STORE_WEEKLY_MENUS, STORE_SETTINGS],
    'readonly',
  );

  const [dishes, history, weeklyMenus, settings] = await Promise.all([
    requestToPromise<Dish[]>(tx.objectStore(STORE_DISHES).getAll()),
    requestToPromise<HistoryRecord[]>(tx.objectStore(STORE_HISTORY).getAll()),
    requestToPromise<WeeklyMenu[]>(tx.objectStore(STORE_WEEKLY_MENUS).getAll()),
    requestToPromise<AppSettings | undefined>(
      tx.objectStore(STORE_SETTINGS).get('app_settings'),
    ),
  ]);

  await transactionDone(tx);

  return {
    dishes: dishes.sort((a, b) => a.createdAt - b.createdAt),
    history: history.sort((a, b) => b.servedAt - a.servedAt),
    weeklyMenus: weeklyMenus.sort((a, b) => b.weekStart.localeCompare(a.weekStart)),
    selectedSeason: settings?.selectedSeason ?? 'hot',
  };
}

export async function saveDish(dish: Dish): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DISHES, 'readwrite');
  tx.objectStore(STORE_DISHES).put(dish);
  await transactionDone(tx);
}

export async function deleteDish(dishId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DISHES, 'readwrite');
  tx.objectStore(STORE_DISHES).delete(dishId);
  await transactionDone(tx);
}

export async function saveWeeklyMenu(menu: WeeklyMenu): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_WEEKLY_MENUS, 'readwrite');
  tx.objectStore(STORE_WEEKLY_MENUS).put(menu);
  await transactionDone(tx);
}

export async function recordDishServed(
  record: HistoryRecord,
  updatedMenu: WeeklyMenu,
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_HISTORY, STORE_WEEKLY_MENUS], 'readwrite');
  tx.objectStore(STORE_HISTORY).put(record);
  tx.objectStore(STORE_WEEKLY_MENUS).put(updatedMenu);
  await transactionDone(tx);
}

export async function saveSelectedSeason(season: Season): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_SETTINGS, 'readwrite');
  const settings: AppSettings = {
    key: 'app_settings',
    selectedSeason: season,
  };
  tx.objectStore(STORE_SETTINGS).put(settings);
  await transactionDone(tx);
}

export async function replaceAllDataFromBackup(payload: BackupPayload): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_DISHES, STORE_HISTORY, STORE_WEEKLY_MENUS, STORE_SETTINGS],
    'readwrite',
  );

  const dishesStore = tx.objectStore(STORE_DISHES);
  const historyStore = tx.objectStore(STORE_HISTORY);
  const menusStore = tx.objectStore(STORE_WEEKLY_MENUS);
  const settingsStore = tx.objectStore(STORE_SETTINGS);

  dishesStore.clear();
  historyStore.clear();
  menusStore.clear();
  settingsStore.clear();

  for (const dish of payload.dishes) {
    dishesStore.put(dish);
  }
  for (const record of payload.history) {
    historyStore.put(record);
  }
  for (const menu of payload.weeklyMenus) {
    menusStore.put(menu);
  }
  const settings: AppSettings = {
    key: 'app_settings',
    selectedSeason: payload.selectedSeason,
  };
  settingsStore.put(settings);

  await transactionDone(tx);
}
