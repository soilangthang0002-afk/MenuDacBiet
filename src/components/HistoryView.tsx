import {ChevronDown, ChevronUp} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {formatDateTimeVi, formatDateVi, formatTimeVi} from '../lib/date';
import type {Dish, HistoryRecord} from '../types';

interface HistoryViewProps {
  dishes: Dish[];
  history: HistoryRecord[];
}

interface DishHistoryGroup {
  dishId: string;
  displayName: string;
  isDeleted: boolean;
  latestServedAt: number;
  records: HistoryRecord[];
}

export const HistoryView: React.FC<HistoryViewProps> = ({dishes, history}) => {
  const [expandedDishId, setExpandedDishId] = useState<string | null>(null);

  const dishMap = useMemo(() => {
    const map = new Map<string, Dish>();
    for (const d of dishes) map.set(d.id, d);
    return map;
  }, [dishes]);

  const groups = useMemo<DishHistoryGroup[]>(() => {
    const byDish = new Map<string, HistoryRecord[]>();
    for (const record of history) {
      const list = byDish.get(record.dishId);
      if (list) {
        list.push(record);
      } else {
        byDish.set(record.dishId, [record]);
      }
    }

    const result: DishHistoryGroup[] = [];
    for (const [dishId, records] of byDish.entries()) {
      records.sort((a, b) => b.servedAt - a.servedAt);
      const currentDish = dishMap.get(dishId);
      const latest = records[0];
      result.push({
        dishId,
        displayName: currentDish?.name ?? latest.dishName,
        isDeleted: !currentDish,
        latestServedAt: latest.servedAt,
        records,
      });
    }

    result.sort((a, b) => b.latestServedAt - a.latestServedAt);
    return result;
  }, [history, dishMap]);

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center">
        <p className="text-base font-semibold text-neutral-900">Chưa có lịch sử ra món</p>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
          Lịch sử chỉ được ghi nhận khi bạn nhấn nút <strong>Đã ra món</strong> trong mục Thực đơn tuần.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-600 tabular-nums">
        Tổng cộng <strong className="text-neutral-900">{history.length}</strong> lượt ra món trên{' '}
        <strong className="text-neutral-900">{groups.length}</strong> món
      </div>

      <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
        {groups.map((group) => {
          const isExpanded = expandedDishId === group.dishId;
          return (
            <div key={group.dishId}>
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() =>
                  setExpandedDishId((prev) => (prev === group.dishId ? null : group.dishId))
                }
                className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition active:bg-neutral-50"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-semibold text-neutral-900">
                    {group.displayName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-600 tabular-nums">
                    <span>Gần nhất: {formatDateTimeVi(group.latestServedAt)}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{group.records.length} lần</span>
                    {group.isDeleted && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-neutral-500">Đã xóa khỏi danh sách</span>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center text-neutral-500">
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5" />
                  ) : (
                    <ChevronDown className="h-5 w-5" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-neutral-100 bg-neutral-50 px-4 py-2">
                  <div className="divide-y divide-neutral-200/70">
                    {group.records.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-neutral-900">{rec.dishName}</p>
                        </div>
                        <div className="shrink-0 text-right text-neutral-600 tabular-nums">
                          <span>{formatDateVi(rec.servedAt)}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-medium text-neutral-900">{formatTimeVi(rec.servedAt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
