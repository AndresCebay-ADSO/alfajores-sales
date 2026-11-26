export interface AlfajorProduct {
  id: string;
  name: string;
  flavor: string;
  category: 'Clásicos' | 'Frutales' | 'Especiales';
  image: string;
  images: string[];
  imageFit?: 'contain' | 'cover';
  price: number;
  promoPrice: number;
  stockInitial: number;
  spec: string;
  colorway: string;
  notes: string;
  tags: string[];
}

export const ALFAJORES_PRODUCTS: AlfajorProduct[] = [
  {
    id: 'alfajor-dulce-de-leche',
    name: 'Dulce de Leche Clásico',
    flavor: 'Arequipe Artesanal Tradicional',
    category: 'Clásicos',
    image: 'https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?w=900&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?w=900&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=900&auto=format&fit=crop&q=85',
    ],
    imageFit: 'cover',
    price: 3500,
    promoPrice: 3000,
    stockInitial: 8,
    spec: 'Relleno de Arequipe · Borde de Coco Rallado',
    colorway: 'Masa dorada mantequilla / Arequipe oscuro / Coco blanco',
    notes: 'Alfajor artesanal con galleta suave de maicena que se deshace en la boca, generosamente relleno de arequipe de leche.',
    tags: ['arequipe', 'dulce de leche', 'clasico', 'coco', 'artesanal'],
  },
  {
    id: 'alfajor-maracuya-cheesecake',
    name: 'Cheesecake de Maracuyá',
    flavor: 'Maracuyá & Crema de Queso Dulce',
    category: 'Frutales',
    image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=900&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=900&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=900&auto=format&fit=crop&q=85',
    ],
    imageFit: 'cover',
    price: 3500,
    promoPrice: 3000,
    stockInitial: 8,
    spec: 'Reducción de Maracuyá · Crema de Queso Suave',
    colorway: 'Masa vainilla / Relleno amarillo oro / Glaseado ligero',
    notes: 'El equilibrio gourmet ideal entre el toque cítrico natural del maracuyá colombiano y la untuosidad dulce del queso crema.',
    tags: ['maracuya', 'cheesecake', 'frutal', 'citrico', 'gourmet'],
  },
  {
    id: 'alfajor-red-velvet',
    name: 'Red Velvet Sublime',
    flavor: 'Cacao Suave & Vainilla Aterciopelada',
    category: 'Especiales',
    image: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?w=900&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1587314168485-3236d6710814?w=900&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1614707267537-b85aaf00c4b7?w=900&auto=format&fit=crop&q=85',
    ],
    imageFit: 'cover',
    price: 3500,
    promoPrice: 3000,
    stockInitial: 8,
    spec: 'Masa Cacao Carmesí · Relleno Crema Dulce',
    colorway: 'Rojo aterciopelado / Relleno crema blanca / Cacao fino',
    notes: 'Inspirado en la alta pastelería: masa aterciopelada de cacao noble con suave contraste de crema blanca dulce.',
    tags: ['red velvet', 'cacao', 'chocolate', 'especial', 'gourmet'],
  },
];

export const CATEGORIES = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Clásicos', label: 'Clásicos' },
  { id: 'Frutales', label: 'Frutales' },
  { id: 'Especiales', label: 'Especiales' },
] as const;

export const COSTO_INVERSION_TOTAL = 77500;
export const UNIDADES_TOTALES = 24;
