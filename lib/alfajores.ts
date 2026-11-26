import { Alfajor } from "@/types";

export const ALFAJORES_CATALOGO: Alfajor[] = [
  {
    id: "dulce-de-leche",
    nombre: "Dulce de Leche Clásico",
    sabor: "Arequipe Artesanal",
    descripcion: "Masa suave de mantequilla rellena con abundante arequipe tradicional y borde espolvoreado.",
    stockInicial: 8,
    precioSugerido: 3500,
    colorTheme: {
      badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      border: "border-amber-500/20 hover:border-amber-500/40",
      accent: "from-amber-500/10 to-transparent",
    },
    imagen: "https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?w=800&auto=format&fit=crop&q=80",
  },
  {
    id: "cheesecake-maracuya",
    nombre: "Cheesecake de Maracuyá",
    sabor: "Maracuyá & Crema",
    descripcion: "Equilibrio perfecto entre la acidez del maracuyá y la cremosidad suave del queso dulce.",
    stockInicial: 8,
    precioSugerido: 3500,
    colorTheme: {
      badge: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
      border: "border-yellow-500/20 hover:border-yellow-500/40",
      accent: "from-yellow-500/10 to-transparent",
    },
    imagen: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=800&auto=format&fit=crop&q=80",
  },
  {
    id: "red-velvet",
    nombre: "Red Velvet Sublime",
    sabor: "Cacao & Vainilla",
    descripcion: "Masa aterciopelada color carmesí con notas sutiles de cacao puro y suave relleno cremoso.",
    stockInicial: 8,
    precioSugerido: 3500,
    colorTheme: {
      badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      border: "border-rose-500/20 hover:border-rose-500/40",
      accent: "from-rose-500/10 to-transparent",
    },
    imagen: "https://images.unsplash.com/photo-1587314168485-3236d6710814?w=800&auto=format&fit=crop&q=80",
  },
];
