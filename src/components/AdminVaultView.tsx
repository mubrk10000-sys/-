import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { AdminOrderEntry, AdminPromoEntry, ProductItem } from '../../shared/types';
import { InvoiceCard } from './InvoiceCard';

interface AdminVaultViewProps {
  onBackToStore: () => void;
  onStoreChanged: () => void;
}

export function AdminVaultView({ onBackToStore, onStoreChanged }: AdminVaultViewProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [promos, setPromos] = useState<AdminPromoEntry[]>([]);
  const [orders, setOrders] = useState<AdminOrderEntry[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [excludedUsedCount, setExcludedUsedCount] = useState(0);
  const [revealLinks, setRevealLinks] = useState(false);
  const [newPromoUrl, setNewPromoUrl] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookConfigured, setWebhookConfigured] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [verifyingStock, setVerifyingStock] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => {
        setConfigured(Boolean(d.configured));
      })
      .catch(() => setConfigured(true))
      .finally(() => setStatusLoading(false));
  }, []);

  const fetchDashboard = useCallback(async (token: string) => {
    const res = await fetch('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      setAdminToken(null);
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setPromos(data.promos || []);
      setOrders(data.orders || []);
      setProducts(data.products || []);
      setExcludedUsedCount(data.excludedUsedCount || 0);
      setWebhookConfigured(Boolean(data.webhookConfigured));
    }
  }, []);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/bootstrap';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'تعذر التحقق.');
        return;
      }
      setPassword('');
      setConfigured(true);
      setAdminToken(data.token);
      await fetchDashboard(data.token);
    } catch {
      setAuthError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleApproveOrder(orderId: string) {
    if (!adminToken) return;
    setActionMsg(null);
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || 'تعذر تأكيد الطلب.');
      return;
    }
    setActionMsg(`تم تأكيد الطلب ${orderId} وتخصيص الرابط بنجاح.`);
    await fetchDashboard(adminToken);
    onStoreChanged();
  }

  async function handleRejectOrder(orderId: string) {
    if (!adminToken) return;
    setActionMsg(null);
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || 'تعذر رفض الطلب.');
      return;
    }
    setActionMsg(`تم رفض الطلب ${orderId}.`);
    await fetchDashboard(adminToken);
  }

  async function handleAddPromo(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setActionMsg(null);
    const res = await fetch('/api/admin/promo/add', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ url: newPromoUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || 'تعذر إضافة الرابط.');
      return;
    }
    setNewPromoUrl('');
    setActionMsg('تمت إضافة رابط النيترو إلى الخزنة المحمية.');
    await fetchDashboard(adminToken);
    onStoreChanged();
  }

  async function handleVerifyStock() {
    if (!adminToken) return;
    setVerifyingStock(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/admin/promo/verify-stock', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (res.ok) {
        setActionMsg(
          `تم فحص ${data.checkedCount} رابط مباشرة عبر Discord. الروابط المستبعدة كمستخدمة: ${data.flaggedUsed}.`
        );
        await fetchDashboard(adminToken);
        onStoreChanged();
      } else {
        setActionMsg(data.error || 'تعذر إتمام الفحص.');
      }
    } finally {
      setVerifyingStock(false);
    }
  }

  async function handleToggleMaintenance(productId: string) {
    if (!adminToken) return;
    setActionMsg(null);
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/toggle-maintenance`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    if (res.ok) {
      setActionMsg(
        data.underMaintenance
          ? 'تم وضع الباقة في وضع الصيانة وإيقاف طلبها.'
          : 'تم تفعيل الباقة وإتاحتها للطلب.'
      );
      await fetchDashboard(adminToken);
      onStoreChanged();
    } else {
      setActionMsg(data.error || 'تعذر تحديث حالة الصيانة.');
    }
  }

  async function handleSaveWebhook(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setActionMsg(null);
    const res = await fetch('/api/admin/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ webhookUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || 'تعذر حفظ رابط التنبيهات.');
      return;
    }
    setWebhookUrl('');
    setWebhookConfigured(Boolean(data.webhookConfigured));
    setActionMsg('تم تحديث رابط تنبيهات Discord لصاحب المتجر بنجاح.');
  }

  async function handleTestWebhook() {
    if (!adminToken) return;
    setTestingWebhook(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/admin/webhook/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg(data.error || 'تعذر إرسال الفاتورة التجريبية.');
        return;
      }
      setActionMsg('تم إرسال الفاتورة التجريبية بنجاح إلى قناة Discord Webhook الخاصة بك!');
    } finally {
      setTestingWebhook(false);
    }
  }

  if (statusLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#A19E95]">
        جاري التحقق من حالة الخزنة المحمية...
      </div>
    );
  }

  if (!adminToken) {
    return (
      <section className="mx-auto max-w-lg px-4 py-16">
        <button
          type="button"
          onClick={onBackToStore}
          className="mb-6 inline-flex items-center gap-2 text-xs text-[#A19E95] hover:text-[#F5F3EE] cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى واجهة المتجر</span>
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#121216] p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37]/15 text-[#D4AF37]">
              {configured ? <Lock className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#F5F3EE]">
                {configured ? 'بوابة إدارة الخزنة' : 'تعيين كلمة مرور الإدارة لأول مرة'}
              </h1>
              <p className="text-xs text-[#A19E95]">
                {configured
                  ? 'جلسة محمية بتوقيع HMAC ولا يتم تخزينها في المتصفح.'
                  : 'اختر كلمة مرور قوية (10 أحرف على الأقل) لإقفال الخزنة وتفعيل حسابك.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="adminPass" className="block text-xs font-medium text-[#D5D1C8]">
                كلمة مرور الإدارة
              </label>
              <input
                id="adminPass"
                type="password"
                required
                minLength={configured ? 1 : 10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={configured ? 'أدخل كلمة مرور الإدارة' : '10 أحرف أو أكثر'}
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0C] px-3.5 py-3 text-sm text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            {authError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] disabled:opacity-60 cursor-pointer"
            >
              {authSubmitting
                ? 'جاري التحقق...'
                : configured
                ? 'دخول الخزنة المحمية'
                : 'تفعيل وقفل الخزنة'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const availableCount = promos.filter((p) => p.status === 'AVAILABLE').length;
  const assignedCount = promos.filter((p) => p.status === 'ASSIGNED').length;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-6">
        <div>
          <button
            type="button"
            onClick={onBackToStore}
            className="mb-2 inline-flex items-center gap-2 text-xs text-[#A19E95] hover:text-[#F5F3EE] cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة للمتجر</span>
          </button>
          <h1 className="font-display text-2xl font-bold text-[#F5F3EE]">لوحة الخزنة والطلبات</h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleVerifyStock}
            disabled={verifyingStock}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#121216] px-4 py-2 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${verifyingStock ? 'animate-spin' : ''}`} />
            <span>{verifyingStock ? 'جاري الفحص...' : 'فحص صلاحية الروابط عبر Discord'}</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="rounded-xl border border-white/10 bg-[#18181D] px-4 py-2 text-xs text-[#F5F3EE] hover:border-rose-400/40 cursor-pointer"
          >
            تسجيل خروج
          </button>
        </div>
      </div>

      {actionMsg && (
        <p className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-4 text-xs text-[#F5F3EE]">
          {actionMsg}
        </p>
      )}

      {/* Vault Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-white/8 bg-[#121216] p-4">
          <p className="text-xs text-[#A19E95]">روابط شغالة متاحة</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#D4AF37]">{availableCount}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#121216] p-4">
          <p className="text-xs text-[#A19E95]">روابط مسلمة للعملاء</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-400">{assignedCount}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#121216] p-4">
          <p className="text-xs text-[#A19E95]">روابط مستبعدة (مستخدمة مسبقاً)</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#A19E95]">{excludedUsedCount}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#121216] p-4">
          <p className="text-xs text-[#A19E95]">طلبات قيد المراجعة</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#F5F3EE]">
            {orders.filter((o) => o.status === 'PENDING_PAYMENT').length}
          </p>
        </div>
      </div>

      {/* Orders Queue */}
      <div className="space-y-4">
        <h2 className="font-display text-lg font-bold text-[#F5F3EE]">إدارة الطلبات الواردة</h2>
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#121216] p-8 text-center text-sm text-[#A19E95]">
            لا توجد طلبات مسجلة حتى الآن.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((ord) => {
              const isInvoiceOpen = expandedInvoiceId === ord.orderId;
              return (
                <div
                  key={ord.orderId}
                  className="space-y-4 rounded-2xl border border-white/8 bg-[#121216] p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-num font-bold text-[#F5F3EE]">{ord.orderId}</span>
                        <span className="text-[#6E6B64]">·</span>
                        <span className="font-mono-num text-[#D4AF37]">{ord.totalSar} ر.س</span>
                        <span className="text-[#6E6B64]">·</span>
                        <span className="text-[#D5D1C8]">{ord.paymentMethodNameAr}</span>
                        <span className="text-[#6E6B64]">·</span>
                        <span
                          className={
                            ord.status === 'COMPLETED'
                              ? 'text-emerald-400'
                              : ord.status === 'REJECTED'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                          }
                        >
                          {ord.status === 'COMPLETED'
                            ? 'مكتمل'
                            : ord.status === 'REJECTED'
                            ? 'مرفوض'
                            : 'بانتظار التأكيد'}
                        </span>
                      </div>
                      <p className="text-sm text-[#F5F3EE]">
                        {ord.items.map((i) => `${i.productNameAr} × ${i.quantity}`).join(' + ')}
                      </p>
                      <p className="text-xs text-[#A19E95]">
                        ديسكورد: {ord.buyerDiscord} · تواصل: {ord.buyerContact}
                        {ord.senderName ? ` · اسم المحوّل: ${ord.senderName}` : ''} · مرجع التحويل:{' '}
                        <strong className="font-mono-num text-[#F5F3EE]">{ord.transferReference}</strong>
                        {ord.serverInviteUrl && ` · دعوة السيرفر: ${ord.serverInviteUrl}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedInvoiceId(isInvoiceOpen ? null : ord.orderId)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#18181D] px-3 py-2 text-xs font-medium text-[#F5F3EE] hover:border-[#D4AF37]/40 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>{isInvoiceOpen ? 'إخفاء الفاتورة' : 'عرض الفاتورة'}</span>
                      </button>
                      {ord.status === 'PENDING_PAYMENT' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApproveOrder(ord.orderId)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#0A0A0C] hover:bg-emerald-400 cursor-pointer"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            <span>تأكيد الدفع وتسليم الرابط</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectOrder(ord.orderId)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <XCircle className="h-4 w-4" />
                            <span>رفض</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isInvoiceOpen && (
                    <InvoiceCard
                      orderId={ord.orderId}
                      invoiceNumber={ord.invoiceNumber}
                      status={ord.status}
                      createdAt={ord.createdAt}
                      buyerDiscord={ord.buyerDiscord}
                      paymentMethodNameAr={ord.paymentMethodNameAr}
                      items={ord.items}
                      totalSar={ord.totalSar}
                      verificationHash={ord.verificationHash}
                      fulfillmentNoteAr={ord.fulfillmentNoteAr}
                      senderName={ord.senderName}
                      transferReference={ord.transferReference}
                      buyerContact={ord.buyerContact}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Owner Discord Webhook Alerts */}
      <div className="space-y-3 rounded-2xl border border-white/8 bg-[#121216] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#F5F3EE]">
              فواتير وتنبيهات الطلبات المباشرة (Discord Webhook)
            </h2>
            <p className="mt-1 text-xs text-[#A19E95]">
              أدخل رابط Webhook الخاص بروم الإدارة لتصلك فاتورة مفصلة بكل طلب جديد أو حوالة أو اعتماد طلب لحظياً.
            </p>
          </div>
          <span className={`text-xs font-medium ${webhookConfigured ? 'text-emerald-400' : 'text-[#A19E95]'}`}>
            {webhookConfigured ? 'مفعّل ومربوط' : 'غير مربوط بعد'}
          </span>
        </div>
        <form onSubmit={handleSaveWebhook} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://discord.com/api/webhooks/..."
            dir="ltr"
            className="flex-1 rounded-xl border border-white/12 bg-[#0A0A0C] px-4 py-2 text-xs font-mono-num text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] whitespace-nowrap cursor-pointer"
          >
            حفظ رابط التنبيهات
          </button>
          {webhookConfigured && (
            <button
              type="button"
              onClick={handleTestWebhook}
              disabled={testingWebhook}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#18181D] px-4 py-2 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{testingWebhook ? 'جاري الإرسال...' : 'إرسال فاتورة تجريبية'}</span>
            </button>
          )}
        </form>
      </div>

      {/* Maintenance Mode Controls */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-[#D4AF37]" />
          <h2 className="font-display text-lg font-bold text-[#F5F3EE]">التحكم في الصيانة وتوفر الباقات</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((prod) => (
            <div
              key={prod.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#121216] p-4 text-xs"
            >
              <div>
                <p className="font-semibold text-[#F5F3EE]">{prod.nameAr}</p>
                <p className={`mt-1 ${prod.underMaintenance ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {prod.underMaintenance ? 'قيد الصيانة' : 'متاح للبيع'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleMaintenance(prod.id)}
                className={`rounded-lg px-3 py-1.5 font-medium whitespace-nowrap cursor-pointer ${
                  prod.underMaintenance
                    ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                {prod.underMaintenance ? 'تفعيل البيع' : 'تحويل لصيانة'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Promo Vault Inventory */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F3EE]">
              خزنة روابط النيترو ({promos.length} رابط)
            </h2>
            <p className="text-xs text-[#A19E95]">
              تم فحص جميع الروابط (الدفعة الأولى والثانية): 20 رابط شغال (Nitro Monthly برومو صالحة حتى 2027-12-04) واستبعاد 4 مستخدمة مسبقاً.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRevealLinks((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#121216] px-3.5 py-2 text-xs text-[#F5F3EE] cursor-pointer"
          >
            {revealLinks ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{revealLinks ? 'إخفاء الروابط' : 'إظهار الروابط'}</span>
          </button>
        </div>

        <form onSubmit={handleAddPromo} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            value={newPromoUrl}
            onChange={(e) => setNewPromoUrl(e.target.value)}
            placeholder="https://promos.discord.gg/..."
            dir="ltr"
            className="flex-1 rounded-xl border border-white/12 bg-[#121216] px-4 py-2.5 text-sm font-mono-num text-[#F5F3EE] focus:border-[#D4AF37] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#E2C04D] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة رابط للخزنة</span>
          </button>
        </form>

        <div className="overflow-hidden rounded-2xl border border-white/8 bg-[#121216]">
          <div className="divide-y divide-white/6">
            {promos.map((promo, index) => (
              <div
                key={promo.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-[#A19E95] w-6">{index + 1}.</span>
                  <code className="font-mono-num text-[#F5F3EE]" dir="ltr">
                    {revealLinks
                      ? promo.url
                      : `https://promos.discord.gg/${promo.code.slice(0, 5)}••••••••••••${promo.code.slice(-4)}`}
                  </code>
                </div>
                <div className="flex items-center gap-3">
                  {promo.expiresAt && (
                    <span className="font-mono-num text-[#A19E95]">
                      ينتهي {promo.expiresAt.slice(0, 10)}
                    </span>
                  )}
                  {promo.assignedOrderId && (
                    <span className="font-mono-num text-[#A19E95]">طلب {promo.assignedOrderId}</span>
                  )}
                  <span
                    className={
                      promo.status === 'AVAILABLE'
                        ? 'text-emerald-400'
                        : promo.status === 'ASSIGNED'
                        ? 'text-[#D4AF37]'
                        : 'text-rose-400'
                    }
                  >
                    {promo.status === 'AVAILABLE'
                      ? 'متاح وشغال'
                      : promo.status === 'ASSIGNED'
                      ? 'مُسلّم لعميل'
                      : 'مستخدم خارجياً'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#A19E95]">
          <ShieldAlert className="h-4 w-4 text-[#D4AF37] shrink-0" />
          <span>تنبيه أمني: جميع الروابط محفوظة على الخادم فقط ولا تُرسل إلى المتصفح قبل تأكيد الطلب.</span>
        </div>
      </div>
    </section>
  );
}
