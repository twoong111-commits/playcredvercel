export type GameCategory = 'all' | 'moba_fps' | 'open_world';

export type PaymentMethodId = 'promptpay' | 'truemoney';

export interface TopUpPackage {
  id: string;
  label: string;
  amount: string;
  bonus?: string;
  note?: string;
  group?: 'membership' | 'currency';
  price: number;
  originalPrice: number;
  discountPercent: number;
  popular?: boolean;
}

export interface GameAccountField {
  key: 'uid' | 'zone' | 'server';
  label: string;
  placeholder: string;
  helperText: string;
  type: 'text' | 'select';
  options?: string[];
  pattern?: RegExp;
  errorMessage: string;
}

export interface GameItem {
  id: string;
  slug: string;
  name: string;
  publisher: string;
  category: Exclude<GameCategory, 'all'>;
  categoryLabel: string;
  currencyName: string;
  deliveryType: string;
  maxDiscountLabel: string;
  imagePath?: string;
  imageFit?: 'cover' | 'contain' | 'banner';
  visualVariant: 'image';
  description: string;
  importantNotice?: {
    title: string;
    subtitle?: string;
    unverifiedRule?: string;
    verifiedRule?: string;
    notes?: string[];
  };
  membershipSectionTitle?: string;
  uidGuide: string[];
  fields: GameAccountField[];
  packages: TopUpPackage[];
}

export interface VerifiedAccount {
  uid: string;
  zoneOrServer?: string;
  verifiedAt: string;
}

export interface CartItem {
  id: string;
  gameId: string;
  gameName: string;
  currencyName: string;
  packageItem: TopUpPackage;
  accountInfo: VerifiedAccount;
  quantity: number;
}

export interface PromoCode {
  code: string;
  title: string;
  description: string;
  type: 'fixed' | 'percent';
  value: number;
  minSpend: number;
}

export interface PaymentMethod {
  id: PaymentMethodId;
  name: string;
  subtitle: string;
  feeText: string;
}

export type OrderStatus = 'processing' | 'delivered';

export type ChannelDeliveryStatus = 'sent' | 'not_configured' | 'failed';

export interface OrderNotificationChannels {
  facebook: ChannelDeliveryStatus;
  discord: ChannelDeliveryStatus;
  telegram: ChannelDeliveryStatus;
}

export interface StoreOrder {
  orderId: string;
  createdAt: string;
  items: CartItem[];
  paymentMethod: PaymentMethod;
  subtotal: number;
  discount: number;
  total: number;
  promoCodeApplied?: string;
  status: OrderStatus;
  voucherPin?: string;
  notificationChannels?: OrderNotificationChannels;
}
