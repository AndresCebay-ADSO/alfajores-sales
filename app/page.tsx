'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  PRODUCTS,
  CATEGORIES,
  COSTO_CAJA_TOTAL,
  UNIDADES_TOTALES_CAJA,
  PRECIO_UNITARIO,
  PRECIO_PROMO,
  PRECIO_COMBO_3,
  ProductItem,
} from '@/lib/products';
import {
  PaymentMethod,
  SalePricingMode,
  MainTab,
  Transaction,
  TransactionItem,
} from '@/types';

type HistoryFilter = 'todos' | PaymentMethod;

const STORAGE_KEY_STOCK = 'diletoo_stock_v3';
const STORAGE_KEY_TRANSACTIONS = 'diletoo_transactions_v3';

function formatCOP(value?: number): string {
  if (value === undefined || value === null || isNaN(value)) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCategoryName(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export default function DiletooSalesPage() {
  const [mounted, setMounted] = useState(false);
  const [currentTab, setCurrentTab] = useState<MainTab>('vitrina');
  const [currentCategory, setCurrentCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isPromoMode, setIsPromoMode] = useState<boolean>(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('todos');
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  // Stock inicial de 10 unidades por sabor (30 total)
  const [stock, setStock] = useState<Record<string, number>>(() => {
    return PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {});
  });

  // Historial de transacciones
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Modal de detalle de producto
  const [activeModalProduct, setActiveModalProduct] = useState<ProductItem | null>(null);
  const [activeThumbIdx, setActiveThumbIdx] = useState<number>(0);

  // Modal de Combo 3 x $10.000
  const [isComboModalOpen, setIsComboModalOpen] = useState<boolean>(false);
  const [comboSelection, setComboSelection] = useState<Record<string, number>>({});

  // Toast para deshacer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastTxId, setLastTxId] = useState<string | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Carga de LocalStorage
  useEffect(() => {
    setMounted(true);
    try {
      const savedStock = localStorage.getItem(STORAGE_KEY_STOCK);
      const savedTx = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
      if (savedStock) setStock(JSON.parse(savedStock));
      if (savedTx) setTransactions(JSON.parse(savedTx));
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Guardado en LocalStorage
  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem(STORAGE_KEY_STOCK, JSON.stringify(stock));
        localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
      } catch (e) {
        console.error(e);
      }
    }
  }, [stock, transactions, mounted]);

  // Cantidad de unidades de una transacción (1 individual o 3 en combo)
  const getTxUnits = (tx: Transaction): number => {
    if (tx.items && tx.items.length > 0) {
      return tx.items.reduce((acc, item) => acc + item.quantity, 0);
    }
    return 1;
  };

  // Cálculos contables
  const totalEfectivo = useMemo(() => {
    return transactions
      .filter((t) => t.method === 'efectivo')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const totalNequi = useMemo(() => {
    return transactions
      .filter((t) => t.method === 'nequi')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const countEfectivo = useMemo(() => {
    return transactions.filter((t) => t.method === 'efectivo').length;
  }, [transactions]);

  const countNequi = useMemo(() => {
    return transactions.filter((t) => t.method === 'nequi').length;
  }, [transactions]);

  const totalRecaudado = totalEfectivo + totalNequi;

  const unidadesVendidas = useMemo(() => {
    return transactions
      .filter((t) => t.method !== 'consumido')
      .reduce((sum, t) => sum + getTxUnits(t), 0);
  }, [transactions]);

  const unidadesConsumidas = useMemo(() => {
    return transactions
      .filter((t) => t.method === 'consumido')
      .reduce((sum, t) => sum + getTxUnits(t), 0);
  }, [transactions]);

  const totalStockDisponible = useMemo(() => {
    return Object.values(stock).reduce((sum, val) => sum + val, 0);
  }, [stock]);

  // Métricas de Inversión y Ganancia
  const porcentajeRecuperado = useMemo(() => {
    return Math.min(100, Math.round((totalRecaudado / COSTO_CAJA_TOTAL) * 100));
  }, [totalRecaudado]);

  const balanceInversion = totalRecaudado - COSTO_CAJA_TOTAL;
  const inversionRecuperada = balanceInversion >= 0;
  const faltanteInversion = Math.max(0, COSTO_CAJA_TOTAL - totalRecaudado);
  const unidadesParaEquilibrio = Math.ceil(faltanteInversion / PRECIO_UNITARIO);
  const valorStockRestante = totalStockDisponible * PRECIO_UNITARIO;
  const gananciaProyectadaTotal = totalRecaudado + valorStockRestante - COSTO_CAJA_TOTAL;

  // Estadísticas por sabor
  const statsByProduct = useMemo(() => {
    const map: Record<string, { sold: number; consumed: number; revenue: number }> = {};
    PRODUCTS.forEach((p) => {
      map[p.id] = { sold: 0, consumed: 0, revenue: 0 };
    });

    transactions.forEach((tx) => {
      if (tx.items && tx.items.length > 0) {
        const totalUnitsInTx = tx.items.reduce((s, i) => s + i.quantity, 0) || 1;
        tx.items.forEach((item) => {
          if (!map[item.productId]) {
            map[item.productId] = { sold: 0, consumed: 0, revenue: 0 };
          }
          if (tx.method === 'consumido') {
            map[item.productId].consumed += item.quantity;
          } else {
            map[item.productId].sold += item.quantity;
            map[item.productId].revenue += Math.round((tx.amount * item.quantity) / totalUnitsInTx);
          }
        });
      } else if (map[tx.productId]) {
        if (tx.method === 'consumido') {
          map[tx.productId].consumed += 1;
        } else {
          map[tx.productId].sold += 1;
          map[tx.productId].revenue += tx.amount;
        }
      }
    });

    return map;
  }, [transactions]);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4500);
  };

  // Registrar transacción individual
  const handleRegister = (product: ProductItem, method: PaymentMethod) => {
    const available = stock[product.id] ?? 0;
    if (available <= 0) {
      alert(`El sabor ${product.name} se encuentra agotado.`);
      return;
    }

    const activeUnitPrice = isPromoMode ? product.promoPrice : product.price;
    const amount = method === 'consumido' ? 0 : activeUnitPrice;
    const pricingMode: SalePricingMode =
      method === 'consumido' ? 'normal' : isPromoMode ? 'promo' : 'normal';

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      amount,
      method,
      timestamp: Date.now(),
      pricingMode,
      items: [
        {
          productId: product.id,
          productName: product.name,
          quantity: 1,
        },
      ],
    };

    setStock((prev) => ({
      ...prev,
      [product.id]: Math.max(0, (prev[product.id] ?? 0) - 1),
    }));

    setTransactions((prev) => [...prev, newTx]);
    setLastTxId(newTx.id);

    const methodDesc =
      method === 'efectivo'
        ? `en efectivo (${formatCOP(amount)})`
        : method === 'nequi'
        ? `por Nequi (${formatCOP(amount)})`
        : 'como consumo interno';
    triggerToast(`${product.name} registrado ${methodDesc}`);

    if (activeModalProduct) {
      setActiveModalProduct(null);
    }
  };

  // Lógica para Combo 3 x $10.000
  const totalSelectedInCombo = useMemo(() => {
    return Object.values(comboSelection).reduce((acc, val) => acc + val, 0);
  }, [comboSelection]);

  const handleOpenComboModal = () => {
    setComboSelection({});
    setIsComboModalOpen(true);
  };

  const handleAdjustComboQty = (product: ProductItem, delta: number) => {
    const currentQty = comboSelection[product.id] || 0;
    const available = stock[product.id] ?? 0;
    const nextQty = currentQty + delta;

    if (nextQty < 0) return;
    if (delta > 0 && totalSelectedInCombo >= 3) return;
    if (nextQty > available) return;

    setComboSelection((prev) => ({
      ...prev,
      [product.id]: nextQty,
    }));
  };

  const handleRegisterCombo = (method: 'efectivo' | 'nequi') => {
    if (totalSelectedInCombo !== 3) return;

    const items: TransactionItem[] = [];
    PRODUCTS.forEach((p) => {
      const qty = comboSelection[p.id] || 0;
      if (qty > 0) {
        items.push({
          productId: p.id,
          productName: p.name,
          quantity: qty,
        });
      }
    });

    const summaryNames = items
      .map((i) => `${i.quantity}x ${i.productName.split(' ')[0]}`)
      .join(' + ');

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      productId: 'combo-3',
      productName: `Combo 3x$10.000 (${summaryNames})`,
      amount: PRECIO_COMBO_3,
      method,
      timestamp: Date.now(),
      pricingMode: 'combo',
      items,
    };

    setStock((prev) => {
      const updated = { ...prev };
      items.forEach((item) => {
        updated[item.productId] = Math.max(0, (updated[item.productId] ?? 0) - item.quantity);
      });
      return updated;
    });

    setTransactions((prev) => [...prev, newTx]);
    setLastTxId(newTx.id);
    setIsComboModalOpen(false);
    setComboSelection({});

    triggerToast(
      `Combo 3x$10.000 registrado ${method === 'efectivo' ? 'en efectivo' : 'por Nequi'}`
    );
  };

  // Ajuste manual de stock desde Caja
  const handleManualStockChange = (productId: string, delta: number) => {
    setStock((prev) => {
      const current = prev[productId] ?? 0;
      const next = Math.max(0, current + delta);
      return {
        ...prev,
        [productId]: next,
      };
    });
  };

  // Deshacer / Anular transacción
  const handleUndo = (txIdToUndo?: string) => {
    const idToRevert = txIdToUndo || lastTxId;
    if (!idToRevert) return;

    const tx = transactions.find((t) => t.id === idToRevert);
    if (!tx) return;

    setStock((prev) => {
      const updated = { ...prev };
      if (tx.items && tx.items.length > 0) {
        tx.items.forEach((item) => {
          updated[item.productId] = (updated[item.productId] || 0) + item.quantity;
        });
      } else {
        updated[tx.productId] = (updated[tx.productId] || 0) + 1;
      }
      return updated;
    });

    setTransactions((prev) => prev.filter((t) => t.id !== idToRevert));
    setToastMsg(null);
    setLastTxId(null);
  };

  const handleResetInitial = () => {
    if (window.confirm('¿Restaurar inventario a 10 unidades por sabor y reiniciar caja?')) {
      setStock(PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {}));
      setTransactions([]);
      setToastMsg(null);
    }
  };

  const buildReportText = () => {
    const breakdownStock = PRODUCTS.map((p) => {
      const st = statsByProduct[p.id] || { sold: 0, consumed: 0, revenue: 0 };
      return `• ${p.name}: ${stock[p.id] ?? 0} disp. (${st.sold} vendidos)`;
    }).join('\n');

    const estadoInversion = inversionRecuperada
      ? `Ganancia neta: +${formatCOP(balanceInversion)}`
      : `Por recuperar de inversión (${formatCOP(COSTO_CAJA_TOTAL)}): ${formatCOP(faltanteInversion)}`;

    return (
      `🍪 *Reporte de Ventas Diletoo*\n\n` +
      `💵 Efectivo en caja: ${formatCOP(totalEfectivo)}\n` +
      `📱 Nequi: ${formatCOP(totalNequi)}\n` +
      `💰 *Total recaudado: ${formatCOP(totalRecaudado)}*\n` +
      `📈 ${estadoInversion}\n\n` +
      `📦 Unidades vendidas: ${unidadesVendidas}\n` +
      `🎁 Consumo interno: ${unidadesConsumidas}\n\n` +
      `*Inventario disponible (${totalStockDisponible} de ${UNIDADES_TOTALES_CAJA}):*\n${breakdownStock}`
    );
  };

  const handleWhatsApp = () => {
    const msg = buildReportText();
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportText());
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const filteredProducts = useMemo(() => {
    return PRODUCTS.filter((p) => {
      const matchesCat =
        currentCategory === 'Todos' ||
        p.category.toLowerCase() === currentCategory.toLowerCase();
      const cleanSearch = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !cleanSearch ||
        p.name.toLowerCase().includes(cleanSearch) ||
        p.notes.toLowerCase().includes(cleanSearch) ||
        p.tags.some((t) => t.includes(cleanSearch));
      return matchesCat && matchesSearch;
    });
  }, [currentCategory, searchQuery]);

  const filteredTransactions = useMemo(() => {
    const list = transactions.slice().reverse();
    if (historyFilter === 'todos') return list;
    return list.filter((tx) => tx.method === historyFilter);
  }, [transactions, historyFilter]);

  const filteredHistoryTotal = useMemo(() => {
    return filteredTransactions.reduce((acc, tx) => acc + tx.amount, 0);
  }, [filteredTransactions]);

  return (
    <div className="minimal-page">
      {/* CABECERA ULTRA LIMPIA */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="title-group">
            <img
              src="/logo.jpeg"
              alt="Diletoo"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                objectFit: 'cover',
                border: '1px solid var(--border)',
              }}
            />
            <h1 className="page-title">Diletoo</h1>
            <span className="subtle-count" id="items-counter">
              {totalStockDisponible} disponibles
            </span>
          </div>

          <div className="top-controls flex items-center gap-2">
            {/* Resumen discreto en desktop */}
            <div className="hidden sm:flex items-center gap-3 text-xs text-neutral-500 font-medium mr-2">
              <span>
                Efectivo:{' '}
                <strong className="text-neutral-900 font-semibold">
                  {formatCOP(totalEfectivo)}
                </strong>
              </span>
              <span className="text-neutral-300">·</span>
              <span>
                Nequi:{' '}
                <strong className="text-neutral-900 font-semibold">
                  {formatCOP(totalNequi)}
                </strong>
              </span>
            </div>

            {/* Selector Segmentado: Vitrina / Caja / Historial */}
            <div className="segmented-switch" role="tablist">
              <button
                type="button"
                onClick={() => setCurrentTab('vitrina')}
                className={`seg-btn ${currentTab === 'vitrina' ? 'active' : ''}`}
                role="tab"
              >
                Vitrina
              </button>
              <button
                type="button"
                onClick={() => setCurrentTab('caja')}
                className={`seg-btn ${currentTab === 'caja' ? 'active' : ''}`}
                role="tab"
              >
                Caja <span className="seg-num">{formatCOP(totalRecaudado)}</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentTab('historial')}
                className={`seg-btn ${currentTab === 'historial' ? 'active' : ''}`}
                role="tab"
              >
                Historial <span className="seg-num">{transactions.length}</span>
              </button>
            </div>
          </div>
        </div>

        {/* BUSCADOR Y PASTILLAS DE CATEGORÍA (Solo en Vitrina) */}
        {currentTab === 'vitrina' && (
          <div className="filter-bar">
            <div className="search-box">
              <svg
                className="search-svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="search"
                id="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="minimal-search"
                placeholder="Buscar sabor..."
                autoComplete="off"
              />
              {searchQuery && (
                <button
                  type="button"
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
        )}
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="content-area">
        {/* PESTAÑA 1: VITRINA */}
        {currentTab === 'vitrina' && (
          <>
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
              <div>
                <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
                  Punto de Venta · Seriautos La 29
                </p>
                <p className="text-sm text-neutral-600 mt-0.5">
                  Registra ventas al instante en efectivo, Nequi o combos
                </p>
                {/* Subresumen en móvil */}
                <div className="flex sm:hidden items-center gap-3 text-xs text-neutral-500 font-medium mt-2">
                  <span>
                    Efectivo:{' '}
                    <strong className="text-neutral-900">{formatCOP(totalEfectivo)}</strong>
                  </span>
                  <span className="text-neutral-300">·</span>
                  <span>
                    Nequi: <strong className="text-neutral-900">{formatCOP(totalNequi)}</strong>
                  </span>
                </div>
              </div>

              {/* Controles de Tarifa (Normal / Promo) y Combo 3x$10.000 */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center bg-neutral-100 p-1 rounded-lg border border-neutral-200 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsPromoMode(false)}
                    className={`px-2.5 py-1.5 rounded-md font-medium transition-all ${
                      !isPromoMode
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-800'
                    }`}
                  >
                    Normal {formatCOP(PRECIO_UNITARIO)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPromoMode(true)}
                    className={`px-2.5 py-1.5 rounded-md font-medium transition-all ${
                      isPromoMode
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-800'
                    }`}
                  >
                    Promo {formatCOP(PRECIO_PROMO)}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={totalStockDisponible < 3}
                  onClick={handleOpenComboModal}
                  className="h-8 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-400 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors shadow-sm"
                >
                  <span>🍪 Combo 3 × {formatCOP(PRECIO_COMBO_3)}</span>
                </button>
              </div>
            </div>

            {/* Grid Minimalista */}
            {filteredProducts.length === 0 ? (
              <div className="minimal-empty border border-dashed border-neutral-200 rounded-2xl">
                <p className="empty-title">No encontramos ese sabor</p>
                <p className="empty-sub">
                  Intenta limpiar el filtro de búsqueda o cambiar de categoría.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentCategory('Todos');
                  }}
                  className="pill-outline-btn"
                >
                  Ver todos los sabores
                </button>
              </div>
            ) : (
              <section id="product-grid" className="minimal-grid">
                {filteredProducts.map((product) => {
                  const available = stock[product.id] ?? 0;
                  const isOut = available <= 0;
                  const isLow = available > 0 && available <= 3;
                  const gallery =
                    product.images && product.images.length > 0
                      ? product.images
                      : [product.image];
                  const hasMultiple = gallery.length > 1;
                  const displayPrice = isPromoMode ? product.promoPrice : product.price;

                  return (
                    <article key={product.id} className="item-card">
                      {/* Foto con modal */}
                      <div
                        className="item-photo-wrap"
                        onClick={() => {
                          setActiveModalProduct(product);
                          setActiveThumbIdx(0);
                        }}
                        title="Ver detalles"
                      >
                        <div className="item-carousel">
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
                              <span
                                key={i}
                                className={`card-dot ${i === 0 ? 'active' : ''}`}
                              ></span>
                            ))}
                          </div>
                        )}

                        <span
                          className={`stock-badge-live ${
                            isOut
                              ? '!text-red-700 !border-red-200 !bg-red-50/95'
                              : isLow
                              ? '!text-amber-800 !border-amber-200 !bg-amber-50/95'
                              : ''
                          }`}
                        >
                          {isOut
                            ? 'Agotado'
                            : isLow
                            ? `¡Últimos ${available}!`
                            : `${available} disponibles`}
                        </span>
                      </div>

                      {/* Metadata */}
                      <div
                        className="item-info"
                        onClick={() => {
                          setActiveModalProduct(product);
                          setActiveThumbIdx(0);
                        }}
                      >
                        <h2 className="item-name">{product.name}</h2>
                        <p className="item-meta">{product.notes}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="item-price">{formatCOP(displayPrice)}</p>
                          {isPromoMode && (
                            <>
                              <span className="text-xs text-neutral-400 line-through">
                                {formatCOP(product.price)}
                              </span>
                              <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                Promo
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Acciones de venta */}
                      <div className="card-action-grid">
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => handleRegister(product, 'efectivo')}
                          className="btn-pay-cash"
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0"
                            aria-hidden="true"
                          >
                            <rect width="20" height="12" x="2" y="6" rx="2" />
                            <circle cx="12" cy="12" r="2" />
                            <path d="M6 12h.01M18 12h.01" />
                          </svg>
                          <span>Efectivo</span>
                        </button>
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => handleRegister(product, 'nequi')}
                          className="btn-pay-nequi"
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0"
                            aria-hidden="true"
                          >
                            <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                            <path d="M12 18h.01" />
                          </svg>
                          <span>Nequi</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'consumido')}
                        className="btn-consume-subtle"
                      >
                        Consumo interno
                      </button>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}

        {/* PESTAÑA 2: CUADRE DE CAJA */}
        {currentTab === 'caja' && (
          <section className="max-w-2xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-neutral-900 tracking-tight">
                  Cuadre de Caja e Inventario
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Control de ingresos, retorno de inversión ({formatCOP(COSTO_CAJA_TOTAL)}) y stock por sabor.
                </p>
              </div>
              <span className="inline-flex items-center self-start sm:self-auto px-2.5 py-1 rounded-full text-xs font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
                Caja de {UNIDADES_TOTALES_CAJA} unidades
              </span>
            </div>

            {/* Strip de métricas de dinero */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 block">
                  Efectivo
                </span>
                <span className="text-2xl font-bold text-neutral-900 mt-1 block">
                  {formatCOP(totalEfectivo)}
                </span>
                <span className="text-[11px] text-neutral-400 mt-0.5 block">
                  En caja física · {countEfectivo} {countEfectivo === 1 ? 'venta' : 'ventas'}
                </span>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 block">
                  Nequi
                </span>
                <span className="text-2xl font-bold text-neutral-900 mt-1 block">
                  {formatCOP(totalNequi)}
                </span>
                <span className="text-[11px] text-neutral-400 mt-0.5 block">
                  Transferencias · {countNequi} {countNequi === 1 ? 'venta' : 'ventas'}
                </span>
              </div>

              <div className="bg-neutral-900 text-white rounded-xl p-4 shadow-sm">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-400 block">
                  Total Recaudado
                </span>
                <span className="text-2xl font-bold text-white mt-1 block">
                  {formatCOP(totalRecaudado)}
                </span>
                <span className="text-[11px] text-neutral-400 mt-0.5 block">
                  {unidadesVendidas} alfajores vendidos
                </span>
              </div>
            </div>

            {/* Tarjeta de Retorno de Inversión y Ganancia */}
            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-neutral-900 block">
                    Retorno de Inversión (Costo caja: {formatCOP(COSTO_CAJA_TOTAL)})
                  </span>
                  <span className="text-xs text-neutral-500">
                    {inversionRecuperada
                      ? '¡Inversión recuperada al 100%! Todo ingreso adicional es ganancia neta.'
                      : `Faltan ${formatCOP(faltanteInversion)} (~${unidadesParaEquilibrio} alfajores de ${formatCOP(PRECIO_UNITARIO)}) para librar la caja.`}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    inversionRecuperada
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}
                >
                  {porcentajeRecuperado}%
                </span>
              </div>

              {/* Barra de progreso */}
              <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    inversionRecuperada ? 'bg-emerald-600' : 'bg-neutral-900'
                  }`}
                  style={{ width: `${porcentajeRecuperado}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-neutral-100 text-xs">
                <div>
                  <span className="text-neutral-500 block">Balance actual</span>
                  <strong
                    className={`font-semibold text-sm ${
                      inversionRecuperada ? 'text-emerald-700' : 'text-neutral-900'
                    }`}
                  >
                    {inversionRecuperada
                      ? `+${formatCOP(balanceInversion)}`
                      : `-${formatCOP(faltanteInversion)}`}
                  </strong>
                </div>
                <div>
                  <span className="text-neutral-500 block">Stock por vender</span>
                  <strong className="text-neutral-900 font-semibold text-sm">
                    {formatCOP(valorStockRestante)}
                  </strong>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-neutral-500 block">Ganancia proyectada</span>
                  <strong
                    className={`font-semibold text-sm ${
                      gananciaProyectadaTotal >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {gananciaProyectadaTotal >= 0
                      ? `+${formatCOP(gananciaProyectadaTotal)}`
                      : formatCOP(gananciaProyectadaTotal)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Métricas globales de inventario */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-4 text-xs">
              <div>
                <span className="text-neutral-500 block">Inventario inicial</span>
                <strong className="text-neutral-900 font-semibold text-sm">
                  {UNIDADES_TOTALES_CAJA} unidades
                </strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Vendidos</span>
                <strong className="text-neutral-900 font-semibold text-sm">
                  {unidadesVendidas} unidades
                </strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Consumo interno</span>
                <strong className="text-neutral-900 font-semibold text-sm">
                  {unidadesConsumidas} unidades
                </strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Disponibles</span>
                <strong className="text-neutral-900 font-semibold text-sm">
                  {totalStockDisponible} unidades
                </strong>
              </div>
            </div>

            {/* Desglose y ajuste manual por sabor */}
            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Inventario y Ventas por Sabor
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Ajusta las unidades disponibles con los botones (-) y (+) si necesitas corregir stock.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-neutral-100">
                {PRODUCTS.map((product) => {
                  const available = stock[product.id] ?? 0;
                  const pStats = statsByProduct[product.id] || {
                    sold: 0,
                    consumed: 0,
                    revenue: 0,
                  };

                  return (
                    <div
                      key={product.id}
                      className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-neutral-900">
                            {product.name}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {pStats.sold} vendidos ({formatCOP(pStats.revenue)}) ·{' '}
                            {pStats.consumed} consumo
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <span className="text-xs text-neutral-500 sm:hidden">
                          Stock disponible:
                        </span>
                        <div className="inline-flex items-center gap-2 bg-neutral-50 border border-neutral-200 rounded-lg px-2 py-1">
                          <button
                            type="button"
                            onClick={() => handleManualStockChange(product.id, -1)}
                            disabled={available <= 0}
                            className="w-6 h-6 rounded bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 flex items-center justify-center text-sm font-semibold"
                            aria-label={`Disminuir stock de ${product.name}`}
                          >
                            −
                          </button>
                          <span className="w-16 text-center text-xs font-semibold text-neutral-900">
                            {available} disp.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleManualStockChange(product.id, 1)}
                            className="w-6 h-6 rounded bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 flex items-center justify-center text-sm font-semibold"
                            aria-label={`Aumentar stock de ${product.name}`}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Acciones */}
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="w-full h-11 bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Compartir reporte por WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="w-full h-11 bg-white hover:bg-neutral-50 text-neutral-900 border border-neutral-200 font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{copiedReport ? '✓ Reporte copiado' : 'Copiar reporte de texto'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetInitial}
                className="w-full text-center text-xs text-neutral-400 hover:text-red-600 py-1.5 transition-colors cursor-pointer"
              >
                Restaurar inventario inicial (10 por sabor) y reiniciar caja
              </button>
            </div>
          </section>
        )}

        {/* PESTAÑA 3: HISTORIAL */}
        {currentTab === 'historial' && (
          <section className="max-w-2xl mx-auto space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Historial de Movimientos</h2>
                <p className="text-xs text-neutral-500">
                  Registro cronológico con opción de anulación inmediata.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
                <span>{filteredTransactions.length} registros</span>
                <span>·</span>
                <strong className="text-neutral-900">{formatCOP(filteredHistoryTotal)}</strong>
              </div>
            </div>

            {/* Filtros por método de pago */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'efectivo', label: 'Efectivo' },
                  { id: 'nequi', label: 'Nequi' },
                  { id: 'consumido', label: 'Consumo interno' },
                ] as { id: HistoryFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    historyFilter === tab.id
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-neutral-200 rounded-xl">
                <p className="text-sm text-neutral-500">
                  No hay movimientos registrados para este filtro.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTransactions.map((tx) => {
                  const isConsumed = tx.method === 'consumido';
                  const isCash = tx.method === 'efectivo';

                  return (
                    <div
                      key={tx.id}
                      className="bg-white border border-neutral-200 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs shadow-sm"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="font-semibold text-neutral-900 text-sm">
                            {tx.productName}
                          </strong>
                          {tx.pricingMode === 'promo' && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800">
                              Promo
                            </span>
                          )}
                          {tx.pricingMode === 'combo' && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-900 text-white">
                              Combo 3x10k
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-neutral-500 font-medium block">
                          {isConsumed ? 'Consumo interno' : isCash ? 'Efectivo' : 'Nequi'} ·{' '}
                          {new Date(tx.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-sm text-neutral-900">
                          {isConsumed ? '$ 0' : formatCOP(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUndo(tx.id)}
                          className="text-xs text-neutral-400 hover:text-red-600 underline cursor-pointer"
                          title="Anular movimiento y devolver al stock"
                        >
                          Anular
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* TOAST DE CONFIRMACIÓN */}
      {toastMsg && (
        <div id="undo-toast" className="minimal-toast" role="status">
          <span id="toast-msg">{toastMsg}</span>
          <button type="button" onClick={() => handleUndo()} className="toast-undo">
            Deshacer
          </button>
        </div>
      )}

      {/* MODAL / SHEET DE DETALLE DE PRODUCTO */}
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
            <div className="sheet-drag" onClick={() => setActiveModalProduct(null)}>
              <span></span>
            </div>

            <div className="sheet-media">
              <div className="sheet-carousel">
                <div className="sheet-slide">
                  <img
                    src={
                      activeModalProduct.images[activeThumbIdx] || activeModalProduct.image
                    }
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

            {activeModalProduct.images.length > 1 && (
              <div className="sheet-thumbs">
                {activeModalProduct.images.map((src, idx) => (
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
                  <p className="sheet-cat">Diletoo · {activeModalProduct.storeHint}</p>
                  <h2 className="sheet-name">{activeModalProduct.name}</h2>
                </div>
                <div className="text-right">
                  <p className="sheet-price">
                    {formatCOP(
                      isPromoMode ? activeModalProduct.promoPrice : activeModalProduct.price
                    )}
                  </p>
                  {isPromoMode && (
                    <span className="text-xs text-neutral-400 line-through block">
                      {formatCOP(activeModalProduct.price)}
                    </span>
                  )}
                </div>
              </div>

              <div className="sheet-meta-list">
                <div className="meta-row">
                  <span>Disponibles</span>
                  <strong>{stock[activeModalProduct.id] ?? 0} unidades</strong>
                </div>
                <div className="meta-row">
                  <span>Detalle</span>
                  <strong>{activeModalProduct.colorway}</strong>
                </div>
              </div>

              <div className="sheet-note-box">
                <p>{activeModalProduct.notes}</p>
              </div>

              {/* Botones dentro del modal */}
              <div className="space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                    onClick={() => handleRegister(activeModalProduct, 'efectivo')}
                    className="btn-pay-cash"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <rect width="20" height="12" x="2" y="6" rx="2" />
                      <circle cx="12" cy="12" r="2" />
                      <path d="M6 12h.01M18 12h.01" />
                    </svg>
                    <span>Efectivo</span>
                  </button>
                  <button
                    type="button"
                    disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                    onClick={() => handleRegister(activeModalProduct, 'nequi')}
                    className="btn-pay-nequi"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                      <path d="M12 18h.01" />
                    </svg>
                    <span>Nequi</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                  onClick={() => handleRegister(activeModalProduct, 'consumido')}
                  className="btn-consume-subtle"
                >
                  Registrar consumo interno
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA ARMAR COMBO 3 x $10.000 */}
      {isComboModalOpen && (
        <div
          className="backdrop"
          onClick={() => setIsComboModalOpen(false)}
        >
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-drag" onClick={() => setIsComboModalOpen(false)}>
              <span></span>
            </div>

            <div className="sheet-body">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                    Promoción Especial
                  </p>
                  <h2 className="text-lg font-bold text-neutral-900">
                    Armar Combo 3 × {formatCOP(PRECIO_COMBO_3)}
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Elige 3 alfajores combinando los sabores disponibles.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsComboModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center text-xs"
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              {/* Indicador de selección */}
              <div className="flex items-center justify-between bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs">
                <span className="text-neutral-600 font-medium">
                  Alfajores seleccionados:
                </span>
                <span
                  className={`font-bold ${
                    totalSelectedInCombo === 3 ? 'text-emerald-700' : 'text-neutral-900'
                  }`}
                >
                  {totalSelectedInCombo} de 3
                </span>
              </div>

              {/* Lista de sabores para el combo */}
              <div className="divide-y divide-neutral-100 border-t border-b border-neutral-100">
                {PRODUCTS.map((product) => {
                  const available = stock[product.id] ?? 0;
                  const qty = comboSelection[product.id] || 0;
                  const canAdd = totalSelectedInCombo < 3 && qty < available;

                  return (
                    <div
                      key={product.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-neutral-900">
                            {product.name}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {available} disponibles
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => handleAdjustComboQty(product, -1)}
                          className="w-8 h-8 rounded-lg border border-neutral-200 bg-white text-neutral-800 disabled:opacity-35 font-semibold text-sm flex items-center justify-center"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-sm font-bold text-neutral-900">
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={!canAdd}
                          onClick={() => handleAdjustComboQty(product, 1)}
                          className="w-8 h-8 rounded-lg border border-neutral-200 bg-white text-neutral-800 disabled:opacity-35 font-semibold text-sm flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Botones de pago del combo */}
              <div className="space-y-2 pt-1">
                <p className="text-xs text-center text-neutral-500">
                  {totalSelectedInCombo < 3
                    ? `Selecciona ${3 - totalSelectedInCombo} más para habilitar el cobro`
                    : '¡Combo completo! Elige el método de pago:'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={totalSelectedInCombo !== 3}
                    onClick={() => handleRegisterCombo('efectivo')}
                    className="btn-pay-cash"
                  >
                    <span>Efectivo ({formatCOP(PRECIO_COMBO_3)})</span>
                  </button>
                  <button
                    type="button"
                    disabled={totalSelectedInCombo !== 3}
                    onClick={() => handleRegisterCombo('nequi')}
                    className="btn-pay-nequi"
                  >
                    <span>Nequi ({formatCOP(PRECIO_COMBO_3)})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
