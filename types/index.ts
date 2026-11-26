export interface Alfajor {
  id: string;
  nombre: string;
  sabor: string;
  descripcion: string;
  stockInicial: number;
  precioSugerido: number;
  colorTheme: {
    badge: string;
    border: string;
    accent: string;
  };
  imagen: string;
}

export interface SaleRecord {
  id: string;
  alfajorId: string;
  nombre: string;
  precio: number;
  tipoVenta: 'individual' | 'promo' | 'combo';
  timestamp: number;
}

export interface AppState {
  stock: Record<string, number>;
  caja: number;
  historial: SaleRecord[];
}

export const COSTO_INVERSION_TOTAL = 77500; // Costo pagado por la caja de 30 unidades
export const TOTAL_UNIDADES_VENTA = 24;    // 30 - 6 consumidas
export const PRECIO_BASE_DEFAULT = 3500;     // Precio unitario por defecto
export const PRECIO_PROMO_DEFAULT = 3000;    // Precio con descuento
export const COMBO_3_PRECIO = 10000;         // Combo 3 por $10.000 ($3.333 c/u)
