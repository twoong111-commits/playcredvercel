import { useState } from 'react';
import { X, Plus, Minus, Trash2, Tag, ArrowRight } from 'lucide-react';
import { CartItem, PaymentMethod, PaymentMethodId } from '../types/store';
import { PAYMENT_METHODS, PROMO_CODES, formatBaht } from '../data/games';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onCheckout: (
    paymentMethod: PaymentMethod,
    discountAmount: number,
    promoCodeApplied?: string
  ) => void;
}

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<PaymentMethodId>('promptpay');

  if (!isOpen) return null;

  const subtotal =
    Math.round(
      items.reduce((sum, item) => sum + item.packageItem.price * item.quantity, 0) * 100
    ) / 100;

  const activePromo = PROMO_CODES.find((p) => p.code === appliedPromoCode);
  let discount = 0;
  if (activePromo && subtotal >= activePromo.minSpend) {
    discount =
      activePromo.type === 'fixed'
        ? activePromo.value
        : Math.round(subtotal * activePromo.value) / 100;
  }
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  const selectedPayment =
    PAYMENT_METHODS.find((m) => m.id === selectedPaymentId) ?? PAYMENT_METHODS[0];

  const handleApplyPromo = () => {
    const normalized = promoInput.trim().toUpperCase();
    if (!normalized) {
      setPromoError('กรุณากรอกรหัสส่วนลด');
      return;
    }
    const found = PROMO_CODES.find((p) => p.code === normalized);
    if (!found) {
      setPromoError('ไม่พบรหัสส่วนลดนี้ในระบบ (ลองใช้ PLAYNEW หรือ SAVE5)');
      return;
    }
    if (subtotal < found.minSpend) {
      setPromoError(`รหัส ${found.code} ใช้ได้เมื่อมียอดขั้นต่ำ ${formatBaht(found.minSpend)}`);
      return;
    }
    setAppliedPromoCode(found.code);
    setPromoError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="ตะกร้าสินค้า"
    >
      <div className="w-full max-w-md bg-[#161920] border-l border-white/10 h-full flex flex-col">
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">ตะกร้าสินค้า</h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {items.reduce((acc, item) => acc + item.quantity, 0)} รายการ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตะกร้าสินค้า"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="text-base font-medium text-slate-200">
                ยังไม่มีรายการเติมเกมในตะกร้า
              </p>
              <p className="text-sm text-slate-400 mt-2 max-w-xs">
                เลือกเกมที่ต้องการเติม กรอก UID และเลือกแพ็กเกจเพื่อเพิ่มลงในตะกร้าได้ทันที
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors cursor-pointer"
              >
                เลือกดูเกมทั้งหมด
              </button>
            </div>
          ) : (
            <>
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#0F1115] border border-white/10 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">{item.gameName}</p>
                      <h3 className="text-sm font-semibold text-white mt-0.5">
                        {item.packageItem.label}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1 font-mono">
                        UID: {item.accountInfo.uid}
                        {item.accountInfo.zoneOrServer
                          ? ` · ${item.accountInfo.zoneOrServer}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`ลบ ${item.packageItem.label}`}
                      className="p-1.5 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <div className="inline-flex items-center gap-1 bg-[#161920] border border-white/10 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, -1)}
                        aria-label="ลดจำนวน"
                        className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white rounded cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono tabular-nums text-xs font-medium text-white w-7 text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, 1)}
                        aria-label="เพิ่มจำนวน"
                        className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white rounded cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="font-mono tabular-nums text-sm font-semibold text-white">
                      {formatBaht(item.packageItem.price * item.quantity)}
                    </span>
                  </div>
                </div>
              ))}

              {/* Promo Code Input */}
              <div className="pt-2">
                <label htmlFor="cart-promo" className="block text-xs font-medium text-slate-300 mb-2">
                  โค้ดส่วนลด
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="cart-promo"
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        setPromoError(null);
                      }}
                      placeholder="เช่น PLAYNEW หรือ SAVE5"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white placeholder:text-slate-500 font-mono uppercase focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 h-10 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                  >
                    ใช้โค้ด
                  </button>
                </div>
                {promoError && (
                  <p className="text-xs text-rose-400 mt-1.5">{promoError}</p>
                )}
                {activePromo && discount > 0 && (
                  <p className="text-xs text-emerald-400 mt-1.5">
                    ใช้โค้ด {activePromo.code} สำเร็จ (ลด {formatBaht(discount)})
                  </p>
                )}
              </div>

              {/* Payment Selector */}
              <div className="pt-2">
                <p className="text-xs font-medium text-slate-300 mb-2">ช่องทางชำระเงิน</p>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setSelectedPaymentId(method.id)}
                      className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        selectedPaymentId === method.id
                          ? 'bg-blue-600/15 border-blue-500 text-white'
                          : 'bg-[#0F1115] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span className="font-medium block truncate">{method.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-white/10 bg-[#13161C] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>รวมค่าสินค้า</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {formatBaht(subtotal)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>ส่วนลด ({activePromo?.code})</span>
                  <span className="font-mono tabular-nums">-{formatBaht(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-white pt-2 border-t border-white/10">
                <span>ยอดชำระสุทธิ</span>
                <span className="font-mono tabular-nums text-lg">{formatBaht(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onCheckout(
                  selectedPayment,
                  discount,
                  discount > 0 ? activePromo?.code : undefined
                )
              }
              className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>ดำเนินการชำระเงิน</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
