'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PRODUCTS, CATEGORIES, ProductItem } from '@/lib/products';

const STORAGE_KEY_BOUGHT = 'personal_sales_bought_ids_v1';
const STORAGE_KEY_DISCARDED = 'personal_sales_discarded_ids_v1';

type TabStatus = 'pending' | 'bought' | 'discarded';

interface LastAction {
  id: string;
  prevBought: boolean;
  prevDiscarded: boolean;
  name: string;
}

function formatCOP(value?: number): string {
  if (!value || isNaN(value)) return '';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function normalizeText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function matchesSearch(item: ProductItem, query: string): boolean {
  if (!query.trim()) return true;
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  const haystack = normalizeText(
    [
      item.name,
      item.category,
      item.spec,
      item.colorway,
      item.storeHint,
      item.notes,
      ...(item.tags || []),
    ].join(' ')
  );
  return terms.every((t) => haystack.includes(t));
}

function formatCategoryName(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export default function ReplicatedPersonalSalesPage() {
  const [mounted, setMounted] = useState(false);
  const [currentStatusTab, setCurrentStatusTab] = useState<TabStatus>('pending');
  const [currentCategory, setCurrentCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [boughtIds, setBoughtIds] = useState<Set<string>>(new Set());
  const [discardedIds, setDiscardedIds] = useState<Set<string>>(new Set());

  // Modal de detalle
  const [activeModalProduct, setActiveModalProduct] = useState<ProductItem | null>(null);
  const [activeThumbIdx, setActiveThumbIdx] = useState<number>(0);

  // Toast para deshacer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<LastAction | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Carga de LocalStorage
  useEffect(() => {
    setMounted(true);
    try {
      const rawBought = localStorage.getItem(STORAGE_KEY_BOUGHT);
      if (rawBought) setBoughtIds(new Set(JSON.parse(rawBought)));

      const rawDiscarded = localStorage.getItem(STORAGE_KEY_DISCARDED);
      if (rawDiscarded) setDiscardedIds(new Set(JSON.parse(rawDiscarded)));
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Guardado en LocalStorage
  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem(STORAGE_KEY_BOUGHT, JSON.stringify([...boughtIds]));
        localStorage.setItem(STORAGE_KEY_DISCARDED, JSON.stringify([...discardedIds]));
      } catch (e) {
        console.error(e);
      }
    }
  }, [boughtIds, discardedIds, mounted]);

  // Pools de productos
  const pendingProducts = useMemo(() => {
    return PRODUCTS.filter((p) => !boughtIds.has(p.id) && !discardedIds.has(p.id));
  }, [boughtIds, discardedIds]);

  const boughtProducts = useMemo(() => {
    return PRODUCTS.filter((p) => boughtIds.has(p.id));
  }, [boughtIds]);

  const discardedProducts = useMemo(() => {
    return PRODUCTS.filter((p) => discardedIds.has(p.id));
  }, [discardedIds]);

  const basePool = useMemo(() => {
    if (currentStatusTab === 'pending') return pendingProducts;
    if (currentStatusTab === 'bought') return boughtProducts;
    return discardedProducts;
  }, [currentStatusTab, pendingProducts, boughtProducts, discardedProducts]);

  const visibleProducts = useMemo(() => {
    return basePool.filter((item) => {
      const matchesCat =
        currentCategory === 'Todos' ||
        item.category.toLowerCase() === currentCategory.toLowerCase();
      return matchesCat && matchesSearch(item, searchQuery);
    });
  }, [basePool, currentCategory, searchQuery]);

  // Cambiar estado de un producto (Chulear / Descartar / Restaurar)
  const setProductState = (productId: string, targetState: 'pending' | 'bought' | 'discarded') => {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return;

    const prevBought = boughtIds.has(productId);
    const prevDiscarded = discardedIds.has(productId);

    setLastAction({
      id: productId,
      prevBought,
      prevDiscarded,
      name: product.name,
    });

    setBoughtIds((prev) => {
      const next = new Set(prev);
      next.delete(productId);
      if (targetState === 'bought') next.add(productId);
      return next;
    });

    setDiscardedIds((prev) => {
      const next = new Set(prev);
      next.delete(productId);
      if (targetState === 'discarded') next.add(productId);
      return next;
    });

    if (targetState === 'bought') {
      triggerToast(`Comprado: ${product.name}`);
    } else if (targetState === 'discarded') {
      triggerToast(`Descartado: ${product.name}`);
    } else {
      setToastMsg(null);
    }

    if (activeModalProduct?.id === productId) {
      setActiveModalProduct(null);
    }
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4000);
  };

  const handleUndo = () => {
    if (!lastAction) return;
    const { id, prevBought, prevDiscarded } = lastAction;

    setBoughtIds((prev) => {
      const next = new Set(prev);
      if (prevBought) next.add(id);
      else next.delete(id);
      return next;
    });

    setDiscardedIds((prev) => {
      const next = new Set(prev);
      if (prevDiscarded) next.add(id);
      else next.delete(id);
      return next;
    });

    setToastMsg(null);
    setLastAction(null);
  };

  const resetAllCurrentTab = () => {
    if (currentStatusTab === 'bought') {
      setBoughtIds(new Set());
    } else if (currentStatusTab === 'discarded') {
      setDiscardedIds(new Set());
    }
  };

  // Carrusel del modal
  const modalGallery = useMemo(() => {
    if (!activeModalProduct) return [];
    return activeModalProduct.images && activeModalProduct.images.length > 0
      ? activeModalProduct.images
      : [activeModalProduct.image];
  }, [activeModalProduct]);

  // Eliminamos el guard if (!mounted) return null para que renderice instantáneamente


  return (
    <div className="minimal-page">
      {/* CABECERA ULTRA LIMPIA */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="title-group">
            <img 
              src="/logo.jpeg" 
              alt="Diletoo" 
              style={{ width: '28px', height: '28px', borderRadius: '999px', objectFit: 'cover', border: '1px solid var(--border)' }} 
            />
            <h1 className="page-title">Diletoo</h1>
            <span className="subtle-count" id="items-counter">{basePool.length}</span>
          </div>

          <div className="top-controls">
            {/* Selector discreto Pendientes / Listos / Descartados */}
            <div className="segmented-switch" role="tablist">
              <button
                type="button"
                id="tab-pending"
                onClick={() => setCurrentStatusTab('pending')}
                className={`seg-btn ${currentStatusTab === 'pending' ? 'active' : ''}`}
                role="tab"
                aria-selected={currentStatusTab === 'pending'}
              >
                Pendientes
              </button>
              <button
                type="button"
                id="tab-bought"
                onClick={() => setCurrentStatusTab('bought')}
                className={`seg-btn ${currentStatusTab === 'bought' ? 'active' : ''}`}
                role="tab"
                aria-selected={currentStatusTab === 'bought'}
              >
                Listos {boughtProducts.length > 0 && <span id="bought-dot" class="seg-num">{boughtProducts.length}</span>}
              </button>
              <button
                type="button"
                id="tab-discarded"
                onClick={() => setCurrentStatusTab('discarded')}
                className={`seg-btn ${currentStatusTab === 'discarded' ? 'active' : ''}`}
                role="tab"
                aria-selected={currentStatusTab === 'discarded'}
              >
                Descartados {discardedProducts.length > 0 && <span id="discarded-dot" class="seg-num">{discardedProducts.length}</span>}
              </button>
            </div>
          </div>
        </div>

        {/* BUSCADOR SUAVE Y CATEGORÍAS */}
        <div className="filter-bar">
          <div className="search-box">
            <svg className="search-svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="search"
              id="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="minimal-search"
              placeholder="Buscar..."
              autoComplete="off"
            />
            {searchQuery && (
              <button 
                type="button" 
                id="clear-search-btn" 
                onClick={() => setSearchQuery('')}
                className="clear-btn" 
                aria-label="Limpiar"
              >
                ✕
              </button>
            )}
          </div>

          <nav className="pills-nav" id="category-strip" aria-label="Categorías">
            {CATEGORIES.map((cat) => {
              const isActive = currentCategory === cat.id;
              const label = formatCategoryName(cat.label);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCurrentCategory(cat.id)}
                  className={`cat-pill ${isActive ? 'active' : ''}`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* GALERÍA LIMPIA */}
      <main className="content-area">
        {currentStatusTab === 'bought' && boughtProducts.length > 0 && (
          <div id="status-header-bar" className="bought-header-bar">
            <span id="status-header-label">Productos que ya compraste</span>
            <button type="button" onClick={resetAllCurrentTab} className="text-btn">
              Desmarcar todos
            </button>
          </div>
        )}

        {currentStatusTab === 'discarded' && discardedProducts.length > 0 && (
          <div id="status-header-bar" className="bought-header-bar">
            <span id="status-header-label">Productos que descartaste al probarlos</span>
            <button type="button" onClick={resetAllCurrentTab} className="text-btn">
              Restaurar todos
            </button>
          </div>
        )}

        {visibleProducts.length > 0 ? (
          <section id="product-grid" className="minimal-grid" aria-live="polite">
            {visibleProducts.map((product) => {
              const isBought = boughtIds.has(product.id);
              const isDiscarded = discardedIds.has(product.id);
              const priceFormatted = formatCOP(product.estimatedPrice);
              const details = [product.spec, product.colorway].filter(Boolean).join(' · ');
              const fitClass = product.imageFit === 'contain' ? 'fit-contain' : '';
              const gallery = product.images && product.images.length > 0 ? product.images : [product.image];
              const hasMultiple = gallery.length > 1;

              const circleClass = isBought
                ? 'checked'
                : isDiscarded
                ? 'discarded-badge'
                : '';

              return (
                <article 
                  key={product.id}
                  className={`item-card ${isBought ? 'is-bought' : ''} ${isDiscarded ? 'is-discarded' : ''}`}
                  data-id={product.id}
                >
                  <div 
                    className={`item-photo-wrap ${fitClass}`}
                    onClick={() => {
                      setActiveModalProduct(product);
                      setActiveThumbIdx(0);
                    }}
                  >
                    <div className="item-carousel" data-card-carousel>
                      {gallery.map((src, idx) => (
                        <div key={idx} className="item-slide">
                          <img
                            src={src}
                            alt={`${product.name} - foto ${idx + 1}`}
                            loading="lazy"
                            className="item-photo"
                          />
                        </div>
                      ))}
                    </div>

                    {hasMultiple && (
                      <div className="card-dots" aria-hidden="true">
                        {gallery.map((_, i) => (
                          <span key={i} className={`card-dot ${i === 0 ? 'active' : ''}`}></span>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      className={`check-circle ${circleClass}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isBought || isDiscarded) {
                          setProductState(product.id, 'pending');
                        } else {
                          setProductState(product.id, 'bought');
                        }
                      }}
                      aria-label={isBought || isDiscarded ? 'Devolver a pendientes' : 'Marcar como comprado'}
                    >
                      {isDiscarded ? (
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                          <line x1="18" y1="6" x2="6" y2="18"></line>
                          <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                      )}
                    </button>
                  </div>

                  <div 
                    className="item-info"
                    onClick={() => {
                      setActiveModalProduct(product);
                      setActiveThumbIdx(0);
                    }}
                  >
                    <h2 className="item-name">{product.name}</h2>
                    {details && <p className="item-meta">{details}</p>}
                    {priceFormatted && <p className="item-price">{priceFormatted}</p>}
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <section id="empty-state" className="minimal-empty">
            <p className="empty-title">
              {currentStatusTab === 'pending'
                ? searchQuery.trim() ? 'Sin resultados' : 'Todo listo por aquí'
                : currentStatusTab === 'bought'
                ? 'Aún no has marcado compras'
                : 'No tienes productos descartados'}
            </p>
            <p className="empty-sub">
              {currentStatusTab === 'pending'
                ? searchQuery.trim() ? 'Intenta buscar con otra palabra.' : 'No tienes productos pendientes en esta categoría.'
                : currentStatusTab === 'bought'
                ? 'Toca el círculo ✓ en cualquier producto cuando ya lo hayas comprado.'
                : 'Si pruebas un perfume o zapato en el centro y no te convence, abre su detalle y dale a "Descartar".'}
            </p>
            {currentStatusTab !== 'pending' && (
              <button 
                type="button" 
                onClick={() => setCurrentStatusTab('pending')}
                className="pill-outline-btn"
              >
                Ver pendientes
              </button>
            )}
          </section>
        )}
      </main>

      {/* AVISO DISCRETO PARA DESHACER */}
      {toastMsg && (
        <div id="undo-toast" className="minimal-toast" role="status">
          <span id="toast-msg">{toastMsg}</span>
          <button type="button" onClick={handleUndo} className="toast-undo">
            Deshacer
          </button>
        </div>
      )}

      {/* DETALLE DEL PRODUCTO (Hoja limpia al tocar un producto) */}
      {activeModalProduct && (
        <div 
          id="detail-modal" 
          className="backdrop" 
          onClick={() => setActiveModalProduct(null)}
        >
          <div 
            className="sheet" 
            role="dialog" 
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div 
              className="sheet-drag" 
              onClick={() => setActiveModalProduct(null)}
            >
              <span></span>
            </div>

            <div className="sheet-media">
              <div className="sheet-carousel">
                <div className={`sheet-slide ${activeModalProduct.imageFit === 'contain' ? 'fit-contain' : ''}`}>
                  <img 
                    src={modalGallery[activeThumbIdx] || activeModalProduct.image} 
                    alt={activeModalProduct.name} 
                  />
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setActiveModalProduct(null)}
                className="sheet-close-circle" 
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            {modalGallery.length > 1 && (
              <div className="sheet-thumbs">
                {modalGallery.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveThumbIdx(idx)}
                    className={`thumb-btn ${idx === activeThumbIdx ? 'active' : ''}`}
                  >
                    <img src={src} alt={`Miniatura ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}

            <div className="sheet-body">
              <div className="sheet-head">
                <div>
                  <p className="sheet-cat">{activeModalProduct.category}</p>
                  <h2 className="sheet-name">{activeModalProduct.name}</h2>
                </div>
                <p className="sheet-price">{formatCOP(activeModalProduct.estimatedPrice)}</p>
              </div>

              <div className="sheet-meta-list">
                {activeModalProduct.spec && (
                  <div className="meta-row">
                    <span>Referencia / Detalle</span>
                    <strong>{activeModalProduct.spec}</strong>
                  </div>
                )}
                {activeModalProduct.colorway && (
                  <div className="meta-row">
                    <span>Notas / Color</span>
                    <strong>{activeModalProduct.colorway}</strong>
                  </div>
                )}
                {activeModalProduct.storeHint && (
                  <div className="meta-row">
                    <span>Dónde mirar</span>
                    <strong>{activeModalProduct.storeHint}</strong>
                  </div>
                )}
              </div>

              {activeModalProduct.notes && (
                <div className="sheet-note-box">
                  <p>{activeModalProduct.notes}</p>
                </div>
              )}

              {/* ACCIONES EN EL DETALLE */}
              {boughtIds.has(activeModalProduct.id) || discardedIds.has(activeModalProduct.id) ? (
                <button
                  type="button"
                  onClick={() => setProductState(activeModalProduct.id, 'pending')}
                  className="secondary-action-btn"
                >
                  ↩ Devolver a pendientes
                </button>
              ) : (
                <div className="sheet-action-row">
                  <button
                    type="button"
                    onClick={() => setProductState(activeModalProduct.id, 'discarded')}
                    className="discard-action-btn"
                  >
                    ✕ Descartar
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductState(activeModalProduct.id, 'bought')}
                    className="primary-action-btn"
                  >
                    ✓ Comprado
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
