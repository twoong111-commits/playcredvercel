import { ShoppingBag, Menu, X, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { User } from 'firebase/auth';

interface NavbarProps {
  cartCount: number;
  user: User | null;
  authReady: boolean;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onNavigateSection: (sectionId: string) => void;
  onBackHome: () => void;
}

export function Navbar({
  cartCount,
  user,
  authReady,
  onOpenAuth,
  onOpenCart,
  onNavigateSection,
  onBackHome,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0F1115]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onBackHome();
          }}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-sm"
        >
          PLAYCRED
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          <button
            type="button"
            onClick={() => handleLinkClick('catalog')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            เกมทั้งหมด
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('promotions')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            โปรโมชั่น
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('how-it-works')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            วิธีเติมเกม
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('order-tracker')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            เช็คออเดอร์
          </button>
          <a
            href="https://www.facebook.com/profile.php?id=61597518351871"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            ติดต่อแอดมิน
          </a>
        </nav>

        {/* Zone 3: Account & Cart actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          {authReady && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:text-white bg-[#161920] hover:bg-[#1E222B] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'บัญชีผู้ใช้'}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover shrink-0"
                />
              ) : (
                <UserIcon className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              )}
              <span className="max-w-[96px] sm:max-w-[130px] truncate">
                {user
                  ? user.displayName || user.email?.split('@')[0] || 'บัญชีของฉัน'
                  : 'เข้าสู่ระบบ'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>ตะกร้าสินค้า</span>
            {cartCount > 0 && (
              <span className="font-mono tabular-nums text-xs bg-white/20 px-1.5 py-0.5 rounded">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg border border-white/10 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#14171D] px-6 py-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => handleLinkClick('catalog')}
            className="text-left text-sm font-medium text-slate-200 hover:text-white py-2"
          >
            เกมทั้งหมด
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('promotions')}
            className="text-left text-sm font-medium text-slate-200 hover:text-white py-2"
          >
            โปรโมชั่น
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('how-it-works')}
            className="text-left text-sm font-medium text-slate-200 hover:text-white py-2"
          >
            วิธีเติมเกม
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('order-tracker')}
            className="text-left text-sm font-medium text-slate-200 hover:text-white py-2"
          >
            เช็คออเดอร์
          </button>
          <a
            href="https://www.facebook.com/profile.php?id=61597518351871"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileMenuOpen(false)}
            className="text-left text-sm font-medium text-slate-200 hover:text-white py-2"
          >
            ติดต่อแอดมิน
          </a>
          {authReady && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth();
              }}
              className="text-left text-sm font-medium text-blue-400 hover:text-blue-300 py-2 border-t border-white/10 pt-3"
            >
              {user
                ? `บัญชีของฉัน (${user.displayName || user.email || 'สมาชิก'})`
                : 'เข้าสู่ระบบ / สมัครสมาชิก'}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
