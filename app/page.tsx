'use client';

import React, { useState, useEffect } from 'react';
import { ALFAJORES_CATALOGO } from '@/lib/alfajores';
import { 
  COSTO_INVERSION_TOTAL, 
  TOTAL_UNIDADES_VENTA, 
  PRECIO_BASE_DEFAULT, 
  PRECIO_PROMO_DEFAULT,
  AppState, 
  SaleRecord 
} from '@/types';

const STORAGE_KEY = 'alfajores_sales_state_v1';

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  const [currentTab, setCurrentTab] = useState<'pos' | 'catalogo' | 'metricas'>('pos');
  const [precioBase, setPrecioBase] = useState<number>(PRECIO_BASE_DEFAULT);

  const [state, setState] = useState<AppState>(() => {
    return {
      stock: ALFAJORES_CATALOGO.reduce((acc, curr) => ({ ...acc, [curr.id]: curr.stockInicial }), {}),
      caja: 0,
      historial: [],
    };
  });

  // Carga inicial de LocalStorage (seguro contra hydration mismatch)
  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setState(JSON.parse(saved));
      } catch (e) {
        console.error("Error al leer localStorage:", e);
      }
    }
  }, []);

  // Guardar en LocalStorage cada vez que cambie el estado
  useEffect(() => {
    if (mounted) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  }, [state, mounted]);

  // Funciones de venta
  const handleVenta = (alfajorId: string, precio: number, tipo: 'individual' | 'promo' | 'combo') => {
    const stockActual = state.stock[alfajorId] ?? 0;
    if (stockActual <= 0) {
      alert("¡Este sabor ya se agotó!");
      return;
    }

    const itemCatalogo = ALFAJORES_CATALOGO.find(a => a.id === alfajorId);
    const nuevaVenta: SaleRecord = {
      id: crypto.randomUUID(),
      alfajorId,
      nombre: itemCatalogo?.nombre || alfajorId,
      precio,
      tipoVenta: tipo,
      timestamp: Date.now(),
    };

    setState(prev => ({
      ...prev,
      stock: {
        ...prev.stock,
        [alfajorId]: prev.stock[alfajorId] - 1,
      },
      caja: prev.caja + precio,
      historial: [...prev.historial, nuevaVenta],
    }));
  };

  // Deshacer última venta
  const handleDeshacer = () => {
    if (state.historial.length === 0) {
      alert("No hay ventas registradas para deshacer.");
      return;
    }
    const ultimaVenta = state.historial[state.historial.length - 1];
    setState(prev => ({
      ...prev,
      stock: {
        ...prev.stock,
        [ultimaVenta.alfajorId]: (prev.stock[ultimaVenta.alfajorId] || 0) + 1,
      },
      caja: Math.max(0, prev.caja - ultimaVenta.precio),
      historial: prev.historial.slice(0, -1),
    }));
  };

  // Reiniciar inventario
  const handleReiniciar = () => {
    const confirmacion = window.confirm("¿Seguro que deseas reiniciar el inventario a 8 unidades de cada sabor?");
    if (confirmacion) {
      setState({
        stock: ALFAJORES_CATALOGO.reduce((acc, curr) => ({ ...acc, [curr.id]: curr.stockInicial }), {}),
        caja: 0,
        historial: [],
      });
    }
  };

  // Enviar reporte por WhatsApp
  const handleWhatsApp = () => {
    const unidadesVendidas = state.historial.length;
    const desgloseSabores = ALFAJORES_CATALOGO.map(a => `• ${a.nombre}: quedan ${state.stock[a.id] ?? 0}`).join('\n');
    
    const texto = `Hola Andrés! 🍪 Reporte de ventas de Alfajores Gourmet:\n\n` +
      `💵 Total en caja: $${state.caja.toLocaleString('es-CO')} COP\n` +
      `📦 Vendidos: ${unidadesVendidas} de ${TOTAL_UNIDADES_VENTA}\n` +
      `🎯 Inversión recuperada: ${state.caja >= COSTO_INVERSION_TOTAL ? '✅ 100% Recuperada' : `Faltan $${(COSTO_INVERSION_TOTAL - state.caja).toLocaleString('es-CO')}`}\n\n` +
      `Inventario restante:\n${desgloseSabores}`;

    const url = `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank');
  };

  const unidadesVendidas = state.historial.length;
  const porcentajeInversion = Math.min(100, Math.round((state.caja / COSTO_INVERSION_TOTAL) * 100));
  const gananciaNeta = state.caja - COSTO_INVERSION_TOTAL;

  if (!mounted) {
    return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-500 text-sm">Cargando...</div>;
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 pb-20 max-w-md mx-auto px-4 pt-4">
      {/* 1. Header con Caja y Barra de Inversión */}
      <header className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-5 shadow-2xl backdrop-blur-md sticky top-2 z-30 mb-5">
        <div className="flex justify-between items-center mb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Efectivo en Caja</span>
          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
            gananciaNeta >= 0 
              ? 'bg-emerald-950/80 text-emerald-400 border-emerald-700/60' 
              : 'bg-zinc-800 text-zinc-400 border-zinc-700'
          }`}>
            {gananciaNeta >= 0 ? `Ganancia: +$${gananciaNeta.toLocaleString('es-CO')}` : `Meta: $${COSTO_INVERSION_TOTAL.toLocaleString('es-CO')}`}
          </span>
        </div>

        <div className="flex items-baseline justify-between mt-1">
          <h1 className="text-3xl font-black text-emerald-400 tracking-tight">
            ${state.caja.toLocaleString('es-CO')}
            <span className="text-xs text-zinc-500 font-normal ml-1.5">COP</span>
          </h1>
          <span className="text-xs font-semibold text-zinc-400">
            {unidadesVendidas} / {TOTAL_UNIDADES_VENTA} vendidos
          </span>
        </div>

        {/* Barra de progreso */}
        <div className="w-full bg-zinc-800/80 rounded-full h-2 mt-3 overflow-hidden">
          <div 
            className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${porcentajeInversion}%` }}
          />
        </div>
      </header>

      {/* 2. Pestañas de Navegación Segmentada */}
      <nav className="flex bg-zinc-900 border border-zinc-800/80 p-1 rounded-2xl mb-5 text-xs font-bold">
        <button
          onClick={() => setCurrentTab('pos')}
          className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer ${
            currentTab === 'pos' 
              ? 'bg-zinc-800 text-white shadow-sm' 
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          🏪 Vender
        </button>
        <button
          onClick={() => setCurrentTab('catalogo')}
          className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer ${
            currentTab === 'catalogo' 
              ? 'bg-zinc-800 text-white shadow-sm' 
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          ✨ Sabores
        </button>
        <button
          onClick={() => setCurrentTab('metricas')}
          className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer ${
            currentTab === 'metricas' 
              ? 'bg-zinc-800 text-white shadow-sm' 
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          📊 Finanzas
        </button>
      </nav>

      {/* 3. VISTA: PUNTO DE VENTA (Para la Tía) */}
      {currentTab === 'pos' && (
        <section className="space-y-4">
          {/* Selector de Precio Rápido */}
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-3 flex items-center justify-between text-xs">
            <span className="text-zinc-400 font-medium">Precio base de venta:</span>
            <div className="flex gap-1.5">
              {[3500, 4000].map((p) => (
                <button
                  key={p}
                  onClick={() => setPrecioBase(p)}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    precioBase === p 
                      ? 'bg-emerald-600 text-white shadow-sm' 
                      : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  ${p.toLocaleString('es-CO')}
                </button>
              ))}
            </div>
          </div>

          {/* Tarjetas de Sabores */}
          {ALFAJORES_CATALOGO.map((alf) => {
            const stockRestante = state.stock[alf.id] ?? 0;
            const agotado = stockRestante <= 0;

            return (
              <article 
                key={alf.id}
                className={`bg-zinc-900/90 border rounded-2xl p-4 transition-all duration-200 ${alf.colorTheme.border} ${
                  agotado ? 'opacity-40 grayscale' : 'shadow-sm'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${alf.colorTheme.badge}`}>
                      {alf.sabor}
                    </span>
                    <h2 className="text-base font-bold text-white mt-1">{alf.nombre}</h2>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-zinc-400 block font-medium">Stock</span>
                    <span className={`text-xl font-black ${stockRestante <= 2 ? 'text-rose-400' : 'text-zinc-100'}`}>
                      {stockRestante}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 mb-4 line-clamp-1">{alf.descripcion}</p>

                {/* Botones de acción táctiles */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={agotado}
                    onClick={() => handleVenta(alf.id, precioBase, 'individual')}
                    className="py-3 bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:bg-zinc-800 disabled:text-zinc-600 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950/40 transition-all cursor-pointer"
                  >
                    <span>+ Vender</span>
                    <span className="text-xs opacity-80">(${precioBase.toLocaleString('es-CO')})</span>
                  </button>

                  <button
                    disabled={agotado}
                    onClick={() => handleVenta(alfajorIdPromo(alf.id), PRECIO_PROMO_DEFAULT, 'promo')}
                    className="py-3 bg-zinc-800 hover:bg-zinc-700 active:scale-95 disabled:bg-zinc-800/40 disabled:text-zinc-600 text-zinc-200 font-semibold rounded-xl text-sm flex items-center justify-center gap-1 border border-zinc-700 transition-all cursor-pointer"
                  >
                    <span>Promo</span>
                    <span className="text-xs text-zinc-400">(${PRECIO_PROMO_DEFAULT.toLocaleString('es-CO')})</span>
                  </button>
                </div>
              </article>
            );
          })}

          {/* Acciones de Cuadre y Deshacer */}
          <div className="pt-2 space-y-2.5">
            <button
              onClick={handleDeshacer}
              className="w-full py-2.5 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              ↩ Deshacer última venta
            </button>

            <button
              onClick={handleWhatsApp}
              className="w-full py-3.5 bg-green-600 hover:bg-green-500 text-white font-bold rounded-2xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-green-950/50 active:scale-98 transition-all cursor-pointer"
            >
              📲 Enviar reporte de caja a Andrés
            </button>

            <button
              onClick={handleReiniciar}
              className="w-full text-center text-[11px] text-zinc-600 hover:text-zinc-400 py-1"
            >
              Reiniciar inventario a 8 unidades
            </button>
          </div>
        </section>
      )}

      {/* 4. VISTA: CATÁLOGO VISUAL (Para mostrar al cliente) */}
      {currentTab === 'catalogo' && (
        <section className="space-y-4">
          <div className="text-center py-2">
            <h2 className="text-lg font-bold text-white">Nuestros Alfajores Artesanales</h2>
            <p className="text-xs text-zinc-400">Elaborados con ingredientes premium y relleno abundante.</p>
          </div>

          {ALFAJORES_CATALOGO.map((alf) => (
            <div key={alf.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-lg">
              <div className="h-44 w-full relative overflow-hidden bg-zinc-800">
                <img 
                  src={alf.imagen} 
                  alt={alf.nombre}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3">
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border backdrop-blur-md ${alf.colorTheme.badge}`}>
                    {alf.sabor}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 bg-zinc-950/80 backdrop-blur-md px-3 py-1 rounded-full border border-zinc-700/80">
                  <span className="text-xs font-black text-emerald-400">${precioBase.toLocaleString('es-CO')} COP</span>
                </div>
              </div>

              <div className="p-4">
                <h3 className="font-bold text-white text-base mb-1">{alf.nombre}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{alf.descripcion}</p>
              </div>
            </div>
          ))}

          {/* Banner Promo Combo */}
          <div className="bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-emerald-500/20 border border-zinc-700/60 rounded-2xl p-4 text-center">
            <span className="text-xs font-black uppercase text-amber-300 tracking-wider">Super Promo Familiar</span>
            <p className="text-sm font-bold text-white mt-1">Lleva 3 alfajores (uno de cada sabor)</p>
            <p className="text-2xl font-black text-emerald-400 mt-1">$10.000 COP</p>
            <span className="text-[11px] text-zinc-400">Ahorras $500 COP</span>
          </div>
        </section>
      )}

      {/* 5. VISTA: FINANZAS Y MÉTRICAS (Para Andrés) */}
      {currentTab === 'metricas' && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
              <span className="text-[11px] text-zinc-400 font-semibold block">Costo Caja Total</span>
              <span className="text-lg font-black text-zinc-200">${COSTO_INVERSION_TOTAL.toLocaleString('es-CO')}</span>
              <span className="text-[10px] text-zinc-500 block mt-0.5">30 unidades ($2.583 c/u)</span>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
              <span className="text-[11px] text-zinc-400 font-semibold block">Consumo Familiar</span>
              <span className="text-lg font-black text-amber-400">6 uds</span>
              <span className="text-[10px] text-zinc-500 block mt-0.5">3 Andrés + 3 Tía</span>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
              <span className="text-[11px] text-zinc-400 font-semibold block">Recaudado</span>
              <span className="text-lg font-black text-emerald-400">${state.caja.toLocaleString('es-CO')}</span>
              <span className="text-[10px] text-zinc-500 block mt-0.5">{unidadesVendidas} vendidos</span>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
              <span className="text-[11px] text-zinc-400 font-semibold block">Ganancia Neta</span>
              <span className={`text-lg font-black ${gananciaNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {gananciaNeta >= 0 ? `+$${gananciaNeta.toLocaleString('es-CO')}` : `-$${Math.abs(gananciaNeta).toLocaleString('es-CO')}`}
              </span>
              <span className="text-[10px] text-zinc-500 block mt-0.5">Tras recuperar costo</span>
            </div>
          </div>

          {/* Historial de Ventas */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <h3 className="text-xs font-bold uppercase text-zinc-400 mb-3 tracking-wider">Últimas Ventas ({state.historial.length})</h3>
            {state.historial.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-4">Aún no se han registrado ventas.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
                {state.historial.slice().reverse().map((s) => (
                  <div key={s.id} className="flex justify-between items-center py-1.5 border-b border-zinc-800/60 last:border-0">
                    <div>
                      <span className="font-semibold text-zinc-200 block">{s.nombre}</span>
                      <span className="text-[10px] text-zinc-500 capitalize">{s.tipoVenta}</span>
                    </div>
                    <span className="font-bold text-emerald-400">+${s.precio.toLocaleString('es-CO')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

function alfajorIdPromo(id: string): string {
  return id;
}
