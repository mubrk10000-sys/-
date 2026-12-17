import { useState } from 'react';
import { Building2, Check, Coins, Copy, CreditCard, Globe, Landmark, Smartphone, Wallet } from 'lucide-react';
import type { PaymentMethod } from '../../shared/types';

interface PaymentMethodsSectionProps {
  methods: PaymentMethod[];
}

function getMethodIcon(id: string) {
  switch (id) {
    case 'mada':
    case 'visa_master':
      return <CreditCard className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />;
    case 'apple_pay':
    case 'stcpay':
    case 'urpay':
      return <Smartphone className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />;
    case 'bank_transfer':
      return <Landmark className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />;
    case 'paypal':
      return <Globe className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />;
    case 'crypto_usdt':
      return <Coins className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />;
    default:
      return <Wallet className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />;
  }
}

export function PaymentMethodsSection({ methods }: PaymentMethodsSectionProps) {
  const [copiedIban, setCopiedIban] = useState<string | null>(null);

  async function copyIban(iban: string) {
    let copied = false;
    try {
      await navigator.clipboard.writeText(iban);
      copied = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = iban;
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
      setCopiedIban(iban);
      setTimeout(() => setCopiedIban(null), 1800);
    }
  }

  return (
    <section id="payments" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-t border-white/8 pt-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F3EE] sm:text-3xl [text-wrap:balance]">
              جميع طرق الدفع المعتمدة
            </h2>
            <p className="mt-2 text-sm text-[#A19E95]">
              ادفع بالوسيلة الأنسب لك محلياً أو دولياً مع مطابقة رقم المرجع وتوثيق الفاتورة رقمياً.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#A19E95]">
            <Building2 className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
            <span>لا يتم تمرير أي رابط قبل تأكيد الحوالة</span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {methods.map((method) => (
            <div
              key={method.id}
              className="flex flex-col justify-between rounded-2xl border border-white/8 bg-[#121216] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/8 bg-[#18181D]">
                    {getMethodIcon(method.id)}
                  </div>
                  <span className="text-xs text-[#A19E95]">{method.groupAr}</span>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[#F5F3EE]">
                  {method.nameAr}
                </h3>
                {method.iban ? (
                  <div className="mt-2 space-y-2">
                    <p className="text-xs text-[#A19E95]">{method.bankNameAr}</p>
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/25 bg-[#0A0A0C] px-2.5 py-2">
                      <code className="font-mono-num text-[11px] text-[#F5F3EE] truncate" dir="ltr">
                        {method.iban}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyIban(method.iban!)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#D4AF37]/15 px-2 py-1 text-[11px] font-medium text-[#D4AF37] hover:bg-[#D4AF37]/25 shrink-0 cursor-pointer"
                      >
                        {copiedIban === method.iban ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>تم</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A19E95]">
                    {method.accountHint}
                  </p>
                )}
              </div>
              <p className="mt-4 border-t border-white/6 pt-3 text-xs text-[#D4AF37]">
                {method.feeNoteAr}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
