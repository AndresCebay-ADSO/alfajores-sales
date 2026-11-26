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
    image: '/images/alfajor-dulce-leche.jpg',
    images: ['/images/alfajor-dulce-leche.jpg'],
    imageFit: 'cover',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Arequipe artesanal · Borde de coco',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Alfajor artesanal de masa suave que se deshace en la boca, generosamente relleno de arequipe tradicional con toque de coco rallado.',
    tags: ['arequipe', 'dulce de leche', 'clasico', 'coco', 'diletoo'],
  },
  {
    id: 'alfajor-maracuya',
    name: 'Cheesecake de Maracuyá',
    category: 'Maracuyá',
    image: '/images/alfajor-maracuya.jpg',
    images: ['/images/alfajor-maracuya.jpg'],
    imageFit: 'cover',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Reducción de maracuyá · Crema de queso dulce',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'El balance ideal entre la acidez cítrica del maracuyá y la suavidad del queso crema dulce estilo cheesecake.',
    tags: ['maracuya', 'cheesecake', 'frutal', 'citrico', 'diletoo'],
  },
  {
    id: 'alfajor-red-velvet',
    name: 'Red Velvet Sublime',
    category: 'Red Velvet',
    image: '/images/alfajor-red-velvet.jpg',
    images: ['/images/alfajor-red-velvet.jpg'],
    imageFit: 'cover',
    estimatedPrice: 3500,
    spec: '10 uds en caja · 8 a la venta',
    colorway: 'Masa carmesí · Cacao fino & crema',
    storeHint: 'Seriautos La 29 · Oficina',
    notes: 'Inspirado en la pastelería gourmet: masa aterciopelada roja con notas delicadas de cacao y relleno dulce cremoso.',
    tags: ['red velvet', 'cacao', 'chocolate', 'especial', 'diletoo'],
  },
];
