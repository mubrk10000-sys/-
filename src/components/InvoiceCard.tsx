import { useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, FileText, Printer, XCircle } from 'lucide-react';
import type { OrderItemSummary, OrderStatus } from '../../shared/types';
import { BeloLogo } from './SumouLogo';

export interface InvoiceCardProps {
  orderId: string;
  invoiceNumber?: string;
  status: OrderStatus;
  createdAt: string;
  buyerDiscord: string;
  paymentMethodNameAr: string;
  items: OrderItemSummary[];
  totalSar: number;
  verificationHash?: string;
  fulfillmentNoteAr?: string;
  // Admin-only optional fields
  senderName?: string;
  transferReference?: string;
  buyerContact?: string;
}

function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

function getStatusLabel(status: OrderStatus): string {
  if (status === 'COMPLETED') return 'مكتملة ومعتمدة';
  if (status === 'REJECTED') return 'مرفوضة';
  return 'بانتظار مطابقة الدفع';
}

export function InvoiceCard({
  orderId,
  invoiceNumber,
  status,
  createdAt,
  buyerDiscord,
  paymentMethodNameAr,
  items,
  totalSar,
  verificationHash,
  fulfillmentNoteAr,
  senderName,
  transferReference,
  buyerContact,
}: InvoiceCardProps) {
  const [copied, setCopied] = useState(false);
  const invNo = invoiceNumber || `INV-${orderId}`;
  const formattedDate = formatArabicDateTime(createdAt);

  function buildInvoiceText(): string {
    const lines = [
      `=== فاتورة إلكترونية — بيلو ستور ===`,
      `رقم الفاتورة: ${invNo}`,
      `رقم الطلب: ${orderId}`,
      `التاريخ: ${formattedDate}`,
      `الحالة: ${getStatusLabel(status)}`,
      `ديسكورد العميل: @${buyerDiscord}`,
      `وسيلة الدفع: ${paymentMethodNameAr}`,
    ];
    if (senderName) lines.push(`اسم المحوّل: ${senderName}`);
    if (transferReference) lines.push(`رقم المرجع: ${transferReference}`);
    if (buyerContact) lines.push(`التواصل: ${buyerContact}`);
    lines.push(`--- البنود ---`);
    for (const item of items) {
      lines.push(
        `- ${item.productNameAr} × ${item.quantity} (${item.unitPriceSar} ر.س) = ${item.unitPriceSar * item.quantity} ر.س`,
      );
    }
    lines.push(`الإجمالي النهائي: ${totalSar} ر.س`);
    if (verificationHash) lines.push(`ختم التوثيق: ${verificationHash}`);
    return lines.join('\n');
  }

  async function handleCopyInvoice() {
    const text = buildInvoiceText();
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  function handlePrintInvoice() {
    window.print();
  }

  return (
    <div className="print-invoice-card rounded-2xl border border-[#D4AF37]/25 bg-[#0A0A0C] p-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <BeloLogo className="h-9 w-9 shrink-0" />
          <div>
            <div className="flex items-center gap-1.5 text-[#D4AF37]">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-display text-sm font-bold">فاتورة بيلو ستور الرسمية</span>
            </div>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#A19E95]" dir="ltr">
              {invNo} · {formattedDate}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {status === 'COMPLETED' && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {getStatusLabel(status)}
            </span>
          )}
          {status === 'PENDING_PAYMENT' && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {getStatusLabel(status)}
            </span>
          )}
          {status === 'REJECTED' && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-400">
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {getStatusLabel(status)}
            </span>
          )}
        </div>
      </div>

      {/* Billing Details */}
      <div className="mt-4 grid grid-cols-1 gap-3 border-b border-white/8 pb-4 sm:grid-cols-2">
        <div>
          <span className="text-[#A19E95]">حساب العميل: </span>
          <span className="font-mono-num font-medium text-[#F5F3EE]" dir="ltr">
            @{buyerDiscord}
          </span>
        </div>
        <div>
          <span className="text-[#A19E95]">طريقة الدفع: </span>
          <span className="font-medium text-[#F5F3EE]">{paymentMethodNameAr}</span>
        </div>
        {senderName && (
          <div>
            <span className="text-[#A19E95]">اسم المحوّل: </span>
            <span className="font-medium text-[#F5F3EE]">{senderName}</span>
          </div>
        )}
        {transferReference && (
          <div>
            <span className="text-[#A19E95]">مرجع العملية: </span>
            <span className="font-mono-num font-medium text-[#F5F3EE]" dir="ltr">
              {transferReference}
            </span>
          </div>
        )}
        {buyerContact && (
          <div>
            <span className="text-[#A19E95]">التواصل: </span>
            <span className="font-mono-num font-medium text-[#F5F3EE]" dir="ltr">
              {buyerContact}
            </span>
          </div>
        )}
      </div>

      {/* Line Items Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-right">
          <thead>
            <tr className="border-b border-white/8 text-[11px] text-[#A19E95]">
              <th className="pb-2 font-medium">المنتج</th>
              <th className="pb-2 text-center font-medium">الكمية</th>
              <th className="pb-2 text-center font-medium">السعر</th>
              <th className="pb-2 text-left font-medium">المجموع</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {items.map((item) => (
              <tr key={item.productId}>
                <td className="py-2.5 font-medium text-[#F5F3EE]">{item.productNameAr}</td>
                <td className="py-2.5 text-center font-mono-num text-[#D5D1C8]">{item.quantity}</td>
                <td className="py-2.5 text-center font-mono-num text-[#A19E95]">{item.unitPriceSar} ر.س</td>
                <td className="py-2.5 text-left font-mono-num font-semibold text-[#F5F3EE]">
                  {item.unitPriceSar * item.quantity} ر.س
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Total & Stamp */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <div>
          {verificationHash && (
            <p className="font-mono-num text-[11px] text-[#A19E95]" dir="ltr">
              {verificationHash}
            </p>
          )}
          {fulfillmentNoteAr && (
            <p className="mt-1 text-[11px] text-[#D5D1C8]">{fulfillmentNoteAr}</p>
          )}
        </div>
        <div className="text-left">
          <span className="text-[11px] text-[#A19E95]">الإجمالي المستحق</span>
          <p className="font-mono-num text-lg font-bold text-[#D4AF37]">{totalSar} ر.س</p>
        </div>
      </div>

      {/* Actions (hidden in print) */}
      <div className="no-print mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-white/8 pt-3">
        <button
          type="button"
          onClick={handleCopyInvoice}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#121216] px-3 py-1.5 text-xs text-[#F5F3EE] hover:border-[#D4AF37]/40 cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'تم نسخ الفاتورة' : 'نسخ الفاتورة'}</span>
        </button>
        <button
          type="button"
          onClick={handlePrintInvoice}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 px-3 py-1.5 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/25 cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>طباعة / حفظ PDF</span>
        </button>
      </div>
    </div>
  );
}
