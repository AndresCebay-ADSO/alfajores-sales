export interface ProductItem {
  id: string;
  name: string;
  category: 'Dulce de Leche' | 'Maracuyá' | 'Red Velvet' | string;
  image: string;
  images?: string[];
  imageFit?: 'contain' | 'cover';
  estimatedPrice?: number;
  spec?: string;
  colorway?: string;
  storeHint?: string;
  notes?: string;
  tags?: string[];
}

export const CATEGORIES = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Dulce de Leche', label: 'Dulce de Leche' },
  { id: 'Maracuyá', label: 'Maracuyá' },
  { id: 'Red Velvet', label: 'Red Velvet' },
] as const;

export const PRODUCTS: ProductItem[] = [
  {
    id: 'alfajor-dulce-leche',
    name: 'Dulce de Leche Clásico',
    category: 'Dulce de Leche',
    image: '/images/alfajor-dulce-leche-diletoo.jpg',
    images: [
      '/images/alfajor-dulce-leche-diletoo.jpg',
      '/images/alfajor-dulce-leche.jpg',
    ],
    imageFit: 'contain',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Cobertura blanca con líneas de chocolate · Relleno arequipe',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Ilustración oficial Diletoo: Cobertura blanca decorada con líneas de chocolate y abundante relleno de dulce de leche tradicional.',
    tags: ['arequipe', 'dulce de leche', 'clasico', 'diletoo'],
  },
  {
    id: 'alfajor-maracuya',
    name: 'Cheesecake de Maracuyá',
    category: 'Maracuyá',
    image: '/images/alfajor-maracuya-diletoo.jpg',
    images: [
      '/images/alfajor-maracuya-diletoo.jpg',
      '/images/alfajor-maracuya.jpg',
    ],
    imageFit: 'contain',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Cobertura blanca con líneas · Relleno amarillo de maracuyá',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Ilustración oficial Diletoo: Cobertura blanca con relleno vibrante de fruta natural de maracuyá y crema estilo cheesecake.',
    tags: ['maracuya', 'cheesecake', 'frutal', 'citrico', 'diletoo'],
  },
  {
    id: 'alfajor-red-velvet',
    name: 'Red Velvet Sublime',
    category: 'Red Velvet',
    image: '/images/alfajor-red-velvet-diletoo.jpg',
    images: [
      '/images/alfajor-red-velvet-diletoo.jpg',
      '/images/alfajor-red-velvet.jpg',
    ],
    imageFit: 'contain',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Cobertura blanca con crumble carmesí · Relleno crema roja',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Ilustración oficial Diletoo: Masa aterciopelada roja con suave toque de cacao, espolvoreado carmesí y relleno cremoso.',
    tags: ['red velvet', 'cacao', 'chocolate', 'especial', 'diletoo'],
  },
];
