import { useState, type FormEvent } from 'react';
import { CheckCheck, ShieldCheck, Star } from 'lucide-react';
import type { DeliveryProof, VerifiedReview } from '../../shared/types';

interface ProofsAndReviewsSectionProps {
  proofs: DeliveryProof[];
  reviews: VerifiedReview[];
  averageRating: number;
  onReviewSubmitted: (review: VerifiedReview) => void;
}

export function ProofsAndReviewsSection({
  proofs,
  reviews,
  averageRating,
  onReviewSubmitted,
}: ProofsAndReviewsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [trackingPin, setTrackingPin] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          trackingPin,
          customerName,
          rating,
          comment,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'تعذر نشر التقييم.');
        return;
      }
      onReviewSubmitted(data.review);
      setSuccessMsg('شكراً لك! تم توثيق تقييمك ونشره في المتجر.');
      setOrderId('');
      setTrackingPin('');
      setCustomerName('');
      setComment('');
      setShowForm(false);
    } catch {
      setErrorMsg('حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="proofs" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-t border-white/8 pt-12 space-y-14">
        {/* Verified Delivery Proofs */}
        <div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F5F3EE] sm:text-3xl [text-wrap:balance]">
                أدلة التسليم والتفعيل الموثقة
              </h2>
              <p className="mt-2 text-sm text-[#A19E95]">
                سجل شفاف للطلبات المكتملة مع حفظ خصوصية حسابات العملاء وتوثيق البصمة الرقمية لكل عملية.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#D4AF37]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تحديث تلقائي فور كل تسليم</span>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {proofs.slice(0, 6).map((proof) => (
              <div
                key={proof.id}
                className="flex flex-col justify-between rounded-2xl border border-white/8 bg-[#121216] p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#A19E95]">
                      <span className="font-mono-num text-[#D4AF37]">{proof.orderRef}</span>
                      <span aria-hidden="true">·</span>
                      <span>{proof.timeAr}</span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-[#F5F3EE]">
                      {proof.serviceAr}
                    </h3>
                  </div>
                  <CheckCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/6 pt-3 text-xs">
                  <span className="text-[#D5D1C8]">{proof.statusAr}</span>
                  <span className="font-mono-num text-[#A19E95]" dir="ltr">
                    {proof.serverOrTarget} · {proof.verificationHash}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Verified Customer Reviews */}
        <div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F5F3EE] sm:text-3xl [text-wrap:balance]">
                تقييمات العملاء الموثقين
              </h2>
              <div className="mt-2 flex items-center gap-3 text-sm text-[#A19E95]">
                <span className="font-mono-num font-semibold text-[#D4AF37]">{averageRating} / 5</span>
                <span aria-hidden="true">·</span>
                <span>بناءً على {reviews.length} تقييم موثق برقم طلب</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowForm((prev) => !prev);
                setErrorMsg(null);
              }}
              className="self-start rounded-xl border border-[#D4AF37]/40 bg-[#121216] px-4 py-2.5 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
            >
              {showForm ? 'إغلاق نموذج التقييم' : 'إضافة تقييم لطلب مكتمل'}
            </button>
          </div>

          {successMsg && (
            <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              {successMsg}
            </p>
          )}

          {showForm && (
            <form
              onSubmit={handleSubmitReview}
              className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-6"
            >
              <p className="text-xs text-[#A19E95]">
                لحماية التقييمات من التكرار والانتحال، يجب إدخال رقم الطلب المكتمل ورمز التتبع السري الخاص بك.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="revOrderId" className="block text-xs font-medium text-[#D5D1C8]">
                    رقم الطلب
                  </label>
                  <input
                    id="revOrderId"
                    type="text"
                    required
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    placeholder="SM-123456"
                    dir="ltr"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-2.5 text-sm font-mono-num text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="revPin" className="block text-xs font-medium text-[#D5D1C8]">
                    رمز التتبع السري
                  </label>
                  <input
                    id="revPin"
                    type="text"
                    required
                    value={trackingPin}
                    onChange={(e) => setTrackingPin(e.target.value)}
                    placeholder="8 أحرف/أرقام"
                    dir="ltr"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-2.5 text-sm font-mono-num text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="revName" className="block text-xs font-medium text-[#D5D1C8]">
                    الاسم الظاهر
                  </label>
                  <input
                    id="revName"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="الاسم أو اللقب"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-[#D5D1C8]">التقييم:</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRating(num)}
                      className="p-1 cursor-pointer"
                      aria-label={`${num} نجوم`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          num <= rating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#6E6B64]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="revComment" className="block text-xs font-medium text-[#D5D1C8]">
                  تجربتك مع المتجر
                </label>
                <textarea
                  id="revComment"
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="اكتب رأيك حول سرعة التسليم وجودة الخدمة..."
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'جاري التحقق والنشر...' : 'نشر التقييم الموثق'}
              </button>
            </form>
          )}

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="flex flex-col justify-between rounded-2xl border border-white/8 bg-[#121216] p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1" aria-label={`تقييم ${rev.rating} من 5`}>
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-4 w-4 ${
                            idx < rev.rating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#3A3833]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="font-mono-num text-xs text-[#A19E95]">
                      طلب موثق {rev.verifiedOrderRef}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#F5F3EE]">{rev.comment}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/6 pt-3 text-xs text-[#A19E95]">
                  <span className="font-medium text-[#D5D1C8]">{rev.customerName}</span>
                  <span>
                    {rev.productNameAr} · {rev.dateAr}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
