import { useCallback, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import type { DeliveryProof, PaymentMethod, ProductItem, VerifiedReview } from '../shared/types';
import { AdminVaultView } from './components/AdminVaultView';
import { CartDrawer, type CartLine } from './components/CartDrawer';
import { Navbar } from './components/Navbar';
import { OrderTrackerSection } from './components/OrderTrackerSection';
import { PaymentMethodsSection } from './components/PaymentMethodsSection';
import { ProductGrid } from './components/ProductGrid';
import { ProofsAndReviewsSection } from './components/ProofsAndReviewsSection';
import { StorefrontHero } from './components/StorefrontHero';
import { BeloLogo } from './components/SumouLogo';

interface StorefrontResponse {
  products: ProductItem[];
  paymentMethods: PaymentMethod[];
  reviews: VerifiedReview[];
  proofs: DeliveryProof[];
  stats: {
    completedOrdersCount: number;
    averageRating: number;
    totalReviews: number;
    nitroAvailable: boolean;
  };
}

export default function App() {
  const [storefront, setStorefront] = useState<StorefrontResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'store' | 'admin'>('store');

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [recentOrder, setRecentOrder] = useState<{ orderId: string; trackingPin: string } | null>(null);

  const loadStorefront = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront');
      if (!res.ok) throw new Error('تعذر تحميل بيانات المتجر');
      const data = (await res.json()) as StorefrontResponse;
      setStorefront(data);
      setLoadError(null);
    } catch {
      setLoadError('تعذر الاتصال بخادم المتجر. يرجى تحديث الصفحة.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  function handleAddToCart(product: ProductItem) {
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stockCount || existing.quantity >= 10) return prev;
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setRecentlyAddedId(product.id);
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === product.id ? null : curr));
    }, 1200);
  }

  function handleUpdateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const nextQty = l.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > l.product.stockCount || nextQty > 10) return l;
          return { ...l, quantity: nextQty };
        })
        .filter((l): l is CartLine => l !== null)
    );
  }

  function handleRemoveItem(productId: string) {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  }

  function handleNavigateStore(sectionId?: string) {
    setActiveView('store');
    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const totalCartItems = cart.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F5F3EE]">
      <Navbar
        cartCount={totalCartItems}
        onOpenCart={() => setCartOpen(true)}
        onOpenAdmin={() => {
          setActiveView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        activeView={activeView}
        onNavigateStore={handleNavigateStore}
      />

      {loading ? (
        <main className="mx-auto max-w-7xl px-4 py-24 text-center text-sm text-[#A19E95]">
          جاري تجهيز بيلو ستور...
        </main>
      ) : loadError || !storefront ? (
        <main className="mx-auto max-w-xl px-4 py-24 text-center">
          <p className="text-sm text-rose-300">{loadError || 'تعذر تحميل المتجر.'}</p>
          <button
            type="button"
            onClick={loadStorefront}
            className="mt-4 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </main>
      ) : activeView === 'admin' ? (
        <main>
          <AdminVaultView
            onBackToStore={() => handleNavigateStore()}
            onStoreChanged={loadStorefront}
          />
        </main>
      ) : (
        <main>
          <StorefrontHero
            stats={storefront.stats}
            onExplorePackages={() => handleNavigateStore('packages')}
            onGoToTracker={() => handleNavigateStore('tracker')}
          />

          <ProductGrid
            products={storefront.products}
            onAddToCart={handleAddToCart}
            recentlyAddedId={recentlyAddedId}
          />

          <PaymentMethodsSection methods={storefront.paymentMethods} />

          <ProofsAndReviewsSection
            proofs={storefront.proofs}
            reviews={storefront.reviews}
            averageRating={storefront.stats.averageRating}
            onReviewSubmitted={(rev) =>
              setStorefront((prev) =>
                prev
                  ? {
                      ...prev,
                      reviews: [rev, ...prev.reviews],
                      stats: { ...prev.stats, totalReviews: prev.stats.totalReviews + 1 },
                    }
                  : prev
              )
            }
          />

          <OrderTrackerSection recentOrder={recentOrder} />
        </main>
      )}

      {/* Quiet Luxury Footer */}
      <footer className="mt-16 border-t border-white/8 bg-[#0A0A0C]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#A19E95] sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BeloLogo className="h-6 w-6" />
            <span>بيلو ستور للخدمات الرقمية · جميع الحقوق محفوظة</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigateStore('packages')}
              className="hover:text-[#F5F3EE] cursor-pointer"
            >
              الباقات
            </button>
            <button
              type="button"
              onClick={() => handleNavigateStore('tracker')}
              className="hover:text-[#F5F3EE] cursor-pointer"
            >
              تتبع الطلب
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 hover:text-[#D4AF37] cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بوابة الإدارة</span>
            </button>
          </div>
        </div>
      </footer>

      {storefront && (
        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          paymentMethods={storefront.paymentMethods}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={() => setCart([])}
          onOrderCreated={(rec) => setRecentOrder(rec)}
        />
      )}
    </div>
  );
}
