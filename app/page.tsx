'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  ALFAJORES_PRODUCTS, 
  CATEGORIES, 
  COSTO_INVERSION_TOTAL, 
  UNIDADES_TOTALES, 
  AlfajorProduct 
} from '@/lib/alfajores';

interface SaleRecord {
  id: string;
  productId: string;
  productName: string;
  price: number;
  promo: boolean;
  timestamp: number;
}

const STORAGE_KEY_STOCK = 'seriautos_alfajores_stock_v1';
const STORAGE_KEY_SALES = 'seriautos_alfajores_sales_v1';

export default function PersonalSalesAlfajoresPage() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'pos' | 'catalogo' | 'caja'>('pos');
  const [activeCategory, setActiveCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Modal de detalle
  const [selectedProduct, setSelectedProduct] = useState<AlfajorProduct | null>(null);

  // Estado persistido de inventario y ventas
  const [stock, setStock] = useState<Record<string, number>>(() => {
    return ALFAJORES_PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {});
  });
  const [salesHistory, setSalesHistory] = useState<SaleRecord[]>([]);

  // Toast de deshacer
  const [toast, setToast] = useState<{ message: string; saleId: string } | null>(null);

  // Carga inicial
  useEffect(() => {
    setMounted(true);
    try {
      const savedStock = localStorage.getItem(STORAGE_KEY_STOCK);
      const savedSales = localStorage.getItem(STORAGE_KEY_SALES);
      if (savedStock) setStock(JSON.parse(savedStock));
      if (savedSales) setSalesHistory(JSON.parse(savedSales));
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Guardado automático
  useEffect(() => {
    if (mounted) {
      localStorage.setItem(STORAGE_KEY_STOCK, JSON.stringify(stock));
      localStorage.setItem(STORAGE_KEY_SALES, JSON.stringify(salesHistory));
    }
  }, [stock, salesHistory, mounted]);

  // Cálculos financieros
  const totalCaja = useMemo(() => {
    return salesHistory.reduce((sum, s) => sum + s.price, 0);
  }, [salesHistory]);

  const unidadesVendidas = salesHistory.length;
  const gananciaNeta = totalCaja - COSTO_INVERSION_TOTAL;

  // Registrar venta
  const handleVenta = (product: AlfajorProduct, price: number, isPromo: boolean) => {
    const currentStock = stock[product.id] ?? 0;
    if (currentStock <= 0) {
      alert("¡Este sabor ya se agotó en el taller!");
      return;
    }

    const newSale: SaleRecord = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      price,
      promo: isPromo,
      timestamp: Date.now(),
    };

    setStock(prev => ({ ...prev, [product.id]: prev[product.id] - 1 }));
    setSalesHistory(prev => [...prev, newSale]);

    // Mostrar toast
    setToast({
      message: `Venta registrada · ${product.name} (+$${price.toLocaleString('es-CO')})`,
      saleId: newSale.id,
    });

    // Auto-ocultar toast después de 5s
    setTimeout(() => {
      setToast(prev => (prev?.saleId === newSale.id ? null : prev));
    }, 5000);

    if (selectedProduct) setSelectedProduct(null);
  };

  // Deshacer venta
  const handleUndo = (saleId: string) => {
    const saleToUndo = salesHistory.find(s => s.id === saleId);
    if (!saleToUndo) return;

    setStock(prev => ({
      ...prev,
      [saleToUndo.productId]: (prev[saleToUndo.productId] || 0) + 1,
    }));
    setSalesHistory(prev => prev.filter(s => s.id !== saleId));
    setToast(null);
  };

  // Reiniciar
  const handleReset = () => {
    if (window.confirm("¿Segura de reiniciar el inventario a 8 unidades de cada sabor?")) {
      setStock(ALFAJORES_PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {}));
      setSalesHistory([]);
      setToast(null);
    }
  };

  // Enviar WhatsApp a Andrés
  const handleWhatsApp = () => {
    const itemsRestantes = ALFAJORES_PRODUCTS.map(p => `• ${p.name}: quedan ${stock[p.id] ?? 0}`).join('\n');
    const msg = `Hola Andrés! 🍪 Reporte desde Seriautos La 29:\n\n` +
      `💵 Efectivo en caja: $${totalCaja.toLocaleString('es-CO')} COP\n` +
      `📦 Unidades vendidas: ${unidadesVendidas} de ${UNIDADES_TOTALES}\n` +
      `🎯 Estado inversión: ${totalCaja >= COSTO_INVERSION_TOTAL ? '✅ 100% Recuperada' : `Faltan $${(COSTO_INVERSION_TOTAL - totalCaja).toLocaleString('es-CO')}`}\n\n` +
      `Inventario restante en taller:\n${itemsRestantes}`;

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Filtrado de productos
  const filteredProducts = useMemo(() => {
    return ALFAJORES_PRODUCTS.filter(p => {
      const matchesCat = activeCategory === 'Todos' || p.category === activeCategory;
      const cleanSearch = searchQuery.toLowerCase().trim();
      const matchesSearch = !cleanSearch || 
        p.name.toLowerCase().includes(cleanSearch) || 
        p.flavor.toLowerCase().includes(cleanSearch) ||
        p.notes.toLowerCase().includes(cleanSearch) ||
        p.tags.some(t => t.includes(cleanSearch));
      return matchesCat && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  if (!mounted) {
    return (
      <div className="minimal-page flex items-center justify-center text-sm text-neutral-400">
        Cargando colección Seriautos...
      </div>
    );
  }

  return (
    <div className="minimal-page">
      {/* CABECERA ULTRA LIMPIA */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="title-group">
            <h1 className="page-title">Alfajores Gourmet</h1>
            <span className="subtle-badge">
              Seriautos La 29 · <span className="font-semibold text-neutral-800">{unidadesVendidas}/{UNIDADES_TOTALES} vendidos</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Indicador discreto de caja */}
            <div className="hidden sm:flex items-baseline gap-1 text-sm bg-neutral-100 px-3 py-1 rounded-full border border-neutral-200">
              <span className="text-neutral-500 text-xs uppercase font-medium">Caja:</span>
              <span className="font-bold text-neutral-900">${totalCaja.toLocaleString('es-CO')}</span>
            </div>

            {/* Selector Segmentado: Venta / Catálogo / Caja */}
            <div className="segmented-switch" role="tablist">
              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className={`seg-btn ${activeTab === 'pos' ? 'active' : ''}`}
              >
                Punto de Venta
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('catalogo')}
                className={`seg-btn ${activeTab === 'catalogo' ? 'active' : ''}`}
              >
                Catálogo
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('caja')}
                className={`seg-btn ${activeTab === 'caja' ? 'active' : ''}`}
              >
                Caja & Finanzas <span className="seg-num">${Math.round(totalCaja / 1000)}k</span>
              </button>
            </div>
          </div>
        </div>

        {/* BUSCADOR Y PASTILLAS DE CATEGORÍA */}
        <div className="filter-bar">
          <div className="search-box">
            <svg className="search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="minimal-search"
              placeholder="Buscar sabor, arequipe, maracuyá..."
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-xs text-neutral-400 hover:text-neutral-800"
              >
                ✕
              </button>
            )}
          </div>

          <nav className="pills-nav" aria-label="Categorías">
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`cat-pill ${activeCategory === cat.id ? 'active' : ''}`}
              >
                {cat.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="content-area">
        {/* PESTAÑA 1 & 2: VENTA Y CATÁLOGO EDITORIAL */}
        {(activeTab === 'pos' || activeTab === 'catalogo') && (
          <>
            {/* Banner Superior Discreto para Seriautos */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
              <div>
                <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
                  {activeTab === 'pos' ? 'Venta Rápida en Oficina' : 'Catálogo para Clientes'}
                </p>
                <p className="text-sm text-neutral-600 mt-0.5">
                  Alfajores artesanales frescos · 3 sabores gourmet
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-500 font-medium">Promo: 1 por $3.500 · 3 por $10.000</span>
              </div>
            </div>

            {/* Grid Minimalista (1 col mobile, 2 col tablet, 3 col desktop) */}
            <section className="minimal-grid">
              {filteredProducts.map(product => {
                const available = stock[product.id] ?? 0;
                const isOut = available <= 0;

                return (
                  <article key={product.id} className="item-card">
                    {/* Foto de alta calidad con click para ver detalle */}
                    <div 
                      className="item-photo-wrap" 
                      onClick={() => setSelectedProduct(product)}
                      title="Haz clic para ver detalles y fotos adicionales"
                    >
                      <img 
                        src={product.image} 
                        alt={product.name}
                        loading="lazy"
                      />
                      <span className="item-badge-top">{product.flavor}</span>
                      <span className={`item-stock-top ${isOut ? 'bg-red-700' : 'bg-neutral-900'}`}>
                        {isOut ? 'Agotado' : `${available} disponibles`}
                      </span>
                    </div>

                    {/* Metadata editorial */}
                    <div className="item-meta">
                      <span className="item-cat">{product.category}</span>
                      <h2 className="item-title">{product.name}</h2>
                      <p className="item-desc">{product.notes}</p>
                      <div className="item-price-row">
                        <span className="item-price">${product.price.toLocaleString('es-CO')} COP</span>
                        <span className="text-xs text-neutral-400 font-medium">{product.spec.split('·')[0]}</span>
                      </div>
                    </div>

                    {/* Acciones de venta directa */}
                    {activeTab === 'pos' ? (
                      <div className="item-actions">
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => handleVenta(product, product.price, false)}
                          className="btn-primary-sell"
                        >
                          + Vender ${product.price.toLocaleString('es-CO')}
                        </button>
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => handleVenta(product, product.promoPrice, true)}
                          className="btn-promo-sell"
                          title="Precio con descuento o promo combo"
                        >
                          Promo $3k
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="w-full h-9 border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 rounded text-xs font-semibold text-neutral-800 transition-colors"
                      >
                        Ver detalles & degustación
                      </button>
                    )}
                  </article>
                );
              })}
            </section>
          </>
        )}

        {/* PESTAÑA 3: CAJA & FINANZAS (Resumen Seriautos) */}
        {activeTab === 'caja' && (
          <section className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Cuadre de Caja & Finanzas</h2>
              <p className="text-xs text-neutral-500 mt-1">Control de inversión de la caja y ventas en Seriautos La 29.</p>
            </div>

            {/* Strip de métricas limpias */}
            <div className="stats-strip">
              <div className="stat-item">
                <span className="stat-label">Inversión Total</span>
                <span className="stat-val">${COSTO_INVERSION_TOTAL.toLocaleString('es-CO')}</span>
                <span className="stat-sub">30 unidades compradas</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Consumo Taller</span>
                <span className="stat-val">6 uds</span>
                <span className="stat-sub">3 Andrés + 3 Tía</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Efectivo en Caja</span>
                <span className="stat-val font-black text-neutral-900">${totalCaja.toLocaleString('es-CO')}</span>
                <span className="stat-sub">{unidadesVendidas} de {UNIDADES_TOTALES} vendidas</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Ganancia Neta</span>
                <span className={`stat-val ${gananciaNeta >= 0 ? 'text-green-700' : 'text-neutral-500'}`}>
                  {gananciaNeta >= 0 ? `+$${gananciaNeta.toLocaleString('es-CO')}` : `Faltan $${Math.abs(gananciaNeta).toLocaleString('es-CO')}`}
                </span>
                <span className="stat-sub">{gananciaNeta >= 0 ? '¡100% recuperado!' : 'Para cubrir costo'}</span>
              </div>
            </div>

            {/* Botones de acción financiera */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleWhatsApp}
                className="h-11 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-sm rounded flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                📲 Enviar balance a Andrés por WhatsApp
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="h-11 border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 font-medium text-xs rounded transition-colors"
              >
                Reiniciar inventario inicial (24 uds)
              </button>
            </div>

            {/* Historial de ventas detallado */}
            <div className="border border-neutral-200 rounded-lg p-5 bg-white">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-3">
                <h3 className="text-xs uppercase font-bold tracking-wider text-neutral-500">
                  Registro de Ventas ({salesHistory.length})
                </h3>
                <span className="text-xs text-neutral-400">Orden cronológico</span>
              </div>

              {salesHistory.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-6">Aún no hay ventas registradas.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {salesHistory.slice().reverse().map((sale) => (
                    <div key={sale.id} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0 text-xs">
                      <div>
                        <span className="font-semibold text-neutral-900 block">{sale.productName}</span>
                        <span className="text-[11px] text-neutral-400">
                          {sale.promo ? 'Venta Promo' : 'Venta Estándar'} · {new Date(sale.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-neutral-900">+${sale.price.toLocaleString('es-CO')}</span>
                        <button
                          type="button"
                          onClick={() => handleUndo(sale.id)}
                          className="text-[11px] text-neutral-400 hover:text-red-600 underline"
                          title="Anular esta venta"
                        >
                          Anular
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* TOAST FLOTANTE MINIMALISTA PARA DESHACER */}
      {toast && (
        <aside className="minimal-toast" role="status">
          <span>{toast.message}</span>
          <button 
            type="button"
            onClick={() => handleUndo(toast.saleId)}
            className="toast-undo"
          >
            Deshacer
          </button>
        </aside>
      )}

      {/* MODAL / SHEET DE DETALLE DE PRODUCTO */}
      {selectedProduct && (
        <div className="sheet-backdrop" onClick={() => setSelectedProduct(null)}>
          <div 
            className="sheet-dialog" 
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <div className="sheet-media-box">
              <img src={selectedProduct.image} alt={selectedProduct.name} />
              <button 
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="sheet-close-btn"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <div className="sheet-content space-y-4">
              <div>
                <span className="text-xs uppercase tracking-wider font-semibold text-neutral-400">{selectedProduct.category}</span>
                <h3 className="text-xl font-bold text-neutral-900 mt-0.5">{selectedProduct.name}</h3>
                <p className="text-sm font-semibold text-neutral-800 mt-1">{selectedProduct.flavor}</p>
              </div>

              <div className="bg-neutral-50 p-3 rounded border border-neutral-100 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Especificación:</span>
                  <span className="font-medium text-neutral-800">{selectedProduct.spec}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Colorway / Textura:</span>
                  <span className="font-medium text-neutral-800">{selectedProduct.colorway}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Stock en taller:</span>
                  <span className="font-bold text-neutral-900">{stock[selectedProduct.id] ?? 0} unidades</span>
                </div>
              </div>

              <p className="text-xs text-neutral-600 leading-relaxed">
                {selectedProduct.notes}
              </p>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  disabled={(stock[selectedProduct.id] ?? 0) <= 0}
                  onClick={() => handleVenta(selectedProduct, selectedProduct.price, false)}
                  className="flex-1 btn-primary-sell h-10"
                >
                  + Vender ${selectedProduct.price.toLocaleString('es-CO')}
                </button>
                <button
                  type="button"
                  disabled={(stock[selectedProduct.id] ?? 0) <= 0}
                  onClick={() => handleVenta(selectedProduct, selectedProduct.promoPrice, true)}
                  className="btn-promo-sell px-4 h-10"
                >
                  Promo $3.000
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
