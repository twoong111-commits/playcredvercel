import { useState } from 'react';
import {
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ShoppingBag,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  GameItem,
  PaymentMethod,
  PaymentMethodId,
  TopUpPackage,
  VerifiedAccount,
} from '../types/store';
import {
  PAYMENT_METHODS,
  formatBaht,
} from '../data/games';
import { GameVisual } from './GameVisual';

interface GameTopUpViewProps {
  game: GameItem;
  onBack: () => void;
  onAddToCart: (
    game: GameItem,
    pkg: TopUpPackage,
    account: VerifiedAccount,
    quantity: number
  ) => void;
  onInstantCheckout: (
    game: GameItem,
    pkg: TopUpPackage,
    account: VerifiedAccount,
    paymentMethod: PaymentMethod
  ) => void;
}

const SAMPLE_IDS: Record<string, { uid: string; zone?: string; server?: string }> = {
  freefire: { uid: '2184930572' },
  rov: { uid: '8824109537120468' },
  roblox: { uid: 'RobloxTH99' },
  valorant: { uid: 'JettDash#TH1' },
  genshin: { uid: '814920384', server: 'Asia' },
  pubg: { uid: '5149283746' },
};

export function GameTopUpView({
  game,
  onBack,
  onAddToCart,
  onInstantCheckout,
}: GameTopUpViewProps) {
  const [uid, setUid] = useState('');
  const [zone, setZone] = useState('');
  const [server, setServer] = useState(
    game.fields.find((f) => f.key === 'server')?.options?.[0] ?? ''
  );
  const [selectedPkg, setSelectedPkg] = useState<TopUpPackage>(
    game.packages.find((p) => p.popular) ?? game.packages[0]
  );
  const [priceTier, setPriceTier] = useState<'all' | 'under150' | '150to500' | '500to2000' | 'over2000'>('all');
  const [selectedPaymentId, setSelectedPaymentId] = useState<PaymentMethodId>('promptpay');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const selectedPayment =
    PAYMENT_METHODS.find((m) => m.id === selectedPaymentId) ?? PAYMENT_METHODS[0];

  const validateFields = (): boolean => {
    for (const field of game.fields) {
      const value =
        field.key === 'uid' ? uid.trim() : field.key === 'zone' ? zone.trim() : server.trim();
      if (!value) {
        setFieldError(field.errorMessage);
        return false;
      }
      if (field.pattern && !field.pattern.test(value)) {
        setFieldError(field.errorMessage);
        return false;
      }
    }
    setFieldError(null);
    return true;
  };

  const buildValidatedAccount = (): VerifiedAccount | null => {
    if (!validateFields()) {
      return null;
    }
    const cleanUid = uid.trim();
    const zoneOrServer = zone.trim() || server.trim() || undefined;
    const now = new Date();
    const timeText = `${now.getHours().toString().padStart(2, '0')}:${now
      .getMinutes()
      .toString()
      .padStart(2, '0')} น.`;
    return {
      uid: cleanUid,
      zoneOrServer,
      verifiedAt: timeText,
    };
  };

  const handleFillSample = () => {
    const sample = SAMPLE_IDS[game.id];
    if (!sample) return;
    setUid(sample.uid);
    if (sample.zone) setZone(sample.zone);
    if (sample.server) setServer(sample.server);
    setFieldError(null);
  };

  const handleAddToCartClick = () => {
    const account = buildValidatedAccount();
    if (!account) return;
    onAddToCart(game, selectedPkg, account, 1);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleInstantBuyClick = () => {
    const account = buildValidatedAccount();
    if (!account) return;
    onInstantCheckout(game, selectedPkg, account, selectedPayment);
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>กลับไปเลือกเกมอื่น</span>
        </button>

        <div className="text-xs text-slate-400 flex items-center gap-2">
          <span>หน้าหลัก</span>
          <span aria-hidden="true">/</span>
          <span>รายการเกม</span>
          <span aria-hidden="true">/</span>
          <span className="text-slate-200 font-medium">{game.name}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Sticky Game Visual & UID Guide */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="bg-[#161920] border border-white/10 rounded-xl overflow-hidden">
            <div className="aspect-[4/3] w-full bg-[#12151C] overflow-hidden">
              <GameVisual game={game} />
            </div>
            <div className="p-6">
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 mb-2">
                <span>{game.publisher}</span>
                <span aria-hidden="true">·</span>
                <span>{game.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{game.deliveryType}</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-white tracking-tight">
                {game.name}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed mt-2.5">
                {game.description}
              </p>
            </div>
          </div>

          <div className="bg-[#161920] border border-white/10 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-white mb-4">
              วิธีค้นหาข้อมูลบัญชีสำหรับเติมเกม
            </h2>
            <ol className="space-y-3">
              {game.uidGuide.map((step, index) => (
                <li key={step} className="flex items-start gap-3 text-sm text-slate-300 leading-relaxed">
                  <span className="font-mono tabular-nums text-xs font-semibold text-blue-400 mt-0.5 shrink-0">
                    0{index + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Right Column: Contiguous Top-Up Module */}
        <div className="lg:col-span-7 space-y-6">
          {game.importantNotice && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-amber-200 leading-snug">
                    {game.importantNotice.title}
                  </h2>
                  {game.importantNotice.subtitle && (
                    <p className="text-xs sm:text-sm font-medium text-white mt-1">
                      {game.importantNotice.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {(game.importantNotice.unverifiedRule ||
                game.importantNotice.verifiedRule ||
                (game.importantNotice.notes && game.importantNotice.notes.length > 0)) && (
                <div className="space-y-2 pt-2 border-t border-amber-500/20 text-xs sm:text-sm">
                  {game.importantNotice.unverifiedRule && (
                    <div className="flex items-start gap-2 text-rose-200">
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{game.importantNotice.unverifiedRule}</span>
                    </div>
                  )}
                  {game.importantNotice.verifiedRule && (
                    <div className="flex items-start gap-2 text-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{game.importantNotice.verifiedRule}</span>
                    </div>
                  )}
                  {game.importantNotice.notes?.map((noteLine) => (
                    <div key={noteLine} className="flex items-start gap-2 text-slate-200">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{noteLine}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 1: Account Verification */}
          <div className="bg-[#161920] border border-white/10 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <span className="text-xs font-medium text-blue-400">ขั้นตอนที่ 1</span>
                <h2 className="text-lg font-semibold text-white mt-0.5">
                  ระบุข้อมูลบัญชีเกม
                </h2>
              </div>
              <button
                type="button"
                onClick={handleFillSample}
                className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                ใส่ข้อมูลตัวอย่าง
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {game.fields.map((field) => (
                <div
                  key={field.key}
                  className={game.fields.length === 1 ? 'sm:col-span-2' : ''}
                >
                  <label
                    htmlFor={`field-${field.key}`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    {field.label}
                  </label>
                  {field.type === 'select' && field.options ? (
                    <select
                      id={`field-${field.key}`}
                      value={server}
                      onChange={(e) => {
                        setServer(e.target.value);
                        setFieldError(null);
                      }}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500"
                    >
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`field-${field.key}`}
                      type="text"
                      value={field.key === 'uid' ? uid : zone}
                      onChange={(e) => {
                        if (field.key === 'uid') setUid(e.target.value);
                        else setZone(e.target.value);
                        setFieldError(null);
                      }}
                      placeholder={field.placeholder}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500"
                    />
                  )}
                  <p className="text-xs text-slate-400 mt-1.5">{field.helperText}</p>
                </div>
              ))}
            </div>

            {fieldError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-4 py-3"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{fieldError}</span>
              </div>
            )}
          </div>

          {/* Step 2: Select Package */}
          {(() => {
            const membershipPkgs = game.packages.filter((p) => p.group === 'membership');
            const currencyPkgs = game.packages.filter((p) => p.group !== 'membership');
            const showPriceFilter = currencyPkgs.length > 20;
            const filteredCurrencyPkgs = currencyPkgs.filter((pkg) => {
              if (!showPriceFilter || priceTier === 'all') return true;
              if (priceTier === 'under150') return pkg.price < 150;
              if (priceTier === '150to500') return pkg.price >= 150 && pkg.price < 500;
              if (priceTier === '500to2000') return pkg.price >= 500 && pkg.price < 2000;
              return pkg.price >= 2000;
            });

            const renderPackageCard = (pkg: TopUpPackage) => {
              const isSelected = selectedPkg.id === pkg.id;
              const hasDiscount = pkg.discountPercent > 0 && pkg.originalPrice > pkg.price;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkg(pkg)}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between min-h-[112px] ${
                    isSelected
                      ? 'bg-blue-600/15 border-blue-500 ring-1 ring-blue-500/60'
                      : 'bg-[#0F1115] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-white leading-snug">
                        {pkg.label}
                      </span>
                      {pkg.popular ? (
                        <span className="text-[11px] font-medium text-blue-400 whitespace-nowrap shrink-0">
                          นิยม
                        </span>
                      ) : hasDiscount ? (
                        <span className="font-mono text-[11px] font-medium text-emerald-400 whitespace-nowrap shrink-0">
                          -{pkg.discountPercent}%
                        </span>
                      ) : null}
                    </div>
                    {pkg.popular && hasDiscount && (
                      <p className="font-mono text-[11px] font-medium text-emerald-400 mt-0.5">
                        -{pkg.discountPercent}%
                      </p>
                    )}
                    {(pkg.bonus || pkg.note) && (
                      <p className="text-xs text-slate-400 mt-1 leading-snug">
                        {pkg.note ?? pkg.bonus}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <span className="font-mono tabular-nums text-base font-semibold text-white">
                      {formatBaht(pkg.price)}
                    </span>
                    {hasDiscount && (
                      <span className="font-mono tabular-nums text-xs text-slate-500 line-through">
                        {formatBaht(pkg.originalPrice)}
                      </span>
                    )}
                  </div>
                </button>
              );
            };

            return (
              <div className="bg-[#161920] border border-white/10 rounded-xl p-6 space-y-6">
                <div>
                  <span className="text-xs font-medium text-blue-400">ขั้นตอนที่ 2</span>
                  <h2 className="text-lg font-semibold text-white mt-0.5">
                    เลือกแพ็กเกจ {game.currencyName}
                  </h2>
                </div>

                {membershipPkgs.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium text-slate-300">
                      {game.membershipSectionTitle ?? 'แพ็กเกจสมาชิก & บูย่าห์พาส'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {membershipPkgs.map(renderPackageCard)}
                    </div>
                  </div>
                )}

                <div className="space-y-3.5">
                  {showPriceFilter && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <h3 className="text-xs font-medium text-slate-300">
                        แพ็กเกจ{game.currencyName} ({filteredCurrencyPkgs.length} รายการ)
                      </h3>
                      <div className="flex items-center gap-1 p-1 bg-[#0F1115] border border-white/10 rounded-lg overflow-x-auto">
                        {[
                          { id: 'all', label: 'ทั้งหมด' },
                          { id: 'under150', label: 'ไม่เกิน ฿150' },
                          { id: '150to500', label: '฿150–฿500' },
                          { id: '500to2000', label: '฿500–฿2,000' },
                          { id: 'over2000', label: '฿2,000+' },
                        ].map((tier) => (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => setPriceTier(tier.id as typeof priceTier)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              priceTier === tier.id
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {tier.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                    {filteredCurrencyPkgs.map(renderPackageCard)}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Step 3: Payment Method & Checkout Actions */}
          <div className="bg-[#161920] border border-white/10 rounded-xl p-6">
            <div className="mb-5">
              <span className="text-xs font-medium text-blue-400">ขั้นตอนที่ 3</span>
              <h2 className="text-lg font-semibold text-white mt-0.5">
                เลือกช่องทางชำระเงิน
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((method) => {
                const isSelected = selectedPaymentId === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setSelectedPaymentId(method.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600/15 border-blue-500 ring-1 ring-blue-500/60'
                        : 'bg-[#0F1115] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {method.name}
                      </span>
                      <span className="text-xs text-blue-400 whitespace-nowrap">
                        {method.feeText}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{method.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">ยอดชำระสุทธิ ({selectedPkg.label})</p>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <span className="font-mono tabular-nums text-2xl font-bold text-white">
                    {formatBaht(selectedPkg.price)}
                  </span>
                  {selectedPkg.originalPrice > selectedPkg.price && (
                    <span className="text-xs text-slate-400">
                      ประหยัด {formatBaht(selectedPkg.originalPrice - selectedPkg.price)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleAddToCartClick}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>{addedFeedback ? 'เพิ่มลงตะกร้าแล้ว' : 'เพิ่มลงตะกร้า'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleInstantBuyClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  <span>ชำระเงินทันที</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
