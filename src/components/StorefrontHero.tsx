import { useState } from 'react';
import { ArrowDownLeft, ShieldCheck } from 'lucide-react';
import { BeloLogo } from './SumouLogo';

interface StorefrontHeroProps {
  stats: {
    completedOrdersCount: number;
    averageRating: number;
    totalReviews: number;
    nitroAvailable: boolean;
  };
  onExplorePackages: () => void;
  onGoToTracker: () => void;
}

export function StorefrontHero({ stats, onExplorePackages, onGoToTracker }: StorefrontHeroProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 lg:px-8 lg:pt-14">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        {/* Copy Column */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/8 bg-[#121216] p-8 sm:p-10 lg:col-span-6">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#A19E95]">
              <BeloLogo className="h-6 w-6 shrink-0" />
              <span className="font-medium text-[#D4AF37]">سيرفر بيلو ستور</span>
              <span aria-hidden="true">·</span>
              <span>تسليم محمي وموثق</span>
              <span aria-hidden="true">·</span>
              <span>أسعار معتمدة بالريال السعودي</span>
            </div>

            <h1 className="font-display text-3xl font-bold leading-[1.2] text-[#F5F3EE] sm:text-4xl lg:text-5xl [text-wrap:balance]">
              عضويات ديسكورد الفاخرة بأسعار مباشرة وحماية متكاملة
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#A19E95]">
              احصل على روابط نيترو قفت مفحوصة مسبقاً وبوستات سيرفر ثابتة بتوثيق كامل لكل طلب.
              تُحفظ كافة الروابط في خزنة خادم معزولة ولا تُسلم إلا بعد تأكيد السداد الرسمي برقم تتبع خاص بك.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 pt-4">
            <button
              type="button"
              onClick={onExplorePackages}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>استعراض الباقات</span>
              <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onGoToTracker}
              className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#18181D] px-6 py-3 text-sm font-medium text-[#F5F3EE] hover:border-[#D4AF37]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
              <span>تتبع واستلام الطلب</span>
            </button>
          </div>
        </div>

        {/* Visual Column */}
        <div className="relative overflow-hidden rounded-2xl border border-white/8 bg-[#121216] min-h-[280px] lg:col-span-6">
          {!imgError ? (
            <img
              src="/src/assets/images/hero_sumou_luxury_1797486488306.jpg"
              alt="بطاقة عضوية بيلو ستور الذهبية الفاخرة على حجر البازلت"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full min-h-[300px] w-full flex-col items-center justify-center bg-gradient-to-br from-[#18181D] via-[#121216] to-[#0A0A0C] p-8 text-center">
              <BeloLogo className="h-14 w-14 mb-3" />
              <span className="font-display text-3xl font-bold text-[#D4AF37]">بيلو ستور</span>
              <span className="mt-2 text-sm text-[#A19E95]">بوابة العضويات الرقمية الموثقة</span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0C]/45 via-transparent to-transparent" />
        </div>
      </div>

      {/* Full-width 4-column KPI Strip directly below Hero split */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-white/8 bg-[#121216] px-5 py-4">
          <p className="text-xs text-[#A19E95]">توفر روابط النيترو</p>
          <p className="mt-1 font-display text-xl font-semibold text-[#D4AF37]">
            {stats.nitroAvailable ? 'متاح للتسليم' : 'غير متوفر'}
          </p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#121216] px-5 py-4">
          <p className="text-xs text-[#A19E95]">إجمالي الطلبات الموثقة</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#F5F3EE]">+{stats.completedOrdersCount}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#121216] px-5 py-4">
          <p className="text-xs text-[#A19E95]">متوسط تقييم العملاء</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#D4AF37]">
            {stats.averageRating} / 5
          </p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#121216] px-5 py-4">
          <p className="text-xs text-[#A19E95]">بوابات الدفع المعتمدة</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#F5F3EE]">8 طرق</p>
        </div>
      </div>
    </section>
  );
}
