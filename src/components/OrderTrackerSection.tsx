import { useState } from 'react';
import { Search, CheckCircle2, Clock } from 'lucide-react';
import { StoreOrder } from '../types/store';
import { formatBaht } from '../data/games';

interface OrderTrackerSectionProps {
  orders: StoreOrder[];
  onOpenOrder: (order: StoreOrder) => void;
}

export function OrderTrackerSection({
  orders,
  onOpenOrder,
}: OrderTrackerSectionProps) {
  const [query, setQuery] = useState('');

  const filteredOrders = orders.filter((order) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      order.orderId.toLowerCase().includes(q) ||
      order.items.some(
        (item) =>
          item.gameName.toLowerCase().includes(q) ||
          item.accountInfo.uid.toLowerCase().includes(q)
      )
    );
  });

  return (
    <section
      id="order-tracker"
      className="max-w-[1200px] mx-auto px-6 py-16 border-t border-white/10"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            ตรวจสอบสถานะคำสั่งซื้อ
          </h2>
          <p className="text-sm text-slate-400 mt-1.5">
            ค้นหาด้วยเลขที่ออเดอร์ (เช่น PC-20261207-4812) หรือ UID ที่ทำรายการ
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาเลขที่ออเดอร์ หรือ UID..."
            aria-label="ค้นหาเลขที่ออเดอร์ หรือ UID"
            className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#161920] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-[#161920] border border-white/10 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-300">
            ไม่พบคำสั่งซื้อที่ตรงกับ "{query}"
          </p>
        </div>
      ) : (
        <div className="bg-[#161920] border border-white/10 rounded-xl overflow-hidden divide-y divide-white/10">
          {filteredOrders.slice(0, 6).map((order) => {
            const firstItem = order.items[0];
            const extraCount = order.items.length - 1;
            return (
              <div
                key={order.orderId}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-white">
                      {order.orderId}
                    </span>
                    <span className="text-xs text-slate-400">{order.createdAt}</span>
                  </div>
                  <p className="text-sm text-slate-200">
                    {firstItem
                      ? `${firstItem.gameName} — ${firstItem.packageItem.label}`
                      : 'รายการเติมเกม'}
                    {extraCount > 0 ? ` (+อีก ${extraCount} รายการ)` : ''}
                  </p>
                  {firstItem && (
                    <p className="text-xs text-slate-400 font-mono">
                      บัญชี: {firstItem.accountInfo.uid}
                      {firstItem.accountInfo.zoneOrServer
                        ? ` · ${firstItem.accountInfo.zoneOrServer}`
                        : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5">
                  <div className="text-left sm:text-right">
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium">
                      {order.status === 'delivered' ? (
                        <>
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span className="text-emerald-300">จัดส่งสำเร็จ</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-4 h-4 text-amber-400" aria-hidden="true" />
                          <span className="text-amber-300">รอชำระเงิน</span>
                        </>
                      )}
                    </div>
                    <p className="font-mono tabular-nums text-base font-semibold text-white mt-0.5">
                      {formatBaht(order.total)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenOrder(order)}
                    className="px-3.5 py-2 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {order.status === 'delivered' ? 'ดูใบเสร็จ' : 'ชำระเงิน'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
