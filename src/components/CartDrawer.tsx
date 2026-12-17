import { useState, type FormEvent } from 'react';
import { CheckCircle2, Copy, Minus, Plus, Shield, Trash2, X } from 'lucide-react';
import type { OrderItemSummary, OrderStatus, PaymentMethod, ProductItem } from '../../shared/types';
import { InvoiceCard } from './InvoiceCard';

export interface CartLine {
  product: ProductItem;
  quantity: number;
}

interface CreatedOrderReceipt {
  orderId: string;
  invoiceNumber?: string;
  trackingPin: string;
  status: OrderStatus;
  totalSar: number;
  paymentMethodNameAr: string;
  buyerDiscord: string;
  items: OrderItemSummary[];
  createdAt: string;
  verificationHash?: string;
  messageAr: string;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartLine[];
  paymentMethods: PaymentMethod[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderCreated: (receipt: { orderId: string; trackingPin: string }) => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  paymentMethods,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartDrawerProps) {
  const [paymentMethodId, setPaymentMethodId] = useState<string>('bank_transfer');
  const [buyerDiscord, setBuyerDiscord] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [senderName, setSenderName] = useState('');
  const [serverInviteUrl, setServerInviteUrl] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CreatedOrderReceipt | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen) return null;

  const totalSar = items.reduce((sum, l) => sum + l.product.priceSar * l.quantity, 0);
  const needsServerInvite = items.some((l) => l.product.requiresServerInvite);
  const selectedPayment = paymentMethods.find((m) => m.id === paymentMethodId) || paymentMethods[0];

  async function handleCopy(label: string, value: string) {
    let copied = false;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
          })),
          paymentMethodId,
          buyerDiscord,
          buyerContact,
          senderName,
          serverInviteUrl: needsServerInvite ? serverInviteUrl : undefined,
          transferReference,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'تعذر إرسال الطلب. تأكد من الحقول المدخلة.');
        return;
      }

      setReceipt({
        orderId: data.orderId,
        invoiceNumber: data.invoiceNumber,
        trackingPin: data.trackingPin,
        status: data.status || 'PENDING_PAYMENT',
        totalSar: data.totalSar,
        paymentMethodNameAr: data.paymentMethodNameAr,
        buyerDiscord: data.buyerDiscord || buyerDiscord,
        items: data.items || [],
        createdAt: data.createdAt || new Date().toISOString(),
        verificationHash: data.verificationHash,
        messageAr: data.messageAr,
      });
      onClearCart();
      setTransferReference('');
      onOrderCreated({ orderId: data.orderId, trackingPin: data.trackingPin });
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات وإتمام الطلب"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-r border-white/10 bg-[#0A0A0C]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <h2 className="font-display text-lg font-bold text-[#F5F3EE]">
            {receipt ? 'إيصال الطلب المحمي' : 'سلة المشتريات'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              setErrorMsg(null);
              onClose();
            }}
            className="rounded-lg p-2 text-[#A19E95] hover:bg-white/5 hover:text-[#F5F3EE] cursor-pointer"
            aria-label="إغلاق السلة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {receipt ? (
            <div className="space-y-6">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                <div className="flex items-center gap-2.5 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <h3 className="font-display text-base font-semibold">تم تسجيل طلبك بنجاح</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#D5D1C8]">
                  {receipt.messageAr}
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-white/8 bg-[#121216] p-5">
                <div className="flex items-center justify-between border-b border-white/6 pb-3">
                  <div>
                    <p className="text-xs text-[#A19E95]">رقم الطلب</p>
                    <p className="mt-1 font-mono-num text-lg font-bold text-[#F5F3EE]">{receipt.orderId}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('orderId', receipt.orderId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181D] px-3 py-1.5 text-xs text-[#F5F3EE] hover:border-[#D4AF37]/40 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedField === 'orderId' ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between border-b border-white/6 pb-3">
                  <div>
                    <p className="text-xs text-[#A19E95]">رمز التتبع السري (احفظه لاستلام الرابط)</p>
                    <p className="mt-1 font-mono-num text-lg font-bold text-[#D4AF37]">{receipt.trackingPin}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('pin', receipt.trackingPin)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181D] px-3 py-1.5 text-xs text-[#F5F3EE] hover:border-[#D4AF37]/40 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedField === 'pin' ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>
              </div>

              <InvoiceCard
                orderId={receipt.orderId}
                invoiceNumber={receipt.invoiceNumber}
                status={receipt.status}
                createdAt={receipt.createdAt}
                buyerDiscord={receipt.buyerDiscord}
                paymentMethodNameAr={receipt.paymentMethodNameAr}
                items={receipt.items}
                totalSar={receipt.totalSar}
                verificationHash={receipt.verificationHash}
              />

              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  onClose();
                  document.getElementById('tracker')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] cursor-pointer"
              >
                الانتقال إلى صفحة تتبع الطلب
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <p className="text-base font-medium text-[#F5F3EE]">السلة فارغة حالياً</p>
              <p className="mt-2 text-xs text-[#A19E95]">أضف باقة نيترو أو بوستات من القائمة للمتابعة.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Items */}
              <div className="space-y-3">
                {items.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-[#121216] p-4"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[#F5F3EE]">{product.nameAr}</h3>
                      <p className="mt-1 font-mono-num text-xs text-[#D4AF37]">
                        {product.priceSar * quantity} ر.س ({product.priceSar} ر.س × {quantity})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, -1)}
                        className="rounded-lg border border-white/10 bg-[#18181D] p-1.5 text-[#F5F3EE] hover:border-[#D4AF37]/40 cursor-pointer"
                        aria-label="إنقاص الكمية"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-num w-6 text-center text-sm font-medium">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, 1)}
                        disabled={quantity >= product.stockCount || quantity >= 10}
                        className="rounded-lg border border-white/10 bg-[#18181D] p-1.5 text-[#F5F3EE] hover:border-[#D4AF37]/40 disabled:opacity-40 cursor-pointer"
                        aria-label="زيادة الكمية"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        className="rounded-lg p-1.5 text-[#A19E95] hover:text-rose-400 cursor-pointer"
                        aria-label="إزالة المنتج"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Checkout Form */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-white/8 pt-6">
                <div>
                  <label htmlFor="paymentMethod" className="block text-xs font-medium text-[#D5D1C8]">
                    طريقة الدفع
                  </label>
                  <select
                    id="paymentMethod"
                    value={paymentMethodId}
                    onChange={(e) => setPaymentMethodId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#121216] px-3.5 py-2.5 text-sm text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {paymentMethods.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nameAr}
                      </option>
                    ))}
                  </select>
                  {selectedPayment && (
                    <div className="mt-2 space-y-2 rounded-xl border border-white/8 bg-[#18181D] p-3.5 text-xs leading-relaxed text-[#A19E95]">
                      <p>{selectedPayment.instructionsAr}</p>
                      {selectedPayment.iban && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/30 bg-[#0A0A0C] px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#A19E95]">{selectedPayment.bankNameAr}</p>
                            <code className="font-mono-num text-xs font-semibold text-[#F5F3EE] break-all" dir="ltr">
                              {selectedPayment.iban}
                            </code>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy('checkoutIban', selectedPayment.iban!)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] shrink-0 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{copiedField === 'checkoutIban' ? 'تم النسخ' : 'نسخ الآيبان'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="buyerDiscord" className="block text-xs font-medium text-[#D5D1C8]">
                    حسابك في ديسكورد
                  </label>
                  <input
                    id="buyerDiscord"
                    type="text"
                    required
                    value={buyerDiscord}
                    onChange={(e) => setBuyerDiscord(e.target.value)}
                    placeholder="مثال: belo_vip"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#121216] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#6E6B64] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="buyerContact" className="block text-xs font-medium text-[#D5D1C8]">
                    رقم الجوال أو البريد الإلكتروني
                  </label>
                  <input
                    id="buyerContact"
                    type="text"
                    required
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    placeholder="05XXXXXXXX أو name@example.com"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#121216] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#6E6B64] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                {needsServerInvite && (
                  <div>
                    <label htmlFor="serverInvite" className="block text-xs font-medium text-[#D5D1C8]">
                      رابط دعوة السيرفر (مطلوب للبوستات)
                    </label>
                    <input
                      id="serverInvite"
                      type="url"
                      required
                      value={serverInviteUrl}
                      onChange={(e) => setServerInviteUrl(e.target.value)}
                      placeholder="https://discord.gg/yourserver"
                      className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#121216] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#6E6B64] focus:border-[#D4AF37] focus:outline-none"
                      dir="ltr"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="senderName" className="block text-xs font-medium text-[#D5D1C8]">
                    اسم المحوّل / صاحب الحساب الدافع
                  </label>
                  <input
                    id="senderName"
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="الاسم الظاهر في الحوالة أو البطاقة"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#121216] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#6E6B64] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="transferReference" className="block text-xs font-medium text-[#D5D1C8]">
                    رقم المرجع / الحوالة للتحقق من الدفع
                  </label>
                  <input
                    id="transferReference"
                    type="text"
                    required
                    value={transferReference}
                    onChange={(e) => setTransferReference(e.target.value)}
                    placeholder="رقم العملية المرجعي أو آخر 4 أرقام"
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#121216] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#6E6B64] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-white/8 pt-4">
                  <span className="text-sm text-[#A19E95]">الإجمالي النهائي</span>
                  <span className="font-mono-num text-xl font-bold text-[#D4AF37]">{totalSar} ر.س</span>
                </div>

                <p className="rounded-xl border border-white/8 bg-[#121216] p-3 text-[11px] leading-relaxed text-[#A19E95]">
                  فور التأكيد، تصدر لك فاتورة إلكترونية موثقة وتُرسل نسخة منها مباشرة لصاحب المتجر لمطابقة الحوالة وتسليم رابطك فوراً.
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3.5 text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] disabled:opacity-60 cursor-pointer"
                >
                  <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{submitting ? 'جاري إصدار الفاتورة وتسجيل الطلب...' : 'تأكيد وإصدار الفاتورة بأمان'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
