import { ShoppingBag } from 'lucide-react';
import { BeloLogo } from './SumouLogo';

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  activeView: 'store' | 'admin';
  onNavigateStore: (sectionId?: string) => void;
}

export function Navbar({
  cartCount,
  onOpenCart,
  onOpenAdmin,
  activeView,
  onNavigateStore,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0A0A0C]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigateStore()}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#F5F3EE] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4AF37]"
        >
          <BeloLogo className="w-8 h-8 shrink-0" />
          <span className="font-display">بيلو ستور</span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A19E95]" aria-label="التنقل الرئيسي">
          <button
            type="button"
            onClick={() => onNavigateStore('packages')}
            className="hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            الباقات
          </button>
          <button
            type="button"
            onClick={() => onNavigateStore('payments')}
            className="hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            طرق الدفع
          </button>
          <button
            type="button"
            onClick={() => onNavigateStore('proofs')}
            className="hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            التقييمات والأدلة
          </button>
          <button
            type="button"
            onClick={() => onNavigateStore('tracker')}
            className="hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            تتبع الطلب
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'admin' ? 'text-[#D4AF37]' : 'hover:text-[#F5F3EE]'
            }`}
          >
            بوابة الإدارة
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>السلة</span>
            <span className="font-mono-num">({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
