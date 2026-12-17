import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import type { ProductCategory, ProductItem } from '../../shared/types';

interface ProductGridProps {
  products: ProductItem[];
  onAddToCart: (product: ProductItem) => void;
  recentlyAddedId: string | null;
}

export function ProductGrid({ products, onAddToCart, recentlyAddedId }: ProductGridProps) {
  const [filter, setFilter] = useState<'all' | ProductCategory>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filtered = filter === 'all' ? products : products.filter((p) => p.category === filter);

  return (
    <section id="packages" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-5 border-b border-white/8 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F5F3EE] sm:text-3xl [text-wrap:balance]">
            الباقات والعضويات المتوفرة
          </h2>
          <p className="mt-2 text-sm text-[#A19E95]">
            أسعار ثابتة وواضحة بالريال السعودي مع تسليم موثق وفحص تلقائي قبل التفعيل.
          </p>
        </div>

        {/* Interactive filter controls */}
        <div className="inline-flex items-center gap-1 rounded-xl border border-white/8 bg-[#121216] p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'all'
                ? 'bg-[#D4AF37] text-[#0A0A0C]'
                : 'text-[#A19E95] hover:text-[#F5F3EE]'
            }`}
          >
            جميع الباقات
          </button>
          <button
            type="button"
            onClick={() => setFilter('nitro')}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'nitro'
                ? 'bg-[#D4AF37] text-[#0A0A0C]'
                : 'text-[#A19E95] hover:text-[#F5F3EE]'
            }`}
          >
            النيترو والروابط
          </button>
          <button
            type="button"
            onClick={() => setFilter('boosts')}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'boosts'
                ? 'bg-[#D4AF37] text-[#0A0A0C]'
                : 'text-[#A19E95] hover:text-[#F5F3EE]'
            }`}
          >
            بوستات السيرفر
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => {
          const isMaintenance = Boolean(product.underMaintenance);
          const isOut = product.stockCount <= 0;
          const isDisabled = isMaintenance || isOut;
          const wasAdded = recentlyAddedId === product.id;

          return (
            <article
              key={product.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-[#121216] transition-transform duration-200 ${
                isMaintenance ? 'opacity-80' : 'hover:-translate-y-0.5'
              }`}
            >
              {/* Product Visual (4:3 uniform aspect) */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#18181D]">
                {!failedImages[product.id] ? (
                  <img
                    src={product.image}
                    alt={product.nameAr}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                    }
                    className={`h-full w-full object-cover transition-transform duration-300 ${
                      isMaintenance ? 'grayscale-[45%]' : 'group-hover:scale-[1.03]'
                    }`}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#18181D] to-[#0A0A0C] p-6 text-center">
                    <span className="font-display text-lg font-bold text-[#D4AF37]">
                      {product.nameAr}
                    </span>
                    <span className="mt-1 text-xs text-[#A19E95]">{product.durationLabel}</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121216] via-transparent to-transparent" />
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  {/* Clean unboxed metadata */}
                  <div className="flex items-center gap-2 text-xs text-[#A19E95]">
                    <span>{product.category === 'nitro' ? 'نيترو ديسكورد' : 'بوستات سيرفر'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.durationLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        isMaintenance
                          ? 'text-amber-300'
                          : isOut
                          ? 'text-rose-400'
                          : 'text-[#D4AF37]'
                      }
                    >
                      {isMaintenance
                        ? 'قيد الصيانة حالياً'
                        : isOut
                        ? 'نفد المخزون'
                        : 'متوفر للتسليم'}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-lg font-semibold text-[#F5F3EE]">
                      {product.nameAr}
                    </h3>
                    <p className="font-mono-num text-xl font-bold text-[#D4AF37] shrink-0">
                      {product.priceSar} <span className="text-xs font-medium text-[#A19E95]">ر.س</span>
                    </p>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#A19E95]">
                    {product.subtitleAr}
                  </p>

                  <ul className="mt-4 space-y-2 border-t border-white/6 pt-4 text-xs text-[#D5D1C8]">
                    {product.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onAddToCart(product)}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isDisabled
                        ? 'cursor-not-allowed border border-white/8 bg-white/5 text-[#8E8A82]'
                        : wasAdded
                        ? 'cursor-pointer bg-emerald-500 text-[#0A0A0C]'
                        : 'cursor-pointer bg-[#D4AF37] text-[#0A0A0C] hover:bg-[#E2C04D]'
                    }`}
                  >
                    {isMaintenance ? (
                      <span>قيد الصيانة — غير متاح مؤقتاً</span>
                    ) : wasAdded ? (
                      <>
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>تمت الإضافة للسلة</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{isOut ? 'غير متوفر حالياً' : 'إضافة إلى السلة'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
