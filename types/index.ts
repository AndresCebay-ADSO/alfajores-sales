export type PaymentMethod = 'efectivo' | 'nequi' | 'pendiente' | 'consumido';
export type SalePricingMode = 'normal' | 'promo' | 'combo';
export type MainTab = 'vitrina' | 'caja' | 'historial';

export interface TransactionItem {
  productId: string;
  productName: string;
  quantity: number;
}

export interface Transaction {
  id: string;
  productId: string;
  productName: string;
  amount: number;
  method: PaymentMethod;
  timestamp: number;
  pricingMode?: SalePricingMode;
  items?: TransactionItem[];
  debtorName?: string;
}
