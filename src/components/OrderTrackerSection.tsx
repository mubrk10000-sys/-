import { useEffect, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Search } from 'lucide-react';
import type { PublicOrderReceipt } from '../../shared/types';
import { InvoiceCard } from './InvoiceCard';

interface OrderTrackerSectionProps {
  recentOrder: { orderId: string; trackingPin: string } | null;
}

export function OrderTrackerSection({ recentOrder }: OrderTrackerSectionProps) {
  const [orderId, setOrderId] = useState('');
  const [trackingPin, setTrackingPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublicOrderReceipt | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (recentOrder) {
      setOrderId(recentOrder.orderId);
      setTrackingPin(recentOrder.trackingPin);
    }
  }, [recentOrder]);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);
    setLoading(true);

    try {
      const response = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, trackingPin }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'تعذر العثور على الطلب.');
        return;
      }
      setResult(data);
    } catch {
      setErrorMsg('حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <section id="tracker" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-white/8 bg-[#121216] p-6 sm:p-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-bold text-[#F5F3EE] [text-wrap:balance]">
              تتبع الطلب واستلام الروابط
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A19E95]">
              أدخل رقم الطلب ورمز التتبع السري الذي ظهر لك عند إتمام الطلب. فور تأكيد الدفع من الإدارة،
              سيظهر رابط النيترو المخصص لك هنا بشكل حصري.
            </p>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleLookup} className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label htmlFor="trackOrderId" className="block text-xs font-medium text-[#D5D1C8]">
                  رقم الطلب
                </label>
                <input
                  id="trackOrderId"
                  type="text"
                  required
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="SM-123456"
                  dir="ltr"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-2.5 text-sm font-mono-num text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="trackPin" className="block text-xs font-medium text-[#D5D1C8]">
                  رمز التتبع السري
                </label>
                <input
                  id="trackPin"
                  type="text"
                  required
                  value={trackingPin}
                  onChange={(e) => setTrackingPin(e.target.value)}
                  placeholder="A1B2C3D4"
                  dir="ltr"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-2.5 text-sm font-mono-num text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{loading ? 'فحص...' : 'استعلام'}</span>
                </button>
              </div>
            </form>

            {errorMsg && (
              <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {errorMsg}
              </p>
            )}

            {result && (
              <div className="mt-6 space-y-4">
                <InvoiceCard
                  orderId={result.orderId}
                  invoiceNumber={result.invoiceNumber}
                  status={result.status}
                  createdAt={result.createdAt}
                  buyerDiscord={result.buyerDiscord}
                  paymentMethodNameAr={result.paymentMethodNameAr}
                  items={result.items}
                  totalSar={result.totalSar}
                  verificationHash={result.verificationHash}
                  fulfillmentNoteAr={result.fulfillmentNoteAr}
                />

                {result.status === 'COMPLETED' && result.deliveredLinks && result.deliveredLinks.length > 0 && (
                  <div className="space-y-2 rounded-2xl border border-[#D4AF37]/30 bg-[#0A0A0C] p-5">
                    <p className="text-xs font-semibold text-[#D4AF37]">روابط التفعيل الخاصة بطلبك:</p>
                    {result.deliveredLinks.map((link) => (
                      <div
                        key={link}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#121216] p-3"
                      >
                        <code className="font-mono-num text-xs text-[#F5F3EE] break-all" dir="ltr">
                          {link}
                        </code>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyLink(link)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#18181D] px-2.5 py-1.5 text-xs text-[#F5F3EE] hover:border-[#D4AF37]/40 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{copiedUrl === link ? 'تم النسخ' : 'نسخ'}</span>
                          </button>
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#E2C04D]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>تفعيل</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
