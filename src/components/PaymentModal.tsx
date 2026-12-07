import { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  MessageCircle,
  Send,
  AlertCircle,
} from 'lucide-react';
import { OrderNotificationChannels, StoreOrder } from '../types/store';
import { formatBaht } from '../data/games';

interface PaymentModalProps {
  order: StoreOrder | null;
  onClose: () => void;
  onConfirmPayment: (orderId: string) => Promise<void> | void;
}

const PROMPTPAY_QR_IMAGE = '/assets/aistudio/b4ef3819-eb9b-43bb-8be3-c3130b931095__1__e78c8378.jpg';
const ADMIN_MESSENGER_BASE = 'https://m.me/61597518351871';

function buildOrderSummaryMessage(order: StoreOrder): string {
  const itemLines = order.items
    .map(
      (item) =>
        `• ${item.gameName} — ${item.packageItem.label} × ${item.quantity} (UID: ${item.accountInfo.uid}${
          item.accountInfo.zoneOrServer ? ` / ${item.accountInfo.zoneOrServer}` : ''
        })`
    )
    .join('\n');

  return [
    `[แจ้งเติมเกม PLAYCRED]`,
    `เลขที่ออเดอร์: ${order.orderId}`,
    itemLines,
    `ช่องทางชำระ: ${order.paymentMethod.name}`,
    `ยอดชำระสุทธิ: ${formatBaht(order.total)}`,
  ].join('\n');
}

export function PaymentModal({
  order,
  onClose,
  onConfirmPayment,
}: PaymentModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  useEffect(() => {
    if (!order || order.status === 'delivered') return;
    setSecondsLeft(900);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order?.orderId, order?.status]);

  if (!order) return null;

  const mins = Math.floor(secondsLeft / 60)
    .toString()
    .padStart(2, '0');
  const secs = (secondsLeft % 60).toString().padStart(2, '0');

  const handleCopy = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedText(text);
    window.setTimeout(() => setCopiedText(null), 1600);
  };

  const handleConfirm = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      await onConfirmPayment(order.orderId);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="ชำระเงินและใบเสร็จคำสั่งซื้อ"
    >
      <div className="w-full max-w-lg bg-[#161920] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="font-mono text-xs text-slate-400">
              เลขที่คำสั่งซื้อ {order.orderId}
            </p>
            <h2 className="text-base font-semibold text-white mt-0.5">
              {order.status === 'delivered'
                ? 'ชำระเงินและจัดส่งเรียบร้อย'
                : `ชำระเงินผ่าน ${order.paymentMethod.name}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างชำระเงิน"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {order.status === 'processing' ? (
            <>
              <div className="bg-[#0F1115] border border-white/10 rounded-xl p-5 flex flex-col items-center text-center">
                {order.paymentMethod.id === 'promptpay' ? (
                  <>
                    <p className="text-xs font-medium text-blue-400 mb-3">
                      สแกน QR พร้อมเพย์ผ่านแอปธนาคารทุกแห่ง (หมดอายุใน {mins}:{secs} นาที)
                    </p>
                    <div className="w-56 sm:w-64 rounded-xl overflow-hidden bg-white border border-white/15 shadow-md">
                      <img
                        src={PROMPTPAY_QR_IMAGE}
                        alt="PromptPay QR Code สำหรับสแกนจ่ายผ่านแอปธนาคารทุกแห่ง — ฉัตพล เวียนไธสง"
                        referrerPolicy="no-referrer"
                        className="w-full h-auto block object-contain"
                      />
                    </div>
                    <p className="text-xs text-slate-300 mt-3">
                      ชื่อบัญชี: ฉัตพล เวียนไธสง
                    </p>
                  </>
                ) : (
                  <div className="w-full text-left space-y-3">
                    <p className="text-xs font-medium text-blue-400">
                      ข้อมูลสำหรับชำระเงิน ({order.paymentMethod.name})
                    </p>
                    <div className="flex items-center justify-between bg-[#161920] border border-white/10 rounded-lg px-4 py-3">
                      <div>
                        <p className="text-xs text-slate-400">เบอร์ TrueMoney Wallet</p>
                        <p className="font-mono text-sm font-semibold text-white mt-0.5">
                          098-023-4051
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('0980234051')}
                        className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                      >
                        {copiedText ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedText ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-white/10 w-full flex items-center justify-between">
                  <span className="text-sm text-slate-300">ยอดที่ต้องโอนตรงเป๊ะ</span>
                  <span className="font-mono tabular-nums text-2xl font-bold text-white">
                    {formatBaht(order.total)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between py-1.5 border-b border-white/5"
                  >
                    <span>
                      {item.gameName} · {item.packageItem.label} × {item.quantity}
                    </span>
                    <span className="font-mono text-slate-400">
                      {item.accountInfo.uid}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
                <span>ระบบตรวจสอบยอดเงินอัตโนมัติและเติมเข้าไอดีทันทีภายใน 30 วินาที</span>
              </div>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={isProcessing}
                className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isProcessing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {isProcessing ? 'กำลังตรวจสอบยอดและส่งคูปอง...' : 'แจ้งชำระเงินเรียบร้อยแล้ว'}
                </span>
              </button>

              <p className="text-center text-xs text-slate-400">
                พบปัญหาการโอนเงิน?{' '}
                <a
                  href="https://www.facebook.com/profile.php?id=61597518351871"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 underline underline-offset-4"
                >
                  ติดต่อแอดมินทาง Facebook
                </a>
              </p>
            </>
          ) : (
            <div className="space-y-5">
              <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-5 flex items-start gap-3.5">
                <CheckCircle2
                  className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-base font-semibold text-white">
                    จัดส่งเข้าไอดีสำเร็จแล้ว
                  </h3>
                  <p className="text-sm text-slate-300 mt-1">
                    รายการสั่งซื้อ {order.orderId} ได้รับการเติมเรียบร้อย กรุณาตรวจสอบยอดในเกมของคุณ
                  </p>
                </div>
              </div>

              {order.voucherPin && (
                <div className="bg-[#0F1115] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-400">รหัส PIN ของคุณ</p>
                    <p className="font-mono text-base font-bold text-blue-300 mt-1 tracking-wider">
                      {order.voucherPin}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(order.voucherPin ?? '')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#212632] hover:bg-[#2A303E] text-xs font-medium text-white cursor-pointer"
                  >
                    {copiedText === order.voucherPin ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedText === order.voucherPin ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}</span>
                  </button>
                </div>
              )}

              <div className="bg-[#0F1115] border border-white/10 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-xs text-slate-400 pb-2 border-b border-white/10">
                  <span>วันเวลาที่ทำรายการ</span>
                  <span>{order.createdAt}</span>
                </div>
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3">
                    <div>
                      <p className="text-white font-medium">
                        {item.gameName} — {item.packageItem.label} × {item.quantity}
                      </p>
                      <p className="text-xs text-slate-400 font-mono">
                        UID: {item.accountInfo.uid}
                        {item.accountInfo.zoneOrServer
                          ? ` (${item.accountInfo.zoneOrServer})`
                          : ''}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-white shrink-0">
                      {formatBaht(item.packageItem.price * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between font-semibold text-white pt-2 border-t border-white/10">
                  <span>ชำระสุทธิ ({order.paymentMethod.name})</span>
                  <span className="font-mono tabular-nums">{formatBaht(order.total)}</span>
                </div>
              </div>

              {order.notificationChannels && (() => {
                const channelEntries: {
                  key: keyof OrderNotificationChannels;
                  label: string;
                }[] = [
                  { key: 'facebook', label: 'เพจ Facebook' },
                  { key: 'discord', label: 'Discord' },
                  { key: 'telegram', label: 'Telegram' },
                ];
                const sentLabels = channelEntries
                  .filter((c) => order.notificationChannels?.[c.key] === 'sent')
                  .map((c) => c.label);
                const allNotConfigured = channelEntries.every(
                  (c) => order.notificationChannels?.[c.key] === 'not_configured'
                );

                if (sentLabels.length > 0) {
                  return (
                    <div className="bg-[#0F1115] border border-white/10 rounded-xl p-3.5 flex items-start gap-3 text-xs">
                      <Send className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="text-slate-300 leading-relaxed">
                        <p className="font-medium text-white">
                          ส่งคำสั่งซื้อแจ้งเตือนอัตโนมัติเรียบร้อยแล้ว
                        </p>
                        <p className="text-slate-400 mt-0.5">
                          ช่องทางที่ส่งแล้ว: {sentLabels.join(' · ')}
                        </p>
                      </div>
                    </div>
                  );
                }

                if (allNotConfigured) {
                  return (
                    <div className="bg-[#0F1115] border border-white/10 rounded-xl p-3.5 flex items-start gap-3 text-xs">
                      <Send className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="text-slate-300 leading-relaxed">
                        ระบบแจ้งเตือนอัตโนมัติหลังบ้านยังไม่ได้เชื่อมต่อโทเคน สามารถกดปุ่มด้านล่างเพื่อส่งรายละเอียดออเดอร์เข้าแชทเพจ Facebook ได้ทันที
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-3.5 flex items-start gap-3 text-xs">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-amber-100 leading-relaxed">
                      ไม่สามารถส่งแจ้งเตือนอัตโนมัติได้ในขณะนี้ กรุณากดปุ่มด้านล่างเพื่อส่งข้อมูลออเดอร์เข้าแชท Facebook แอดมิน
                    </p>
                  </div>
                );
              })()}

              {(() => {
                const summaryMessage = buildOrderSummaryMessage(order);
                const messengerHref = `${ADMIN_MESSENGER_BASE}?text=${encodeURIComponent(
                  summaryMessage
                )}`;
                return (
                  <div className="space-y-3">
                    <a
                      href={messengerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleCopy(summaryMessage)}
                      className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>ส่งข้อมูลออเดอร์เข้าแชท Facebook แอดมิน</span>
                    </a>

                    <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                      <span>
                        {copiedText === summaryMessage
                          ? 'คัดลอกข้อความออเดอร์แล้ว กดวางส่งในแชท Facebook ได้เลย'
                          : 'กดปุ่มด้านบนเพื่อเปิดแชทพร้อมคัดลอกรายละเอียดอัตโนมัติ'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(summaryMessage)}
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 shrink-0 cursor-pointer"
                      >
                        {copiedText === summaryMessage ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedText === summaryMessage ? 'คัดลอกแล้ว' : 'คัดลอกข้อความ'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full py-3 px-4 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-sm font-medium text-white transition-colors cursor-pointer"
                    >
                      กลับสู่หน้าร้านค้า
                    </button>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
