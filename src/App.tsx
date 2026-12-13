import {CalendarDays, History, Settings, UtensilsCrossed} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {DishListView} from './components/DishListView';
import {HistoryView} from './components/HistoryView';
import {SettingsView} from './components/SettingsView';
import {WeeklyMenuView} from './components/WeeklyMenuView';
import {
  deleteDish,
  loadAllData,
  recordDishServed,
  replaceAllDataFromBackup,
  saveDish,
  saveSelectedSeason,
  saveWeeklyMenu,
} from './lib/db';
import {createId} from './lib/menuLogic';
import type {
  BackupPayload,
  Dish,
  HistoryRecord,
  Season,
  TabId,
  WeeklyMenu,
} from './types';

const TAB_TITLES: Record<TabId, string> = {
  menu: 'Thực đơn tuần',
  dishes: 'Danh sách món',
  history: 'Lịch sử',
  settings: 'Cài đặt',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('menu');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [dishes, setDishes] = useState<Dish[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [weeklyMenus, setWeeklyMenus] = useState<WeeklyMenu[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<Season>('hot');
  const [today, setToday] = useState<Date>(() => new Date());

  const refreshData = useCallback(async () => {
    try {
      const data = await loadAllData();
      setDishes(data.dishes);
      setHistory(data.history);
      setWeeklyMenus(data.weeklyMenus);
      setSelectedSeason(data.selectedSeason);
      setLoadError(null);
    } catch {
      setLoadError('Không thể tải dữ liệu từ thiết bị (IndexedDB).');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Cập nhật ngày hiện tại khi mở lại ứng dụng hoặc chuyển sang ngày mới
  useEffect(() => {
    const syncToday = () => setToday(new Date());
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncToday();
    };
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const handleSaveDish = async (dish: Dish) => {
    await saveDish(dish);
    setDishes((prev) => {
      const exists = prev.some((d) => d.id === dish.id);
      if (exists) {
        return prev.map((d) => (d.id === dish.id ? dish : d));
      }
      return [...prev, dish];
    });
  };

  const handleDeleteDish = async (dishId: string) => {
    await deleteDish(dishId);
    setDishes((prev) => prev.filter((d) => d.id !== dishId));
  };

  const handleSaveMenu = async (menu: WeeklyMenu) => {
    await saveWeeklyMenu(menu);
    setWeeklyMenus((prev) => {
      const exists = prev.some((m) => m.weekStart === menu.weekStart);
      if (exists) {
        return prev.map((m) => (m.weekStart === menu.weekStart ? menu : m));
      }
      return [menu, ...prev];
    });
  };

  const handleRecordServed = async (
    dishId: string,
    dishName: string,
    weekStart: string,
    slotIndex: number,
  ) => {
    const targetMenu = weeklyMenus.find((m) => m.weekStart === weekStart);
    if (!targetMenu) return;

    const now = Date.now();
    const record: HistoryRecord = {
      id: createId(),
      dishId,
      dishName,
      servedAt: now,
      weekStart,
    };

    const updatedMenu: WeeklyMenu = {
      ...targetMenu,
      updatedAt: now,
      slots: targetMenu.slots.map((slot, idx) =>
        idx === slotIndex ? {...slot, servedAt: now} : slot,
      ),
    };

    await recordDishServed(record, updatedMenu);

    setHistory((prev) => [record, ...prev]);
    setWeeklyMenus((prev) =>
      prev.map((m) => (m.weekStart === updatedMenu.weekStart ? updatedMenu : m)),
    );
  };

  const handleChangeSeason = async (season: Season) => {
    await saveSelectedSeason(season);
    setSelectedSeason(season);
  };

  const handleImportBackup = async (payload: BackupPayload) => {
    await replaceAllDataFromBackup(payload);
    await refreshData();
  };

  return (
    <div className="min-h-dvh bg-[#F6F7F5] text-[#141815]">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-12 max-w-2xl items-center justify-between px-4">
          <h1 className="text-lg font-bold tracking-tight text-neutral-900">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 pb-24">
        {loading ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-600">
            Đang tải dữ liệu...
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
            <p className="font-semibold">{loadError}</p>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="mt-3 min-h-[44px] rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Thử lại
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'menu' && (
              <WeeklyMenuView
                dishes={dishes}
                history={history}
                weeklyMenus={weeklyMenus}
                selectedSeason={selectedSeason}
                today={today}
                onSaveMenu={handleSaveMenu}
                onRecordServed={handleRecordServed}
                onGoToDishes={() => setActiveTab('dishes')}
              />
            )}
            {activeTab === 'dishes' && (
              <DishListView
                dishes={dishes}
                onSaveDish={handleSaveDish}
                onDeleteDish={handleDeleteDish}
              />
            )}
            {activeTab === 'history' && (
              <HistoryView dishes={dishes} history={history} />
            )}
            {activeTab === 'settings' && (
              <SettingsView
                selectedSeason={selectedSeason}
                dishes={dishes}
                history={history}
                weeklyMenus={weeklyMenus}
                onChangeSeason={handleChangeSeason}
                onImportBackup={handleImportBackup}
              />
            )}
          </>
        )}
      </main>

      <nav
        aria-label="Điều hướng chính"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md pb-safe"
      >
        <div className="mx-auto grid h-14 max-w-2xl grid-cols-4">
          {(
            [
              {id: 'menu', label: 'Thực đơn', Icon: CalendarDays},
              {id: 'dishes', label: 'Món ăn', Icon: UtensilsCrossed},
              {id: 'history', label: 'Lịch sử', Icon: History},
              {id: 'settings', label: 'Cài đặt', Icon: Settings},
            ] as const
          ).map(({id, label, Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                  active ? 'text-[#0F5C4D]' : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
