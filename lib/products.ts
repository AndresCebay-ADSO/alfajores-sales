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
    image: '/images/alfajor-dulce-leche-gemini.jpeg',
    images: [
      '/images/alfajor-dulce-leche-gemini.jpeg',
      '/images/alfajor-dulce-leche-diletoo.jpg',
    ],
    imageFit: 'cover',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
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
      '/images/alfajor-maracuya-diletoo.jpg',
    ],
    imageFit: 'cover',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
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
      '/images/alfajor-red-velvet-diletoo.jpg',
    ],
    imageFit: 'cover',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Masa carmesí · Cacao fino & crema',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Inspirado en la pastelería gourmet: masa aterciopelada roja con notas delicadas de cacao, cobertura blanca con crumble carmesí y relleno cremoso.',
    tags: ['red velvet', 'cacao', 'chocolate', 'especial', 'diletoo'],
  },
];
