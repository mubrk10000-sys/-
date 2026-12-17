import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type { OrderItemSummary, PublicOrderReceipt } from './shared/types.ts';
import { AUTHORITATIVE_PRODUCTS, PAYMENT_METHODS } from './server/catalog.ts';
import {
  constantTimeStringEqual,
  createRateLimiter,
  extractPromoCode,
  hashPassword,
  isValidDiscordHandle,
  isValidDiscordInvite,
  isValidDiscordWebhookUrl,
  requireAdminAuth,
  requireSameOriginOnMutation,
  sanitizePlainText,
  securityHeadersMiddleware,
  signAdminToken,
  verifyPassword,
} from './server/security.ts';
import { getVaultSnapshot, hashTrackingPin, saveVaultMutation } from './server/vaultStore.ts';

const approvingOrders = new Set<string>();

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);
app.use(express.json({ limit: '32kb' }));
app.use(requireSameOriginOnMutation);

const orderCreateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  messageAr: 'تم تجاوز الحد المسموح للطلبات مؤقتاً. يرجى المحاولة بعد قليل.',
});

const orderLookupLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  messageAr: 'تم تجاوز محاولات البحث عن الطلب. يرجى الانتظار قليلاً.',
});

const adminAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  messageAr: 'محاولات دخول متكررة. تم تفعيل الحماية المؤقتة لمدة 15 دقيقة.',
});

const reviewLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  messageAr: 'يرجى الانتظار قبل إرسال تقييم آخر.',
});

function computePublicCatalog() {
  const vault = getVaultSnapshot();
  const maintenanceSet = new Set(vault.maintenanceProductIds || []);
  const availableNitroPromos = vault.promos.filter((p) => p.status === 'AVAILABLE').length;
  return AUTHORITATIVE_PRODUCTS.map((p) => {
    let stockCount = 25;
    if (p.id === 'nitro-monthly') {
      stockCount = availableNitroPromos > 0 ? Math.min(availableNitroPromos, 10) : 0;
    } else if (p.id === 'nitro-pack-10') {
      stockCount = availableNitroPromos >= 10 ? Math.min(Math.floor(availableNitroPromos / 10), 10) : 0;
    }
    return {
      ...p,
      underMaintenance: maintenanceSet.has(p.id),
      stockCount,
    };
  });
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getConfiguredWebhookUrl(): string {
  const envUrl = (process.env.OWNER_WEBHOOK_URL || '').trim();
  const vaultUrl = (getVaultSnapshot().ownerWebhookUrl || '').trim();
  return envUrl || vaultUrl;
}

function computeOrderVerificationHash(orderId: string, createdAt: string): string {
  const digest = crypto.createHash('sha256').update(`${orderId}:${createdAt}`).digest('hex');
  return `sha256:${digest.slice(0, 6)}...${digest.slice(-6)}`;
}

type WebhookInvoiceEvent = 'NEW_ORDER' | 'COMPLETED' | 'REJECTED' | 'TEST';

interface WebhookInvoicePayload {
  orderId: string;
  createdAt: string;
  totalSar: number;
  paymentMethodNameAr: string;
  buyerDiscord: string;
  buyerContact?: string;
  senderName?: string;
  transferReference?: string;
  serverInviteUrl?: string;
  items: OrderItemSummary[];
  deliveredCount?: number;
  noteAr?: string;
}

async function dispatchOwnerInvoiceWebhook(
  event: WebhookInvoiceEvent,
  data: WebhookInvoicePayload,
): Promise<{ sent: boolean; statusCode?: number; errorAr?: string }> {
  const webhookUrl = getConfiguredWebhookUrl();
  if (!webhookUrl || !isValidDiscordWebhookUrl(webhookUrl)) {
    return { sent: false, errorAr: 'لم يتم ضبط رابط Discord Webhook صالح بعد.' };
  }

  const invoiceNumber = `INV-${data.orderId}`;
  const itemLines = data.items
    .map((i) => `• ${i.productNameAr} × ${i.quantity} — **${i.unitPriceSar * i.quantity} ر.س**`)
    .join('\n');

  let title = `فاتورة طلب جديد (${invoiceNumber})`;
  let color = 0xd4af37; // Royal Gold
  let statusText = '⏳ بانتظار مطابقة الدفع';
  if (event === 'COMPLETED') {
    title = `فاتورة مكتملة ومعتمدة (${invoiceNumber}) ✅`;
    color = 0x10b981; // Emerald
    statusText = '✅ تم تأكيد الدفع والتسليم';
  } else if (event === 'REJECTED') {
    title = `إشعار رفض فاتورة (${invoiceNumber}) ❌`;
    color = 0xf43f5e; // Rose
    statusText = '❌ مرفوضة';
  } else if (event === 'TEST') {
    title = `فاتورة تجريبية من بيلو ستور (${invoiceNumber})`;
    color = 0xd4af37;
    statusText = '🧪 اختبار الربط والويب هوك';
  }

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: 'رقم الفاتورة', value: `\`${invoiceNumber}\``, inline: true },
    { name: 'الحالة', value: statusText, inline: true },
    { name: 'الإجمالي', value: `**${data.totalSar} ر.س**`, inline: true },
    { name: 'طريقة الدفع', value: data.paymentMethodNameAr, inline: true },
    { name: 'اسم المحوّل', value: data.senderName || 'غير مرفق', inline: true },
    { name: 'رقم المرجع', value: `\`${data.transferReference || '—'}\``, inline: true },
    { name: 'ديسكورد العميل', value: `@${data.buyerDiscord}`, inline: true },
  ];

  if (data.buyerContact) {
    fields.push({ name: 'بيانات التواصل', value: data.buyerContact, inline: true });
  }
  if (data.serverInviteUrl) {
    fields.push({ name: 'رابط السيرفر', value: data.serverInviteUrl, inline: false });
  }

  fields.push({
    name: 'بنود الفاتورة',
    value: itemLines || '—',
    inline: false,
  });

  if (event === 'COMPLETED' && typeof data.deliveredCount === 'number' && data.deliveredCount > 0) {
    fields.push({
      name: 'التسليم الآمن',
      value: `تم تخصيص **${data.deliveredCount}** رابط مفحوص للعميل عبر بوابة تتبع الطلب (الروابط السرية لا تُعرض في القنوات).`,
      inline: false,
    });
  }
  if (data.noteAr) {
    fields.push({ name: 'ملاحظة الفاتورة', value: data.noteAr, inline: false });
  }

  fields.push({
    name: 'بصمة التوثيق الرقمي',
    value: `\`${computeOrderVerificationHash(data.orderId, data.createdAt)}\``,
    inline: false,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        username: 'بيلو ستور · نظام الفواتير',
        embeds: [
          {
            title,
            description: 'فاتورة إلكترونية صادرة تلقائياً من خزنة بيلو ستور المحمية.',
            color,
            fields,
            footer: { text: `Belo Store Billing · ${invoiceNumber}` },
            timestamp: data.createdAt,
          },
        ],
      }),
    });
    if (!resp.ok) {
      return {
        sent: false,
        statusCode: resp.status,
        errorAr: `تعذر إرسال الفاتورة إلى Discord (رمز ${resp.status}). تأكد من صلاحية رابط الويب هوك.`,
      };
    }
    return { sent: true, statusCode: resp.status };
  } catch {
    return { sent: false, errorAr: 'تعذر الوصول إلى خادم Discord Webhook حالياً.' };
  } finally {
    clearTimeout(timer);
  }
}

// Public Storefront Data (Catalog, Payment Methods, Reviews, Delivery Proofs — ZERO promo links or exact inventory leakage)
app.get('/api/storefront', (_req, res) => {
  const vault = getVaultSnapshot();
  const products = computePublicCatalog();
  const totalReviews = vault.reviews.length;
  const averageRating =
    totalReviews > 0
      ? Number((vault.reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews).toFixed(2))
      : 5.0;
  const availableNitroCount = vault.promos.filter((p) => p.status === 'AVAILABLE').length;

  res.json({
    products,
    paymentMethods: PAYMENT_METHODS,
    reviews: vault.reviews.slice(0, 24),
    proofs: vault.proofs.slice(0, 12),
    stats: {
      completedOrdersCount: 1420 + vault.orders.filter((o) => o.status === 'COMPLETED').length,
      averageRating,
      totalReviews,
      nitroAvailable: availableNitroCount > 0,
    },
  });
});

// Create Order (Server-authoritative pricing, zero promo link exposure)
app.post('/api/orders', orderCreateLimiter, (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'صيغة الطلب غير صالحة.' });
    return;
  }

  const rawItems = body.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 10) {
    res.status(400).json({ error: 'السلة فارغة أو تتجاوز الحد المسموح.' });
    return;
  }

  const paymentMethodId = sanitizePlainText(body.paymentMethodId, 32);
  const paymentMethod = PAYMENT_METHODS.find((m) => m.id === paymentMethodId);
  if (!paymentMethod) {
    res.status(400).json({ error: 'طريقة الدفع المختارة غير مدعومة.' });
    return;
  }

  const buyerDiscord = sanitizePlainText(body.buyerDiscord, 40).replace(/^@+/, '');
  if (!isValidDiscordHandle(buyerDiscord)) {
    res.status(400).json({ error: 'يرجى إدخال اسم مستخدم ديسكورد صحيح (أحرف وأرقام و . _).' });
    return;
  }

  const buyerContact = sanitizePlainText(body.buyerContact, 80);
  if (buyerContact.length < 5) {
    res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني أو رقم جوال للتواصل.' });
    return;
  }

  const senderName = sanitizePlainText(body.senderName, 60);
  if (senderName.length < 2) {
    res.status(400).json({ error: 'يرجى إدخال اسم المحوّل أو صاحب الحساب البنكي للتحقق من وصول الحوالة.' });
    return;
  }

  const transferReference = sanitizePlainText(body.transferReference, 64);
  if (transferReference.length < 3) {
    res.status(400).json({ error: 'يرجى إدخال رقم المرجع أو آخر 4 أرقام للتحويل المالي.' });
    return;
  }

  // Prevent replay of an existing transfer reference for the same payment method
  const normalizedRef = transferReference.toLowerCase();
  const duplicateRef = getVaultSnapshot().orders.some(
    (o) =>
      o.status !== 'REJECTED' &&
      o.paymentMethodNameAr === paymentMethod.nameAr &&
      o.transferReference.toLowerCase() === normalizedRef,
  );
  if (duplicateRef) {
    res.status(409).json({
      error: 'رقم المرجع المدخل مستخدم في طلب آخر بالفعل. يرجى التحقق من رقم العملية.',
    });
    return;
  }

  const rawInvite = sanitizePlainText(body.serverInviteUrl, 120);
  const catalog = computePublicCatalog();
  const catalogMap = new Map(catalog.map((p) => [p.id, p]));

  const summaryItems: OrderItemSummary[] = [];
  let totalSar = 0;
  let needsInvite = false;
  let requestedNitroMonthlyQty = 0;

  // Deduplicate and validate quantities
  const qtyByProduct = new Map<string, number>();
  for (const rawItem of rawItems) {
    if (!rawItem || typeof rawItem !== 'object') {
      res.status(400).json({ error: 'عنصر غير صالح في السلة.' });
      return;
    }
    const productId = sanitizePlainText((rawItem as Record<string, unknown>).productId, 40);
    const quantity = Number((rawItem as Record<string, unknown>).quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      res.status(400).json({ error: 'الكمية يجب أن تكون رقماً صحيحاً بين 1 و 10.' });
      return;
    }
    const product = catalogMap.get(productId);
    if (!product) {
      res.status(400).json({ error: 'أحد المنتجات المختارة غير موجود.' });
      return;
    }
    qtyByProduct.set(productId, (qtyByProduct.get(productId) || 0) + quantity);
  }

  const availablePromos = getVaultSnapshot().promos.filter((p) => p.status === 'AVAILABLE').length;

  for (const [productId, quantity] of qtyByProduct.entries()) {
    const product = catalogMap.get(productId)!;
    if (product.underMaintenance) {
      res.status(409).json({
        error: `باقة "${product.nameAr}" قيد الصيانة حالياً ولا يمكن طلبها.`,
      });
      return;
    }
    if (product.requiresServerInvite) needsInvite = true;
    if (productId === 'nitro-monthly' || productId === 'nitro-pack-10') {
      const unitsPerItem = productId === 'nitro-pack-10' ? 10 : 1;
      requestedNitroMonthlyQty += quantity * unitsPerItem;
      if (requestedNitroMonthlyQty > availablePromos) {
        res.status(409).json({
          error: 'الكمية المطلوبة من روابط النيترو غير متوفرة حالياً في المخزون.',
        });
        return;
      }
    }
    totalSar += product.priceSar * quantity;
    summaryItems.push({
      productId: product.id,
      productNameAr: product.nameAr,
      quantity,
      unitPriceSar: product.priceSar,
    });
  }

  if (needsInvite && (!rawInvite || !isValidDiscordInvite(rawInvite))) {
    res.status(400).json({
      error: 'طلبات البوستات تتطلب رابط دعوة سيرفر ديسكورد صالح (https://discord.gg/...).',
    });
    return;
  }

  const orderId = `SM-${crypto.randomInt(100000, 999999)}`;
  const trackingPin = crypto.randomBytes(4).toString('hex').toUpperCase();
  const createdAt = new Date().toISOString();

  saveVaultMutation((vault) => {
    vault.orders.unshift({
      orderId,
      status: 'PENDING_PAYMENT',
      createdAt,
      items: summaryItems,
      totalSar,
      paymentMethodNameAr: paymentMethod.nameAr,
      buyerDiscord,
      buyerContact,
      senderName,
      transferReference,
      serverInviteUrl: needsInvite ? rawInvite : undefined,
      trackingPinHash: hashTrackingPin(trackingPin),
      hasReviewed: false,
    });
  });

  // Notify store owner immediately via configured Discord webhook (never blocks customer receipt)
  void dispatchOwnerInvoiceWebhook('NEW_ORDER', {
    orderId,
    createdAt,
    totalSar,
    paymentMethodNameAr: paymentMethod.nameAr,
    buyerDiscord,
    buyerContact,
    senderName,
    transferReference,
    serverInviteUrl: needsInvite ? rawInvite : undefined,
    items: summaryItems,
  });

  const invoiceNumber = `INV-${orderId}`;
  const verificationHash = computeOrderVerificationHash(orderId, createdAt);

  res.status(201).json({
    orderId,
    invoiceNumber,
    trackingPin,
    status: 'PENDING_PAYMENT',
    totalSar,
    paymentMethodNameAr: paymentMethod.nameAr,
    buyerDiscord,
    items: summaryItems,
    createdAt,
    verificationHash,
    messageAr: 'تم إصدار فاتورتك وإرسالها إلى صاحب المتجر فوراً. احتفظ برقم الطلب ورمز التتبع السري لاستلام رابطك فور مطابقة الحوالة.',
  });
});

// Buyer Order Tracking (Requires both orderId and trackingPin)
app.post('/api/orders/lookup', orderLookupLimiter, (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const orderId = sanitizePlainText(body?.orderId, 24).toUpperCase();
  const trackingPin = sanitizePlainText(body?.trackingPin, 24).toUpperCase();

  if (!/^SM-\d{6}$/.test(orderId) || !/^[A-F0-9]{8}$/.test(trackingPin)) {
    res.status(400).json({ error: 'تأكد من صحة رقم الطلب (SM-XXXXXX) ورمز التتبع السري.' });
    return;
  }

  const vault = getVaultSnapshot();
  const order = vault.orders.find((o) => o.orderId === orderId);
  const candidateHash = hashTrackingPin(trackingPin);

  if (!order || !constantTimeStringEqual(candidateHash, order.trackingPinHash)) {
    res.status(404).json({ error: 'لم يتم العثور على طلب مطابق لرمز التتبع المدخل.' });
    return;
  }

  const receipt: PublicOrderReceipt = {
    orderId: order.orderId,
    invoiceNumber: `INV-${order.orderId}`,
    status: order.status,
    createdAt: order.createdAt,
    items: order.items,
    totalSar: order.totalSar,
    paymentMethodNameAr: order.paymentMethodNameAr,
    buyerDiscord: order.buyerDiscord,
    deliveredLinks: order.status === 'COMPLETED' ? order.deliveredLinks : undefined,
    fulfillmentNoteAr: order.fulfillmentNoteAr,
    verificationHash: computeOrderVerificationHash(order.orderId, order.createdAt),
    hasReviewed: order.hasReviewed,
  };

  res.json(receipt);
});

// Verified Review Submission (Tied strictly to a COMPLETED order + trackingPin)
app.post('/api/reviews', reviewLimiter, (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const orderId = sanitizePlainText(body?.orderId, 24).toUpperCase();
  const trackingPin = sanitizePlainText(body?.trackingPin, 24).toUpperCase();
  const customerName = sanitizePlainText(body?.customerName, 36);
  const comment = sanitizePlainText(body?.comment, 260);
  const rating = Number(body?.rating);

  if (!/^SM-\d{6}$/.test(orderId) || !/^[A-F0-9]{8}$/.test(trackingPin)) {
    res.status(400).json({ error: 'بيانات التحقق من الطلب غير صالحة.' });
    return;
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'التقييم يجب أن يكون بين 1 و 5 نجوم.' });
    return;
  }
  if (customerName.length < 2 || comment.length < 6) {
    res.status(400).json({ error: 'يرجى كتابة الاسم وتعليق لا يقل عن 6 أحرف.' });
    return;
  }

  const vault = getVaultSnapshot();
  const targetOrder = vault.orders.find((o) => o.orderId === orderId);
  const candidateHash = hashTrackingPin(trackingPin);

  if (!targetOrder || !constantTimeStringEqual(candidateHash, targetOrder.trackingPinHash)) {
    res.status(403).json({ error: 'رمز التتبع غير مطابق لهذا الطلب.' });
    return;
  }
  if (targetOrder.status !== 'COMPLETED') {
    res.status(403).json({ error: 'يمكن إضافة التقييم بعد اكتمال تنفيذ الطلب فقط.' });
    return;
  }
  if (targetOrder.hasReviewed) {
    res.status(409).json({ error: 'تم إرسال تقييم موثق لهذا الطلب مسبقاً.' });
    return;
  }

  const productSummary = targetOrder.items.map((i) => i.productNameAr).join(' + ');
  const newReview = {
    id: `rev-${crypto.randomBytes(4).toString('hex')}`,
    customerName,
    productNameAr: productSummary,
    rating,
    comment,
    dateAr: 'الآن',
    verifiedOrderRef: orderId,
  };

  saveVaultMutation((v) => {
    const o = v.orders.find((ord) => ord.orderId === orderId);
    if (o) o.hasReviewed = true;
    v.reviews.unshift(newReview);
  });

  res.status(201).json({ review: newReview });
});

// Admin Auth Status (Public boolean flags only)
app.get('/api/admin/status', (_req, res) => {
  const vault = getVaultSnapshot();
  const envPass = getEnvAdminPasscode();
  res.json({
    configured: Boolean(envPass || vault.adminPasswordHash),
    envOverride: Boolean(envPass),
  });
});

// First-run Admin Bootstrap (Only active when ADMIN_PASSCODE env is empty & no hash exists yet)
app.post('/api/admin/bootstrap', adminAuthLimiter, (req, res) => {
  if (getEnvAdminPasscode()) {
    res.status(403).json({ error: 'تم ضبط رمز الإدارة عبر متغيرات البيئة مسبقاً.' });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 10 || password.length > 128) {
    res.status(400).json({ error: 'يجب أن تتكون كلمة مرور الإدارة من 10 أحرف على الأقل.' });
    return;
  }

  const hashed = hashPassword(password);
  let claimedNow = false;
  saveVaultMutation((v) => {
    if (!v.adminPasswordHash) {
      v.adminPasswordHash = hashed;
      claimedNow = true;
    }
  });

  if (!claimedNow) {
    res.status(403).json({ error: 'تم تفعيل حساب الإدارة مسبقاً ولا يمكن إعادة التهيئة.' });
    return;
  }

  const token = signAdminToken();
  res.status(201).json({ token });
});

// Admin Login
app.post('/api/admin/login', adminAuthLimiter, (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'يرجى إدخال كلمة مرور الإدارة.' });
    return;
  }

  const envPass = getEnvAdminPasscode();
  const vault = getVaultSnapshot();

  let authenticated = false;
  if (envPass) {
    authenticated = constantTimeStringEqual(password, envPass);
  } else if (vault.adminPasswordHash) {
    authenticated = verifyPassword(password, vault.adminPasswordHash);
  } else {
    res.status(400).json({ error: 'لم يتم إعداد كلمة مرور الإدارة بعد.' });
    return;
  }

  if (!authenticated) {
    res.status(401).json({ error: 'كلمة مرور الإدارة غير صحيحة.' });
    return;
  }

  res.json({ token: signAdminToken() });
});

// Protected Admin Dashboard
app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
  const vault = getVaultSnapshot();
  const safeOrders = vault.orders.map(({ trackingPinHash: _omitted, ...rest }) => ({
    ...rest,
    invoiceNumber: `INV-${rest.orderId}`,
    verificationHash: computeOrderVerificationHash(rest.orderId, rest.createdAt),
  }));
  res.json({
    promos: vault.promos,
    orders: safeOrders,
    excludedUsedCount: vault.excludedUsedCount,
    products: computePublicCatalog(),
    webhookConfigured: Boolean(getConfiguredWebhookUrl()),
  });
});

// Protected Admin Webhook Configuration (Strictly Discord webhook URLs only — zero SSRF)
app.post('/api/admin/webhook', requireAdminAuth, (req, res) => {
  const rawUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
  if (rawUrl && !isValidDiscordWebhookUrl(rawUrl)) {
    res.status(400).json({
      error: 'يرجى إدخال رابط Discord Webhook صحيح يبدأ بـ https://discord.com/api/webhooks/...',
    });
    return;
  }
  saveVaultMutation((v) => {
    v.ownerWebhookUrl = rawUrl || null;
  });
  res.json({ webhookConfigured: Boolean(getConfiguredWebhookUrl()) });
});

// Protected Admin Webhook Test Invoice Dispatch
app.post('/api/admin/webhook/test', requireAdminAuth, async (_req, res) => {
  const result = await dispatchOwnerInvoiceWebhook('TEST', {
    orderId: 'SM-000000',
    createdAt: new Date().toISOString(),
    totalSar: 2,
    paymentMethodNameAr: 'تحويل بنكي (بنك الرياض — IBAN)',
    buyerDiscord: 'belo_test_client',
    buyerContact: '0500000000',
    senderName: 'عميل تجريبي',
    transferReference: 'TEST-INV-1001',
    items: [
      {
        productId: 'nitro-monthly',
        productNameAr: 'رابط نيترو شهري (برومو مفحوص)',
        quantity: 1,
        unitPriceSar: 2,
      },
    ],
    noteAr: 'هذه فاتورة اختبارية للتأكد من وصول إشعارات الطلبات والفواتير إلى قناة الإدارة.',
  });

  if (!result.sent) {
    res.status(400).json({ error: result.errorAr || 'تعذر إرسال الفاتورة التجريبية.' });
    return;
  }
  res.json({ ok: true });
});

// Protected Admin Toggle Product Maintenance Mode
app.post('/api/admin/products/:productId/toggle-maintenance', requireAdminAuth, (req, res) => {
  const productId = sanitizePlainText(req.params.productId, 40);
  const exists = AUTHORITATIVE_PRODUCTS.some((p) => p.id === productId);
  if (!exists) {
    res.status(404).json({ error: 'الباقة غير موجودة.' });
    return;
  }

  let nextMaintenance = false;
  saveVaultMutation((v) => {
    const current = new Set(v.maintenanceProductIds || []);
    if (current.has(productId)) {
      current.delete(productId);
      nextMaintenance = false;
    } else {
      current.add(productId);
      nextMaintenance = true;
    }
    v.maintenanceProductIds = Array.from(current);
  });

  res.json({ productId, underMaintenance: nextMaintenance });
});

interface DiscordPromoCheckResult {
  status: 'VALID' | 'USED' | 'UNKNOWN';
  expiresAt?: string;
}

async function verifyDiscordPromoLive(code: string): Promise<DiscordPromoCheckResult> {
  if (!/^[A-Za-z0-9]{16,32}$/.test(code)) {
    return { status: 'USED' };
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(
        `https://discord.com/api/v9/entitlements/gift-codes/${encodeURIComponent(code)}?with_application=false&with_subscription_plan=true`,
        {
          headers: { 'User-Agent': 'BeloStoreVerifier/1.0' },
          signal: controller.signal,
        },
      );
      clearTimeout(timeout);

      if (response.status === 429 && attempt === 0) {
        const rateData = (await response.json().catch(() => ({}))) as { retry_after?: number };
        const waitMs = Math.min(Math.max(((rateData.retry_after || 2) + 0.3) * 1000, 1000), 10000);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      if (response.status === 200) {
        const data = (await response.json()) as {
          uses?: number;
          max_uses?: number;
          redeemed?: boolean;
          expires_at?: string;
        };
        const isExpired = Boolean(data.expires_at && Date.parse(data.expires_at) <= Date.now());
        const isUsed =
          isExpired ||
          Boolean(data.redeemed) ||
          (typeof data.uses === 'number' && typeof data.max_uses === 'number' && data.uses >= data.max_uses);
        return {
          status: isUsed ? 'USED' : 'VALID',
          expiresAt: data.expires_at,
        };
      }

      if (response.status === 404 || response.status === 400) {
        return { status: 'USED' };
      }

      return { status: 'UNKNOWN' };
    } catch {
      return { status: 'UNKNOWN' };
    }
  }

  return { status: 'UNKNOWN' };
}

// Protected Admin Approve & Live-Verified Atomic Promo Fulfillment
app.post('/api/admin/orders/:orderId/approve', requireAdminAuth, async (req, res) => {
  const orderId = sanitizePlainText(req.params.orderId, 24).toUpperCase();
  if (!/^SM-\d{6}$/.test(orderId)) {
    res.status(400).json({ error: 'صيغة رقم الطلب غير صالحة.' });
    return;
  }
  if (approvingOrders.has(orderId)) {
    res.status(409).json({ error: 'جاري التحقق من هذا الطلب وتنفيذه بالفعل.' });
    return;
  }
  approvingOrders.add(orderId);

  try {
    const customNote = sanitizePlainText(req.body?.note, 200);
    const vault = getVaultSnapshot();
    const order = vault.orders.find((o) => o.orderId === orderId);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    if (order.status !== 'PENDING_PAYMENT') {
      res.status(409).json({ error: 'تمت معالجة هذا الطلب مسبقاً.' });
      return;
    }

    const neededPromos = order.items.reduce((sum, item) => {
      if (item.productId === 'nitro-monthly') return sum + item.quantity;
      if (item.productId === 'nitro-pack-10') return sum + item.quantity * 10;
      return sum;
    }, 0);

    const verifiedPromoIds: string[] = [];
    const usedPromoIds: string[] = [];

    if (neededPromos > 0) {
      const candidates = vault.promos.filter((p) => p.status === 'AVAILABLE');
      for (const candidate of candidates) {
        if (verifiedPromoIds.length >= neededPromos) break;
        const check = await verifyDiscordPromoLive(candidate.code);
        if (check.status === 'USED') {
          usedPromoIds.push(candidate.id);
        } else if (check.status === 'VALID') {
          verifiedPromoIds.push(candidate.id);
        }
        if (verifiedPromoIds.length < neededPromos) {
          await new Promise((r) => setTimeout(r, 650));
        }
      }

      if (usedPromoIds.length > 0) {
        saveVaultMutation((v) => {
          for (const id of usedPromoIds) {
            const item = v.promos.find((p) => p.id === id);
            if (item && item.status === 'AVAILABLE') {
              item.status = 'USED_EXTERNAL';
              item.lastCheckedAt = new Date().toISOString();
            }
          }
        });
      }

      if (verifiedPromoIds.length < neededPromos) {
        res.status(409).json({
          error: `بعد الفحص المباشر من Discord، المتاح الصالح حالياً هو ${verifiedPromoIds.length} رابط فقط (المطلوب ${neededPromos}).`,
        });
        return;
      }
    }

    const assignedUrls: string[] = [];
    let atomicOk = false;
    saveVaultMutation((v) => {
      const target = v.orders.find((o) => o.orderId === orderId);
      if (!target || target.status !== 'PENDING_PAYMENT') return;

      const selectedPromos = verifiedPromoIds
        .map((id) => v.promos.find((p) => p.id === id && p.status === 'AVAILABLE'))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));

      if (selectedPromos.length < neededPromos) {
        return;
      }

      for (const promo of selectedPromos) {
        promo.status = 'ASSIGNED';
        promo.assignedOrderId = orderId;
        promo.lastCheckedAt = new Date().toISOString();
        assignedUrls.push(promo.url);
      }

      target.status = 'COMPLETED';
      target.deliveredLinks = assignedUrls;
      target.fulfillmentNoteAr =
        customNote ||
        (assignedUrls.length > 0
          ? 'تم التحقق من الدفع وفحص الرابط مباشرة من Discord وتسليمه بنجاح.'
          : 'تم التحقق من الدفع وتفعيل الباقة على حسابك / سيرفرك بنجاح.');

      const maskHandle =
        target.buyerDiscord.length > 3
          ? `@${target.buyerDiscord.slice(0, 3)}**`
          : `@${target.buyerDiscord}**`;
      const proofHash = crypto
        .createHash('sha256')
        .update(`${orderId}:${target.createdAt}`)
        .digest('hex');

      v.proofs.unshift({
        id: `prf-${crypto.randomBytes(4).toString('hex')}`,
        orderRef: orderId,
        serviceAr: target.items.map((i) => `${i.productNameAr} ×${i.quantity}`).join(' + '),
        serverOrTarget: target.serverInviteUrl ? 'سيرفر ديسكورد موثق' : maskHandle,
        statusAr:
          assignedUrls.length > 0
            ? 'تم فحص الرابط من ديسكورد وتسليمه بنجاح'
            : 'تم التأكيد وتفعيل الخدمة بالكامل',
        timeAr: 'مؤكد · الآن',
        verificationHash: `sha256:${proofHash.slice(0, 4)}...${proofHash.slice(-4)}`,
      });
      atomicOk = true;
    });

    if (!atomicOk) {
      res.status(409).json({ error: 'تعذر إتمام التسليم بسبب تضارب متزامن. حاول مرة أخرى.' });
      return;
    }

    res.json({
      orderId,
      status: 'COMPLETED',
      deliveredLinks: assignedUrls,
    });

    const completedOrder = getVaultSnapshot().orders.find((o) => o.orderId === orderId);
    if (completedOrder) {
      void dispatchOwnerInvoiceWebhook('COMPLETED', {
        orderId: completedOrder.orderId,
        createdAt: completedOrder.createdAt,
        totalSar: completedOrder.totalSar,
        paymentMethodNameAr: completedOrder.paymentMethodNameAr,
        buyerDiscord: completedOrder.buyerDiscord,
        buyerContact: completedOrder.buyerContact,
        senderName: completedOrder.senderName,
        transferReference: completedOrder.transferReference,
        serverInviteUrl: completedOrder.serverInviteUrl,
        items: completedOrder.items,
        deliveredCount: assignedUrls.length,
        noteAr: completedOrder.fulfillmentNoteAr,
      });
    }
  } finally {
    approvingOrders.delete(orderId);
  }
});

// Protected Admin Reject Order
app.post('/api/admin/orders/:orderId/reject', requireAdminAuth, (req, res) => {
  const orderId = sanitizePlainText(req.params.orderId, 24).toUpperCase();
  const reason = sanitizePlainText(req.body?.reason, 180) || 'لم يتم العثور على حوالة مطابقة للمرجع المرفق.';

  const vault = getVaultSnapshot();
  const order = vault.orders.find((o) => o.orderId === orderId);
  if (!order) {
    res.status(404).json({ error: 'الطلب غير موجود.' });
    return;
  }
  if (order.status !== 'PENDING_PAYMENT') {
    res.status(409).json({ error: 'لا يمكن رفض طلب تمت معالجته بالفعل.' });
    return;
  }

  saveVaultMutation((v) => {
    const target = v.orders.find((o) => o.orderId === orderId);
    if (target) {
      target.status = 'REJECTED';
      target.fulfillmentNoteAr = reason;
    }
  });

  void dispatchOwnerInvoiceWebhook('REJECTED', {
    orderId: order.orderId,
    createdAt: order.createdAt,
    totalSar: order.totalSar,
    paymentMethodNameAr: order.paymentMethodNameAr,
    buyerDiscord: order.buyerDiscord,
    buyerContact: order.buyerContact,
    senderName: order.senderName,
    transferReference: order.transferReference,
    items: order.items,
    noteAr: reason,
  });

  res.json({ orderId, status: 'REJECTED' });
});

// Protected Admin Add Promo Link (Live-verified against Discord before adding)
app.post('/api/admin/promo/add', requireAdminAuth, async (req, res) => {
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
  const code = extractPromoCode(rawUrl);
  if (!code) {
    res.status(400).json({ error: 'يرجى إدخال رابط promos.discord.gg أو discord.gift صحيح.' });
    return;
  }

  const vault = getVaultSnapshot();
  if (vault.promos.some((p) => p.code === code)) {
    res.status(409).json({ error: 'هذا الرابط مضاف مسبقاً في الخزنة.' });
    return;
  }

  const check = await verifyDiscordPromoLive(code);
  if (check.status === 'USED') {
    res.status(400).json({ error: 'تم التحقق من Discord: هذا الرابط مستخدم مسبقاً أو منتهي الصلاحية.' });
    return;
  }

  const entry = {
    id: `prm-${crypto.randomBytes(4).toString('hex')}`,
    code,
    url: `https://promos.discord.gg/${code}`,
    status: 'AVAILABLE' as const,
    lastCheckedAt: new Date().toISOString(),
    expiresAt: check.expiresAt,
  };

  saveVaultMutation((v) => {
    v.promos.unshift(entry);
  });

  res.status(201).json({ promo: entry });
});

// Protected Admin Full Live Stock Check against Discord's official endpoint
app.post('/api/admin/promo/verify-stock', requireAdminAuth, async (_req, res) => {
  const vault = getVaultSnapshot();
  const candidates = vault.promos.filter((p) => p.status === 'AVAILABLE');
  let checkedCount = 0;
  let flaggedUsed = 0;

  for (const candidate of candidates) {
    const check = await verifyDiscordPromoLive(candidate.code);
    if (check.status !== 'UNKNOWN') {
      saveVaultMutation((v) => {
        const item = v.promos.find((p) => p.id === candidate.id);
        if (item) {
          item.lastCheckedAt = new Date().toISOString();
          if (check.expiresAt) item.expiresAt = check.expiresAt;
          if (check.status === 'USED' && item.status === 'AVAILABLE') {
            item.status = 'USED_EXTERNAL';
            flaggedUsed += 1;
          }
        }
      });
      checkedCount += 1;
    }
    await new Promise((r) => setTimeout(r, 900));
  }

  res.json({ checkedCount, flaggedUsed });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Belo Store running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
