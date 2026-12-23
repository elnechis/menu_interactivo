export type OrderModality = 'domicilio' | 'recoger' | 'mesa';

export type PaymentMethod = 'efectivo' | 'nequi' | 'daviplata' | 'datafono';

export type OrderStatus = 'pendiente' | 'preparando' | 'entregado' | 'cancelado';

export interface ProductVariant {
  id: number;
  productId: number;
  name: string;
  price: number;
  sortOrder: number;
}

export interface Product {
  id: number;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  name: string;
  description: string;
  price: number;
  hasVariants: boolean;
  variants: ProductVariant[];
  imageUrl: string;
  showPhoto: boolean;
  available: boolean;
  featured: boolean;
  sortOrder: number;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface DeliveryZone {
  id: number;
  name: string;
  fee: number;
  active: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  scheduleText: string;
  addressText: string;
  showPhotos: boolean;
}

export interface MenuPayload {
  categories: Category[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  settings: StoreSettings;
  storageMode: 'mysql' | 'local';
}

export interface CartItem {
  key: string;
  productId: number;
  productName: string;
  categoryName: string;
  variantId: number | null;
  variantName: string | null;
  secondProductId?: number | null;
  secondProductName?: string | null;
  secondVariantId?: number | null;
  unitPrice: number;
  quantity: number;
  notes: string;
}

export interface CreateOrderInput {
  modality: OrderModality;
  customerName: string;
  customerPhone: string;
  address: string;
  deliveryZoneId: number | null;
  referencePoint: string;
  pickupTime: string;
  tableNumber: string;
  partySize: number | null;
  paymentMethod: PaymentMethod;
  cashTendered: number | null;
  generalNotes: string;
  items: Array<{
    productId: number;
    variantId: number | null;
    secondProductId?: number | null;
    secondVariantId?: number | null;
    quantity: number;
    notes: string;
  }>;
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  variantName: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes: string;
}

export interface OrderRecord {
  id: number;
  orderCode: string;
  modality: OrderModality;
  customerName: string;
  customerPhone: string;
  address: string;
  deliveryZoneName: string;
  referencePoint: string;
  pickupTime: string;
  tableNumber: string;
  partySize: number | null;
  paymentMethod: PaymentMethod;
  cashTendered: number | null;
  generalNotes: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderItemRecord[];
}
