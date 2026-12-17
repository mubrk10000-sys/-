export type ProductCategory = 'nitro' | 'boosts';

export interface ProductItem {
  id: string;
  category: ProductCategory;
  nameAr: string;
  subtitleAr: string;
  durationLabel: string;
  priceSar: number;
  deliveryType: 'instant_promo' | 'manual_gift' | 'server_boost';
  image: string;
  highlights: string[];
  requiresServerInvite: boolean;
  stockCount: number;
  underMaintenance?: boolean;
}

export interface PaymentMethod {
  id: string;
  nameAr: string;
  groupAr: string;
  accountHint: string;
  instructionsAr: string;
  feeNoteAr: string;
  iban?: string;
  bankNameAr?: string;
}

export interface VerifiedReview {
  id: string;
  customerName: string;
  productNameAr: string;
  rating: number;
  comment: string;
  dateAr: string;
  verifiedOrderRef: string;
}

export interface DeliveryProof {
  id: string;
  orderRef: string;
  serviceAr: string;
  serverOrTarget: string;
  statusAr: string;
  timeAr: string;
  verificationHash: string;
}

export type OrderStatus = 'PENDING_PAYMENT' | 'COMPLETED' | 'REJECTED';

export interface OrderItemSummary {
  productId: string;
  productNameAr: string;
  quantity: number;
  unitPriceSar: number;
}

export interface PublicOrderReceipt {
  orderId: string;
  invoiceNumber?: string;
  status: OrderStatus;
  createdAt: string;
  items: OrderItemSummary[];
  totalSar: number;
  paymentMethodNameAr: string;
  buyerDiscord: string;
  deliveredLinks?: string[];
  fulfillmentNoteAr?: string;
  verificationHash?: string;
  hasReviewed?: boolean;
}

export interface AdminPromoEntry {
  id: string;
  code: string;
  url: string;
  status: 'AVAILABLE' | 'ASSIGNED' | 'USED_EXTERNAL';
  assignedOrderId?: string;
  lastCheckedAt: string;
  expiresAt?: string;
}

export interface AdminOrderEntry extends PublicOrderReceipt {
  buyerContact: string;
  senderName?: string;
  transferReference: string;
  serverInviteUrl?: string;
}
