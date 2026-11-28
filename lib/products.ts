export interface ProductItem {
  id: string;
  name: string;
  category: 'Dulce de Leche' | 'Maracuyá' | 'Red Velvet' | string;
  image: string;
  images: string[];
  imageFit?: 'contain' | 'cover';
  price: number;
  promoPrice: number;
  stockInitial: number;
  spec: string;
  colorway: string;
  storeHint: string;
  notes: string;
  tags: string[];
}

export const CATEGORIES = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Dulce de Leche', label: 'Dulce de Leche' },
  { id: 'Maracuyá', label: 'Maracuyá' },
  { id: 'Red Velvet', label: 'Red Velvet' },
] as const;

export const PRECIO_UNITARIO = 3500;
export const PRECIO_PROMO = 3000;
export const PRECIO_COMBO_3 = 10000;
export const COSTO_CAJA_TOTAL = 77500;
export const UNIDADES_TOTALES_CAJA = 30;

export const PRODUCTS: ProductItem[] = [
  {
    id: 'alfajor-dulce-leche',
    name: 'Dulce de Leche Clásico',
    category: 'Dulce de Leche',
    image: '/images/alfajor-dulce-leche-gemini.jpeg',
    images: [
      '/images/alfajor-dulce-leche-gemini.jpeg',
    ],
    imageFit: 'cover',
    price: PRECIO_UNITARIO,
    promoPrice: PRECIO_PROMO,
    stockInitial: 10,
    spec: 'Caja original: 10 unidades',
    colorway: 'Arequipe artesanal · Cobertura blanca decorada',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Alfajor artesanal de masa suave que se deshace en la boca, generosamente relleno de arequipe tradicional con cobertura blanca y finas líneas de chocolate.',
    tags: ['arequipe', 'dulce de leche', 'clasico', 'diletoo'],
  },
  {
    id: 'alfajor-maracuya',
    name: 'Cheesecake de Maracuyá',
    category: 'Maracuyá',
    image: '/images/alfajor-maracuya-gemini.jpeg',
    images: [
      '/images/alfajor-maracuya-gemini.jpeg',
    ],
    imageFit: 'cover',
    price: PRECIO_UNITARIO,
    promoPrice: PRECIO_PROMO,
    stockInitial: 10,
    spec: 'Caja original: 10 unidades',
    colorway: 'Reducción de maracuyá · Crema de queso dulce',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'El balance ideal entre la acidez cítrica del maracuyá y la suavidad del queso crema dulce estilo cheesecake con cobertura blanca.',
    tags: ['maracuya', 'cheesecake', 'frutal', 'citrico', 'diletoo'],
  },
  {
    id: 'alfajor-red-velvet',
    name: 'Red Velvet Sublime',
    category: 'Red Velvet',
    image: '/images/alfajor-red-velvet-gemini.jpeg',
    images: [
      '/images/alfajor-red-velvet-gemini.jpeg',
    ],
    imageFit: 'cover',
    price: PRECIO_UNITARIO,
    promoPrice: PRECIO_PROMO,
    stockInitial: 10,
    spec: 'Caja original: 10 unidades',
    colorway: 'Masa carmesí · Cacao fino & crema',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Inspirado en la pastelería gourmet: masa aterciopelada roja con notas delicadas de cacao, cobertura blanca con crumble carmesí y relleno cremoso.',
    tags: ['red velvet', 'cacao', 'chocolate', 'especial', 'diletoo'],
  },
];
