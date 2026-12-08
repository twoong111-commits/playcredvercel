import { useEffect, useState } from 'react';
import { Search, Copy, Check, ArrowUpRight } from 'lucide-react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  CartItem,
  GameCategory,
  GameItem,
  OrderNotificationChannels,
  PaymentMethod,
  StoreOrder,
  TopUpPackage,
  VerifiedAccount,
} from './types/store';
import {
  GAMES_CATALOG,
  HERO_IMAGE_PATH,
  INITIAL_ORDERS,
  PROMO_CODES,
  formatBaht,
  generateVoucherPin,
} from './data/games';
import {
  auth,
  fetchUserOrders,
  markOrderDeliveredInFirestore,
  saveOrderToFirestore,
  syncUserProfile,
} from './lib/firebase';
import { Navbar } from './components/Navbar';
import { GameVisual } from './components/GameVisual';
import { GameTopUpView } from './components/GameTopUpView';
import { CartDrawer } from './components/CartDrawer';
import { PaymentModal } from './components/PaymentModal';
import { OrderTrackerSection } from './components/OrderTrackerSection';
import { AuthModal } from './components/AuthModal';
import { applySeoMetadata } from './lib/seo';

const FAQ_ITEMS = [
  {
    question: 'เติมเกมกับ PLAYCRED ต้องใช้รหัสผ่านเกมหรือไม่?',
    answer:
      'ไม่ต้องใช้รหัสผ่านเกม ใช้เพียง UID, Open ID, Riot ID หรือ Username ตามแต่ละเกมเท่านั้น จึงปลอดภัย 100%',
  },
  {
    question: 'ใช้เวลานานแค่ไหนกว่าเครดิตจะเข้าเกม?',
    answer:
      'เกมระบบอัตโนมัติอย่าง Free Fire, RoV, Roblox, VALORANT และ Genshin Impact เครดิตเข้าทันทีภายใน 30 วินาที ส่วน PUBG Mobile จัดส่งภายใน 30–90 นาที',
  },
  {
    question: 'รองรับการชำระเงินช่องทางใดบ้าง และมีค่าธรรมเนียมไหม?',
    answer:
      'รองรับทั้ง PromptPay QR (ทุกธนาคาร) และ TrueMoney Wallet โดยไม่มีค่าธรรมเนียมเพิ่มเติม',
  },
  {
    question: 'สามารถตรวจสอบสถานะคำสั่งซื้อได้ที่ไหน?',
    answer:
      'สามารถกรอกเลขที่ออเดอร์ (เช่น PC-20261207-4812) หรือ UID ในส่วนตรวจสอบสถานะคำสั่งซื้อด้านล่างของหน้าเว็บได้ทันทีตลอด 24 ชั่วโมง',
  },
];

function getGameFromPath(pathname: string): GameItem | null {
  const match = pathname.match(/^\/games\/([^/]+)\/?$/);
  if (!match) return null;
  const slug = decodeURIComponent(match[1]);
  return GAMES_CATALOG.find((game) => game.slug === slug || game.id === slug) ?? null;
}

const STORAGE_ORDERS_KEY = 'playcred_orders_v1';
const STORAGE_CART_KEY = 'playcred_cart_v1';

const CATEGORY_TABS: { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'moba_fps', label: 'MOBA & FPS' },
  { id: 'open_world', label: 'Open World' },
];

export default function App() {
  const [selectedGame, setSelectedGame] = useState<GameItem | null>(() =>
    typeof window !== 'undefined' ? getGameFromPath(window.location.pathname) : null
  );
  const [categoryFilter, setCategoryFilter] = useState<GameCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CART_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState<StoreOrder[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ORDERS_KEY);
      return saved ? (JSON.parse(saved) as StoreOrder[]) : INITIAL_ORDERS;
    } catch {
      return INITIAL_ORDERS;
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeOrderModal, setActiveOrderModal] = useState<StoreOrder | null>(null);
  const [copiedPromo, setCopiedPromo] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setCurrentUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) return;

      try {
        await syncUserProfile(firebaseUser);
        const cloudOrders = await fetchUserOrders(firebaseUser.uid);
        if (cloudOrders.length > 0) {
          setOrders((prev) => {
            const cloudIds = new Set(cloudOrders.map((o) => o.orderId));
            const remainingLocal = prev.filter((o) => !cloudIds.has(o.orderId));
            return [...cloudOrders, ...remainingLocal];
          });
        }
      } catch {
        // Logged via handleFirestoreError
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const filteredGames = GAMES_CATALOG.filter((game) => {
    const matchesCategory =
      categoryFilter === 'all' || game.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      game.name.toLowerCase().includes(q) ||
      game.publisher.toLowerCase().includes(q) ||
      game.currencyName.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  useEffect(() => {
    const handlePopState = () => {
      setSelectedGame(getGameFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    applySeoMetadata(selectedGame);
  }, [selectedGame]);

  const navigateHome = () => {
    setSelectedGame(null);
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
  };

  const scrollToSection = (sectionId: string) => {
    if (selectedGame) {
      navigateHome();
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectGame = (game: GameItem) => {
    setSelectedGame(game);
    const targetPath = `/games/${game.slug}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (
    game: GameItem,
    pkg: TopUpPackage,
    account: VerifiedAccount,
    quantity: number
  ) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.gameId === game.id &&
          item.packageItem.id === pkg.id &&
          item.accountInfo.uid === account.uid
      );
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      const newItem: CartItem = {
        id: `${game.id}-${pkg.id}-${Date.now()}`,
        gameId: game.id,
        gameName: game.name,
        currencyName: game.currencyName,
        packageItem: pkg,
        accountInfo: account,
        quantity,
      };
      return [...prev, newItem];
    });
  };

  const handleUpdateCartQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === itemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  };

  const createOrderRecord = (
    items: CartItem[],
    paymentMethod: PaymentMethod,
    discount: number,
    promoCodeApplied?: string
  ): StoreOrder => {
    const subtotal =
      Math.round(
        items.reduce((sum, item) => sum + item.packageItem.price * item.quantity, 0) * 100
      ) / 100;
    const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const now = new Date();
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const orderId = `PC-2026${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}-${randomDigits}`;
    const timeText = `${now.getDate().toString().padStart(2, '0')} ธ.ค. 2569 · ${now
      .getHours()
      .toString()
      .padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} น.`;

    return {
      orderId,
      createdAt: timeText,
      items,
      paymentMethod,
      subtotal,
      discount,
      total,
      promoCodeApplied,
      status: 'processing',
    };
  };

  const handleInstantCheckout = (
    game: GameItem,
    pkg: TopUpPackage,
    account: VerifiedAccount,
    paymentMethod: PaymentMethod
  ) => {
    const item: CartItem = {
      id: `instant-${game.id}-${pkg.id}-${Date.now()}`,
      gameId: game.id,
      gameName: game.name,
      currencyName: game.currencyName,
      packageItem: pkg,
      accountInfo: account,
      quantity: 1,
    };
    const newOrder = createOrderRecord([item], paymentMethod, 0);
    setOrders((prev) => [newOrder, ...prev]);
    setActiveOrderModal(newOrder);
    if (currentUser) {
      void saveOrderToFirestore(currentUser.uid, newOrder).catch(() => {
        // Logged via handleFirestoreError
      });
    }
  };

  const handleCartCheckout = (
    paymentMethod: PaymentMethod,
    discount: number,
    promoCodeApplied?: string
  ) => {
    if (cart.length === 0) return;
    const newOrder = createOrderRecord(cart, paymentMethod, discount, promoCodeApplied);
    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setIsCartOpen(false);
    setActiveOrderModal(newOrder);
    if (currentUser) {
      void saveOrderToFirestore(currentUser.uid, newOrder).catch(() => {
        // Logged via handleFirestoreError
      });
    }
  };

  const handleConfirmPayment = async (orderId: string): Promise<void> => {
    const targetOrder = orders.find((o) => o.orderId === orderId);
    if (!targetOrder) return;

    let notificationChannels: OrderNotificationChannels = {
      facebook: 'failed',
      discord: 'failed',
      telegram: 'failed',
    };

    try {
      const response = await fetch('/api/orders/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderId: targetOrder.orderId,
          createdAt: targetOrder.createdAt,
          items: targetOrder.items.map((item) => ({
            gameName: item.gameName,
            packageLabel: item.packageItem.label,
            quantity: item.quantity,
            uid: item.accountInfo.uid,
            zoneOrServer: item.accountInfo.zoneOrServer,
          })),
          paymentMethodName: targetOrder.paymentMethod.name,
          subtotal: targetOrder.subtotal,
          discount: targetOrder.discount,
          total: targetOrder.total,
          promoCodeApplied: targetOrder.promoCodeApplied,
        }),
      });

      if (response.ok) {
        const result = (await response.json()) as {
          ok?: boolean;
          channels?: OrderNotificationChannels;
        };
        if (result.channels) {
          notificationChannels = result.channels;
        }
      }
    } catch {
      // Keep order confirmation responsive even if network notification fails
    }

    const hasSteamCard = targetOrder.items.some((i) => i.gameId === 'steam');
    const updatedOrder: StoreOrder = {
      ...targetOrder,
      status: 'delivered',
      voucherPin: targetOrder.voucherPin ?? (hasSteamCard ? generateVoucherPin() : undefined),
      notificationChannels,
    };

    setOrders((prev) =>
      prev.map((order) => (order.orderId === orderId ? updatedOrder : order))
    );
    setActiveOrderModal((prev) =>
      prev?.orderId === orderId ? updatedOrder : prev
    );
    if (currentUser) {
      void markOrderDeliveredInFirestore(
        currentUser.uid,
        orderId,
        updatedOrder.voucherPin
      ).catch(() => {
        // Logged via handleFirestoreError
      });
    }
  };

  const handleCopyPromo = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedPromo(code);
    window.setTimeout(() => setCopiedPromo(null), 1600);
  };

  return (
    <div className="min-h-screen bg-[#0F1115] text-slate-100 flex flex-col">
      <Navbar
        cartCount={totalCartCount}
        user={currentUser}
        authReady={authReady}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
        onNavigateSection={scrollToSection}
        onBackHome={() => {
          navigateHome();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {selectedGame ? (
          <GameTopUpView
            game={selectedGame}
            onBack={() => {
              navigateHome();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddToCart={handleAddToCart}
            onInstantCheckout={handleInstantCheckout}
          />
        ) : (
          <>
            {/* Section 1: Storefront Hero */}
            <section className="max-w-[1200px] mx-auto px-6 pt-10 pb-14">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center py-2">
                  <p className="text-xs font-medium text-blue-400 tracking-wide mb-3">
                    ตัวแทนจำหน่ายอย่างเป็นทางการ · เปิดบริการ 24 ชั่วโมง
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-[1.15] tracking-tight">
                    เติมเกมออนไลน์ เข้าไอดีทันทีใน 30 วินาที
                  </h1>
                  <p className="text-base text-slate-300 leading-relaxed mt-4 max-w-xl">
                    บริการเติมเพชร Free Fire, คูปอง RoV, Robux Roblox, Valorant Points, Genesis Crystals และ UC PUBG Mobile
                    ใช้เพียง UID ไม่ต้องใช้รหัสผ่าน พร้อมรองรับ PromptPay และ TrueMoney Wallet ฟรีค่าธรรมเนียม
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => scrollToSection('catalog')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>เลือกเกมที่ต้องการเติม</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('order-tracker')}
                      className="inline-flex items-center px-5 py-3 rounded-lg bg-[#161920] hover:bg-[#1E222B] border border-white/10 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      เช็คสถานะออเดอร์
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[260px] lg:min-h-[360px] rounded-2xl overflow-hidden bg-[#161920] border border-white/10 relative">
                    {!heroImgError ? (
                      <img
                        src={HERO_IMAGE_PATH}
                        alt="คริสตัลเติมเกมดิจิทัลและจอยเกมบนโต๊ะสเลตสีเข้ม"
                        fetchPriority="high"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#161D2B] to-[#0F1115] flex items-center justify-center p-8">
                        <p className="font-display text-2xl font-bold text-white">
                          PLAYCRED DIGITAL STORE
                        </p>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F1115]/70 via-transparent to-transparent pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* 4-column Trust & Assurance Strip */}
              <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-white/10 py-6">
                <div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    30 วินาที
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    ความเร็วเฉลี่ยในการส่งเข้าไอดี
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    ฿0 ค่าธรรมเนียม
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    ชำระผ่าน PromptPay & TrueMoney
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    ลดสูงสุด 12%
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    คุ้มกว่าเติมตรงในแอปสโตร์
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    24 ชั่วโมง
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    ระบบอัตโนมัติพร้อมทีมงานดูแล
                  </p>
                </div>
              </div>
            </section>

            {/* Section 2: Featured Game Catalog */}
            <section id="catalog" className="max-w-[1200px] mx-auto px-6 py-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    เกมยอดนิยมทั้งหมด
                  </h2>
                  <p className="text-sm text-slate-400 mt-1.5">
                    เลือกเกมที่ต้องการเพื่อดูราคาแพ็กเกจและกรอก UID เติมเกมได้ทันที
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div
                    role="tablist"
                    aria-label="หมวดหมู่เกม"
                    className="flex items-center gap-1 p-1 bg-[#161920] border border-white/10 rounded-lg overflow-x-auto"
                  >
                    {CATEGORY_TABS.map((tab) => {
                      const active = categoryFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setCategoryFilter(tab.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative sm:w-60">
                    <Search
                      className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อเกม..."
                      aria-label="ค้นหาชื่อเกม"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#161920] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {filteredGames.length === 0 ? (
                <div className="bg-[#161920] border border-white/10 rounded-xl p-12 text-center">
                  <p className="text-base font-medium text-slate-200">
                    ไม่พบเกมที่ค้นหา
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setSearchQuery('');
                    }}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#212632] text-xs font-medium text-white hover:bg-[#2A303E] cursor-pointer"
                  >
                    แสดงเกมทั้งหมด
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredGames.map((game) => {
                    const lowestPrice = Math.min(...game.packages.map((p) => p.price));
                    return (
                      <a
                        key={game.id}
                        href={`/games/${game.slug}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          handleSelectGame(game);
                        }}
                        className="group text-left bg-[#161920] border border-white/10 hover:border-blue-500/60 rounded-xl overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <div className="aspect-[4/3] w-full bg-[#11141A] overflow-hidden">
                          <GameVisual
                            game={game}
                            className="transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between w-full">
                          <div>
                            <div className="text-xs text-slate-400 flex items-center gap-1.5 truncate">
                              <span>{game.publisher}</span>
                              <span aria-hidden="true">·</span>
                              <span>{game.categoryLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>{game.deliveryType}</span>
                            </div>
                            <h3 className="text-base font-semibold text-white mt-1.5 group-hover:text-blue-400 transition-colors">
                              {game.name}
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">
                              สกุลเงิน: {game.currencyName}
                            </p>
                          </div>

                          <div className="mt-5 pt-4 border-t border-white/10 flex items-baseline justify-between gap-2 w-full">
                            <span className="font-mono tabular-nums text-sm font-semibold text-white">
                              เริ่มต้น {formatBaht(lowestPrice)}
                            </span>
                            <span className="text-xs font-medium text-blue-400 whitespace-nowrap">
                              {game.maxDiscountLabel}
                            </span>
                          </div>
                        </div>
                      </a>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Promotions & How It Works */}
            <section className="max-w-[1200px] mx-auto px-6 py-14 border-t border-white/10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div id="promotions" className="lg:col-span-6 space-y-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                      โค้ดส่วนลดประจำสัปดาห์
                    </h2>
                    <p className="text-sm text-slate-400 mt-1">
                      คัดลอกโค้ดไปกรอกในหน้าตะกร้าสินค้าเพื่อรับส่วนลดเพิ่มทันที
                    </p>
                  </div>

                  <div className="space-y-3.5">
                    {PROMO_CODES.map((promo) => (
                      <div
                        key={promo.code}
                        className="bg-[#161920] border border-white/10 rounded-xl p-5 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-sm font-bold text-blue-400">
                              {promo.code}
                            </span>
                            <span className="text-xs text-slate-500">·</span>
                            <span className="text-sm font-semibold text-white">
                              {promo.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1.5">
                            {promo.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyPromo(promo.code)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-xs font-medium text-white shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          {copiedPromo === promo.code ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedPromo === promo.code ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div id="how-it-works" className="lg:col-span-6 space-y-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                      วิธีเติมเกมใน 3 ขั้นตอน
                    </h2>
                    <p className="text-sm text-slate-400 mt-1">
                      ปลอดภัย ไม่ต้องเข้าสู่ระบบด้วยรหัสผ่านเกมของคุณ
                    </p>
                  </div>

                  <div className="bg-[#161920] border border-white/10 rounded-xl divide-y divide-white/10">
                    <div className="p-5 flex items-start gap-4">
                      <span className="font-mono text-sm font-bold text-blue-400 shrink-0 mt-0.5">
                        01.
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          เลือกเกมและกรอก UID
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed mt-1">
                          กรอก OpenID, Riot ID หรือ Player ID ให้ถูกต้องครบถ้วน ไม่ต้องใช้รหัสผ่านเกมของคุณ
                        </p>
                      </div>
                    </div>

                    <div className="p-5 flex items-start gap-4">
                      <span className="font-mono text-sm font-bold text-blue-400 shrink-0 mt-0.5">
                        02.
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          เลือกแพ็กเกจและชำระเงิน
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed mt-1">
                          เลือกจำนวนคูปองหรือเพชรที่ต้องการ แล้วสแกนจ่ายผ่าน PromptPay QR หรือ TrueMoney Wallet
                        </p>
                      </div>
                    </div>

                    <div className="p-5 flex items-start gap-4">
                      <span className="font-mono text-sm font-bold text-blue-400 shrink-0 mt-0.5">
                        03.
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          รับเครดิตเข้าไอดีทันที
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed mt-1">
                          ระบบอัตโนมัติจัดส่งเข้าเกมภายใน 30 วินาที พร้อมออกใบเสร็จและเลขที่ออเดอร์สำหรับติดตามผล
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 4: Order Status Tracker */}
            <OrderTrackerSection
              orders={orders}
              onOpenOrder={(order) => setActiveOrderModal(order)}
            />

            {/* Section 5: Frequently Asked Questions */}
            <section id="faq" className="max-w-[1200px] mx-auto px-6 py-12 border-t border-white/10">
              <div className="mb-6">
                <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                  คำถามที่พบบ่อย (FAQ)
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  ข้อมูลสำคัญเกี่ยวกับระบบเติมเกมอัตโนมัติผ่าน UID และช่องทางชำระเงิน
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {FAQ_ITEMS.map((item) => (
                  <div
                    key={item.question}
                    className="bg-[#161920] border border-white/10 rounded-xl p-5"
                  >
                    <h3 className="text-sm font-semibold text-white">
                      {item.question}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed mt-2">
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#0B0D10]">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display font-bold text-sm text-white">PLAYCRED</span>
            <span aria-hidden="true">·</span>
            <span>© 2026 PLAYCRED Digital Top-Up Thailand</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => scrollToSection('catalog')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              รายชื่อเกม
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('promotions')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              โปรโมชั่น
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('order-tracker')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              เช็คสถานะคำสั่งซื้อ
            </button>
            <a
              href="https://www.facebook.com/profile.php?id=61597518351871"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              ติดต่อแอดมิน
            </a>
            <span>บริการลูกค้า 24 ชม.</span>
          </div>
        </div>
      </footer>

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={handleCartCheckout}
      />

      <PaymentModal
        order={activeOrderModal}
        onClose={() => setActiveOrderModal(null)}
        onConfirmPayment={handleConfirmPayment}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        user={currentUser}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
