export type PaymentMethod = 'efectivo' | 'nequi' | 'pendiente' | 'consumido';
export type MainTab = 'vitrina' | 'caja' | 'historial';

export interface Transaction {
  id: string;
  productId: string;
  productName: string;
  amount: number;
  method: PaymentMethod;
  timestamp: number;
  debtorName?: string;
}
