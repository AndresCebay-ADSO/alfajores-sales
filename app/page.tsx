'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  PRODUCTS,
  COSTO_CAJA_TOTAL,
  UNIDADES_TOTALES_CAJA,
  PRECIO_UNITARIO,
  PRECIO_PROMO,
  PRECIO_COMBO_3,
  ProductItem,
} from '@/lib/products';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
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

export default function DiletooSalesPage() {
  const [mounted, setMounted] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [currentTab, setCurrentTab] = useState<MainTab>('vitrina');
  const [isPromoMode, setIsPromoMode] = useState<boolean>(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('todos');
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  // Stock inicial de 10 unidades por sabor (30 total)
  const [stock, setStock] = useState<Record<string, number>>(() => {
    return PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {});
  });

  // Historial de transacciones
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Feedback visual instantáneo en el botón presionado
  const [recentActionKey, setRecentActionKey] = useState<string | null>(null);
  const actionFeedbackTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Modal de Combo 3 x $10.000
  const [isComboModalOpen, setIsComboModalOpen] = useState<boolean>(false);
  const [comboSelection, setComboSelection] = useState<Record<string, number>>({});

  // Modal de Por Cobrar (Fiado)
  const [pendingDraft, setPendingDraft] = useState<{
    type: 'single' | 'combo';
    product?: ProductItem;
  } | null>(null);
  const [debtorInput, setDebtorInput] = useState<string>('');

  // Toast para deshacer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastTxId, setLastTxId] = useState<string | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sincronización con Supabase
  const fetchFromSupabase = useCallback(async () => {
    if (!supabase) return;
    try {
      const [{ data: prodData, error: prodErr }, { data: txData, error: txErr }] =
        await Promise.all([
          supabase.from('products').select('id, stock'),
          supabase
            .from('transactions')
            .select('*')
            .order('created_at', { ascending: true }),
        ]);

      if (prodErr || txErr) {
        console.warn('Supabase fetch warning:', prodErr || txErr);
        return;
      }

      setDbConnected(true);

      if (prodData && prodData.length > 0) {
        const nextStock: Record<string, number> = PRODUCTS.reduce(
          (acc, p) => ({ ...acc, [p.id]: p.stockInitial }),
          {}
        );
        prodData.forEach((row: { id: string; stock: number }) => {
          nextStock[row.id] = row.stock;
        });
        setStock(nextStock);
      } else if (prodData && prodData.length === 0) {
        // Sembrar productos iniciales si la tabla está vacía
        await supabase.from('products').upsert(
          PRODUCTS.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            stock: p.stockInitial,
            price: p.price,
            image_url: p.image,
            notes: p.notes,
          }))
        );
      }

      if (txData) {
        const mappedTx: Transaction[] = txData.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          productId: String(row.product_id),
          productName: String(row.product_name),
          amount: Number(row.amount ?? 0),
          method: (row.method as PaymentMethod) || 'efectivo',
          timestamp: row.created_at
            ? new Date(String(row.created_at)).getTime()
            : Date.now(),
          pricingMode: (row.pricing_mode as SalePricingMode) || undefined,
          debtorName: row.debtor_name ? String(row.debtor_name) : undefined,
          items: Array.isArray(row.items)
            ? (row.items as TransactionItem[])
            : undefined,
        }));
        setTransactions(mappedTx);
      }
    } catch (err) {
      console.warn('Error connecting to Supabase:', err);
    }
  }, []);

  // Carga inicial (LocalStorage + Supabase + Realtime)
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

    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      fetchFromSupabase();

      const channel = client
        .channel('diletoo-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'products' },
          () => {
            fetchFromSupabase();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'transactions' },
          () => {
            fetchFromSupabase();
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    }
  }, [fetchFromSupabase]);

  // Guardado de respaldo en LocalStorage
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

  // Helpers para persistir en Supabase sin bloquear la UI
  const persistStockToSupabase = async (productId: string, newStockVal: number) => {
    if (!supabase) return;
    try {
      await supabase
        .from('products')
        .update({ stock: newStockVal, updated_at: new Date().toISOString() })
        .eq('id', productId);
    } catch (e) {
      console.warn('Error updating stock in Supabase:', e);
    }
  };

  const persistTxToSupabase = async (tx: Transaction) => {
    if (!supabase) return;
    try {
      const { error } = await supabase.from('transactions').insert({
        id: tx.id,
        product_id: tx.productId,
        product_name: tx.productName,
        amount: tx.amount,
        method: tx.method,
        pricing_mode: tx.pricingMode || 'normal',
        debtor_name: tx.debtorName || null,
        items: tx.items || null,
        created_at: new Date(tx.timestamp).toISOString(),
      });

      // Fallback por si la tabla en Supabase fue creada con el schema antiguo sin las columnas nuevas
      if (error) {
        const fallbackProductId =
          tx.items && tx.items.length > 0 ? tx.items[0].productId : tx.productId;
        await supabase.from('transactions').insert({
          id: tx.id,
          product_id: fallbackProductId,
          product_name: tx.productName,
          amount: tx.amount,
          method: tx.method === 'pendiente' ? 'efectivo' : tx.method,
          created_at: new Date(tx.timestamp).toISOString(),
        });
      }
    } catch (e) {
      console.warn('Error inserting transaction in Supabase:', e);
    }
  };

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

  const pendingTransactions = useMemo(() => {
    return transactions.filter((t) => t.method === 'pendiente');
  }, [transactions]);

  const totalPendiente = useMemo(() => {
    return pendingTransactions.reduce((sum, t) => sum + t.amount, 0);
  }, [pendingTransactions]);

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

  // Nombres recientes de personas para selección rápida en "Por cobrar"
  const recentDebtorNames = useMemo(() => {
    const names = transactions
      .map((t) => t.debtorName?.trim())
      .filter((n): n is string => Boolean(n));
    return Array.from(new Set(names)).slice(-6);
  }, [transactions]);

  // Métricas de Inversión y Ganancia
  const porcentajeRecuperado = useMemo(() => {
    return Math.min(100, Math.round((totalRecaudado / COSTO_CAJA_TOTAL) * 100));
  }, [totalRecaudado]);

  const balanceInversion = totalRecaudado - COSTO_CAJA_TOTAL;
  const inversionRecuperada = balanceInversion >= 0;
  const faltanteInversion = Math.max(0, COSTO_CAJA_TOTAL - totalRecaudado);
  const unidadesParaEquilibrio = Math.ceil(faltanteInversion / PRECIO_UNITARIO);
  const valorStockRestante = totalStockDisponible * PRECIO_UNITARIO;
  const gananciaProyectadaTotal =
    totalRecaudado + totalPendiente + valorStockRestante - COSTO_CAJA_TOTAL;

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
            if (tx.method !== 'pendiente') {
              map[item.productId].revenue += Math.round(
                (tx.amount * item.quantity) / totalUnitsInTx
              );
            }
          }
        });
      } else if (map[tx.productId]) {
        if (tx.method === 'consumido') {
          map[tx.productId].consumed += 1;
        } else {
          map[tx.productId].sold += 1;
          if (tx.method !== 'pendiente') {
            map[tx.productId].revenue += tx.amount;
          }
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

  const triggerButtonFeedback = (key: string) => {
    setRecentActionKey(key);
    if (actionFeedbackTimerRef.current) clearTimeout(actionFeedbackTimerRef.current);
    actionFeedbackTimerRef.current = setTimeout(() => {
      setRecentActionKey(null);
    }, 1100);
  };

  // Registrar transacción individual
  const handleRegister = (
    product: ProductItem,
    method: PaymentMethod,
    debtorName?: string
  ) => {
    const available = stock[product.id] ?? 0;
    if (available <= 0) {
      alert(`El sabor ${product.name} se encuentra agotado.`);
      return;
    }

    const activeUnitPrice = isPromoMode ? product.promoPrice : product.price;
    const amount = method === 'consumido' ? 0 : activeUnitPrice;
    const pricingMode: SalePricingMode =
      method === 'consumido' ? 'normal' : isPromoMode ? 'promo' : 'normal';

    const cleanDebtor = debtorName?.trim() || undefined;
    const nextStockVal = Math.max(0, available - 1);

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      amount,
      method,
      timestamp: Date.now(),
      pricingMode,
      debtorName: cleanDebtor,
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
      [product.id]: nextStockVal,
    }));

    setTransactions((prev) => [...prev, newTx]);
    setLastTxId(newTx.id);
    triggerButtonFeedback(`${product.id}-${method}`);

    void persistStockToSupabase(product.id, nextStockVal);
    void persistTxToSupabase(newTx);

    const methodDesc =
      method === 'efectivo'
        ? `en efectivo (${formatCOP(amount)})`
        : method === 'nequi'
        ? `por Nequi (${formatCOP(amount)})`
        : method === 'pendiente'
        ? `por cobrar a ${cleanDebtor || 'cliente'} (${formatCOP(amount)})`
        : 'como consumo interno';
    triggerToast(`${product.name} registrado ${methodDesc}`);
  };

  // Abrir modal para anotar "Por cobrar"
  const handleOpenPendingSingle = (product: ProductItem) => {
    const available = stock[product.id] ?? 0;
    if (available <= 0) return;
    setDebtorInput('');
    setPendingDraft({ type: 'single', product });
  };

  const handleOpenPendingCombo = () => {
    if (totalSelectedInCombo !== 3) return;
    setDebtorInput('');
    setPendingDraft({ type: 'combo' });
  };

  const handleConfirmPendingDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDraft) return;
    const cleanName = debtorInput.trim() || 'Por cobrar';

    if (pendingDraft.type === 'single' && pendingDraft.product) {
      handleRegister(pendingDraft.product, 'pendiente', cleanName);
    } else if (pendingDraft.type === 'combo') {
      handleRegisterCombo('pendiente', cleanName);
    }

    setPendingDraft(null);
    setDebtorInput('');
  };

  // Marcar una cuenta pendiente como pagada en Efectivo o Nequi
  const handleSettlePending = async (txId: string, paidMethod: 'efectivo' | 'nequi') => {
    const targetTx = transactions.find((t) => t.id === txId);
    if (!targetTx) return;

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === txId
          ? {
              ...t,
              method: paidMethod,
            }
          : t
      )
    );

    if (supabase) {
      try {
        await supabase
          .from('transactions')
          .update({ method: paidMethod })
          .eq('id', txId);
      } catch (e) {
        console.warn('Error updating settled transaction in Supabase:', e);
      }
    }

    const who = targetTx.debtorName ? ` de ${targetTx.debtorName}` : '';
    triggerToast(
      `Pago${who} (${formatCOP(targetTx.amount)}) recibido en ${
        paidMethod === 'efectivo' ? 'Efectivo' : 'Nequi'
      }`
    );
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

  const handleRegisterCombo = (
    method: 'efectivo' | 'nequi' | 'pendiente',
    debtorName?: string
  ) => {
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

    const cleanDebtor = debtorName?.trim() || undefined;

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      productId: 'combo-3',
      productName: `Combo 3x$10.000 (${summaryNames})`,
      amount: PRECIO_COMBO_3,
      method,
      timestamp: Date.now(),
      pricingMode: 'combo',
      debtorName: cleanDebtor,
      items,
    };

    const nextStockMap = { ...stock };
    items.forEach((item) => {
      const updatedVal = Math.max(0, (nextStockMap[item.productId] ?? 0) - item.quantity);
      nextStockMap[item.productId] = updatedVal;
      void persistStockToSupabase(item.productId, updatedVal);
    });

    setStock(nextStockMap);
    setTransactions((prev) => [...prev, newTx]);
    setLastTxId(newTx.id);
    setIsComboModalOpen(false);
    setComboSelection({});

    void persistTxToSupabase(newTx);

    const methodDesc =
      method === 'efectivo'
        ? 'en efectivo'
        : method === 'nequi'
        ? 'por Nequi'
        : `por cobrar a ${cleanDebtor || 'cliente'}`;

    triggerToast(`Combo 3x$10.000 registrado ${methodDesc}`);
  };

  // Ajuste manual de stock desde Caja
  const handleManualStockChange = (productId: string, delta: number) => {
    const current = stock[productId] ?? 0;
    const next = Math.max(0, current + delta);
    setStock((prev) => ({
      ...prev,
      [productId]: next,
    }));
    void persistStockToSupabase(productId, next);
  };

  // Deshacer / Anular transacción
  const handleUndo = async (txIdToUndo?: string) => {
    const idToRevert = txIdToUndo || lastTxId;
    if (!idToRevert) return;

    const tx = transactions.find((t) => t.id === idToRevert);
    if (!tx) return;

    const updatedStock = { ...stock };
    if (tx.items && tx.items.length > 0) {
      tx.items.forEach((item) => {
        const nextVal = (updatedStock[item.productId] || 0) + item.quantity;
        updatedStock[item.productId] = nextVal;
        void persistStockToSupabase(item.productId, nextVal);
      });
    } else {
      const nextVal = (updatedStock[tx.productId] || 0) + 1;
      updatedStock[tx.productId] = nextVal;
      void persistStockToSupabase(tx.productId, nextVal);
    }

    setStock(updatedStock);
    setTransactions((prev) => prev.filter((t) => t.id !== idToRevert));
    setToastMsg(null);
    setLastTxId(null);

    if (supabase) {
      try {
        await supabase.from('transactions').delete().eq('id', idToRevert);
      } catch (e) {
        console.warn('Error deleting transaction in Supabase:', e);
      }
    }
  };

  const handleResetInitial = async () => {
    if (window.confirm('¿Restaurar inventario a 10 unidades por sabor y reiniciar caja?')) {
      const resetMap = PRODUCTS.reduce(
        (acc, p) => ({ ...acc, [p.id]: p.stockInitial }),
        {} as Record<string, number>
      );
      setStock(resetMap);
      setTransactions([]);
      setToastMsg(null);

      if (supabase) {
        try {
          await Promise.all([
            ...PRODUCTS.map((p) =>
              supabase!
                .from('products')
                .update({ stock: p.stockInitial, updated_at: new Date().toISOString() })
                .eq('id', p.id)
            ),
            supabase.from('transactions').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
          ]);
        } catch (e) {
          console.warn('Error resetting Supabase data:', e);
        }
      }
    }
  };

  const buildReportText = () => {
    const breakdownStock = PRODUCTS.map((p) => {
      const st = statsByProduct[p.id] || { sold: 0, consumed: 0, revenue: 0 };
      return `• ${p.name}: ${stock[p.id] ?? 0} disp. (${st.sold} vendidos)`;
    }).join('\n');

    const pendingLine =
      totalPendiente > 0
        ? `⏳ Por cobrar (${pendingTransactions.length}): ${formatCOP(totalPendiente)}\n`
        : '';

    const estadoInversion = inversionRecuperada
      ? `Ganancia neta en caja: +${formatCOP(balanceInversion)}`
      : `Por recuperar de inversión (${formatCOP(COSTO_CAJA_TOTAL)}): ${formatCOP(faltanteInversion)}`;

    return (
      `🍪 *Reporte de Ventas Diletoo*\n\n` +
      `💵 Efectivo en caja: ${formatCOP(totalEfectivo)}\n` +
      `📱 Nequi: ${formatCOP(totalNequi)}\n` +
      `💰 *Total recaudado: ${formatCOP(totalRecaudado)}*\n` +
      pendingLine +
      `📈 ${estadoInversion}\n\n` +
      `📦 Unidades salidas (ventas/fiados): ${unidadesVendidas}\n` +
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
              draggable={false}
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
            <span
              className={`ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                dbConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-neutral-100 text-neutral-500 border-neutral-200'
              }`}
              title={
                dbConnected
                  ? 'Sincronizado en tiempo real con Supabase'
                  : 'Guardando localmente en este dispositivo'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dbConnected ? 'bg-emerald-500' : 'bg-neutral-400'
                }`}
              />
              {dbConnected ? 'Nube' : 'Local'}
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
              {totalPendiente > 0 && (
                <>
                  <span className="text-neutral-300">·</span>
                  <span className="text-amber-700">
                    Por cobrar:{' '}
                    <strong className="font-semibold">{formatCOP(totalPendiente)}</strong>
                  </span>
                </>
              )}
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
                {pendingTransactions.length > 0 && (
                  <span
                    className="ml-1 w-2 h-2 rounded-full bg-amber-500 inline-block"
                    title="Cuentas por cobrar pendientes"
                  />
                )}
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
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="content-area">
        {/* PESTAÑA 1: VITRINA */}
        {currentTab === 'vitrina' && (
          <>
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
              <div>
                <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
                  Vitrina · Punto de Venta
                </p>
                <p className="text-sm text-neutral-600 mt-0.5">
                  Toca el método de pago para descontar del inventario al instante
                </p>
                {/* Subresumen en móvil */}
                <div className="flex flex-wrap sm:hidden items-center gap-x-3 gap-y-1 text-xs text-neutral-500 font-medium mt-2">
                  <span>
                    Efectivo:{' '}
                    <strong className="text-neutral-900">{formatCOP(totalEfectivo)}</strong>
                  </span>
                  <span className="text-neutral-300">·</span>
                  <span>
                    Nequi: <strong className="text-neutral-900">{formatCOP(totalNequi)}</strong>
                  </span>
                  {totalPendiente > 0 && (
                    <>
                      <span className="text-neutral-300">·</span>
                      <button
                        type="button"
                        onClick={() => setCurrentTab('caja')}
                        className="text-amber-700 underline font-semibold"
                      >
                        Por cobrar: {formatCOP(totalPendiente)}
                      </button>
                    </>
                  )}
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

            {/* Grid Minimalista de los 3 sabores */}
            <section id="product-grid" className="minimal-grid">
              {PRODUCTS.map((product) => {
                const available = stock[product.id] ?? 0;
                const isOut = available <= 0;
                const isLow = available > 0 && available <= 3;
                const displayPrice = isPromoMode ? product.promoPrice : product.price;

                const cashJustClicked = recentActionKey === `${product.id}-efectivo`;
                const nequiJustClicked = recentActionKey === `${product.id}-nequi`;
                const pendingJustClicked = recentActionKey === `${product.id}-pendiente`;
                const consumedJustClicked = recentActionKey === `${product.id}-consumido`;

                return (
                  <article key={product.id} className="item-card">
                    {/* Foto fija */}
                    <div className="item-photo-wrap">
                      <img
                        src={product.image}
                        alt={product.name}
                        loading="lazy"
                        draggable={false}
                        className="item-photo select-none"
                      />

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
                    <div className="item-info">
                      <h2 className="item-name">{product.name}</h2>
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

                    {/* Acciones principales de venta: Efectivo y Nequi */}
                    <div className="card-action-grid">
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'efectivo')}
                        className={`btn-pay-cash ${
                          cashJustClicked
                            ? '!bg-emerald-600 !border-emerald-600 !text-white'
                            : ''
                        }`}
                      >
                        {cashJustClicked ? (
                          <span>✓ Efectivo</span>
                        ) : (
                          <>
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
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'nequi')}
                        className={`btn-pay-nequi ${
                          nequiJustClicked
                            ? '!bg-emerald-600 !border-emerald-600 !text-white'
                            : ''
                        }`}
                      >
                        {nequiJustClicked ? (
                          <span>✓ Nequi</span>
                        ) : (
                          <>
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
                          </>
                        )}
                      </button>
                    </div>

                    {/* Acciones secundarias: Por cobrar (Fiado) y Consumo interno */}
                    <div className="mt-1.5 flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleOpenPendingSingle(product)}
                        className={`flex-1 h-7 rounded-md text-xs font-medium transition-colors ${
                          pendingJustClicked
                            ? 'bg-amber-100 text-amber-800'
                            : 'text-amber-700 hover:bg-amber-50'
                        } disabled:opacity-30 disabled:cursor-not-allowed`}
                      >
                        {pendingJustClicked ? '✓ Anotado' : '⏳ Por cobrar'}
                      </button>

                      <span className="text-neutral-200 text-xs select-none">|</span>

                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'consumido')}
                        className={`flex-1 h-7 rounded-md text-xs transition-colors ${
                          consumedJustClicked
                            ? 'bg-neutral-100 text-neutral-900 font-medium'
                            : 'text-neutral-400 hover:text-neutral-700 hover:bg-neutral-50'
                        } disabled:opacity-30 disabled:cursor-not-allowed`}
                      >
                        {consumedJustClicked ? '✓ Registrado' : 'Consumo interno'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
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
                  Control de ingresos, cuentas por cobrar, retorno de inversión ({formatCOP(COSTO_CAJA_TOTAL)}) y stock.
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
                  En caja física · {countEfectivo} {countEfectivo === 1 ? 'cobro' : 'cobros'}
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
                  Transferencias · {countNequi} {countNequi === 1 ? 'cobro' : 'cobros'}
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
                  {unidadesVendidas} alfajores salidos
                  {totalPendiente > 0 ? ` (+${formatCOP(totalPendiente)} por cobrar)` : ''}
                </span>
              </div>
            </div>

            {/* CUENTAS POR COBRAR (FIADOS PENDIENTES) */}
            {pendingTransactions.length > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                      <span>⏳ Cuentas por Cobrar ({pendingTransactions.length})</span>
                    </h3>
                    <p className="text-xs text-amber-800">
                      Cuando te paguen, toca Efectivo o Nequi para sumarlo a la caja inmediatamente.
                    </p>
                  </div>
                  <span className="text-base font-bold text-amber-950">
                    {formatCOP(totalPendiente)}
                  </span>
                </div>

                <div className="space-y-2">
                  {pendingTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="bg-white border border-amber-200/80 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-xs">
                            {tx.debtorName || 'Por cobrar'}
                          </span>
                          <strong className="text-neutral-900 text-sm">
                            {formatCOP(tx.amount)}
                          </strong>
                        </div>
                        <p className="text-neutral-600 mt-1">
                          {tx.productName} ·{' '}
                          <span className="text-neutral-400">
                            {new Date(tx.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSettlePending(tx.id, 'efectivo')}
                          className="px-2.5 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs transition-colors"
                        >
                          Cobrar Efectivo
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSettlePending(tx.id, 'nequi')}
                          className="px-2.5 py-1.5 rounded-md bg-white hover:bg-neutral-50 text-neutral-900 border border-neutral-300 font-medium text-xs transition-colors"
                        >
                          Cobrar Nequi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUndo(tx.id)}
                          className="px-2 py-1.5 text-neutral-400 hover:text-red-600 underline text-xs"
                        >
                          Anular
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                  <span className="text-neutral-500 block">Balance en caja</span>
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
                <span className="text-neutral-500 block">Vendidos / Fiados</span>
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
                          draggable={false}
                          className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-neutral-900">
                            {product.name}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {pStats.sold} salidos ({formatCOP(pStats.revenue)} cobrados) ·{' '}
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
                  Registro cronológico con opción de cobro de pendientes o anulación.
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
                  { id: 'pendiente', label: `Por cobrar (${pendingTransactions.length})` },
                  { id: 'consumido', label: 'Consumo interno' },
                ] as { id: HistoryFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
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
                  const isPending = tx.method === 'pendiente';

                  return (
                    <div
                      key={tx.id}
                      className={`bg-white border rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm ${
                        isPending ? 'border-amber-200 bg-amber-50/30' : 'border-neutral-200'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="font-semibold text-neutral-900 text-sm">
                            {tx.productName}
                          </strong>
                          {tx.debtorName && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-900">
                              👤 {tx.debtorName}
                            </span>
                          )}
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
                          {isConsumed
                            ? 'Consumo interno'
                            : isPending
                            ? '⏳ Pendiente por cobrar'
                            : isCash
                            ? 'Efectivo'
                            : 'Nequi'}{' '}
                          ·{' '}
                          {new Date(tx.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                        <span className="font-semibold text-sm text-neutral-900">
                          {isConsumed ? '$ 0' : formatCOP(tx.amount)}
                        </span>

                        {isPending && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSettlePending(tx.id, 'efectivo')}
                              className="px-2 py-1 rounded bg-neutral-900 text-white text-[11px] font-medium hover:bg-neutral-800"
                            >
                              + Efectivo
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSettlePending(tx.id, 'nequi')}
                              className="px-2 py-1 rounded bg-white border border-neutral-300 text-neutral-900 text-[11px] font-medium hover:bg-neutral-50"
                            >
                              + Nequi
                            </button>
                          </div>
                        )}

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

      {/* MODAL PARA ANOTAR "POR COBRAR / FIADO" */}
      {pendingDraft && (
        <div className="backdrop" onClick={() => setPendingDraft(null)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-drag" onClick={() => setPendingDraft(null)}>
              <span></span>
            </div>

            <form onSubmit={handleConfirmPendingDraft} className="sheet-body">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                    ⏳ Cuenta por Cobrar
                  </p>
                  <h2 className="text-lg font-bold text-neutral-900">
                    {pendingDraft.type === 'single' && pendingDraft.product
                      ? pendingDraft.product.name
                      : `Combo 3 × ${formatCOP(PRECIO_COMBO_3)}`}
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Se descontará del inventario y quedará pendiente en Caja hasta que te paguen.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDraft(null)}
                  className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center text-xs"
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="debtor-name-input"
                  className="text-xs font-semibold text-neutral-700 block"
                >
                  ¿A nombre de quién lo anotamos?
                </label>
                <input
                  id="debtor-name-input"
                  type="text"
                  autoFocus
                  value={debtorInput}
                  onChange={(e) => setDebtorInput(e.target.value)}
                  placeholder="Ej: Carlos, Laura, Oficina..."
                  className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-neutral-900"
                />

                {recentDebtorNames.length > 0 && (
                  <div className="pt-1">
                    <span className="text-[11px] text-neutral-400 block mb-1.5">
                      Nombres recientes (toca para elegir):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {recentDebtorNames.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setDebtorInput(name)}
                          className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                            debtorInput === name
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingDraft(null)}
                  className="h-10 rounded-lg border border-neutral-200 text-neutral-600 text-xs font-medium hover:bg-neutral-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                >
                  Guardar por cobrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA ARMAR COMBO 3 x $10.000 */}
      {isComboModalOpen && (
        <div className="backdrop" onClick={() => setIsComboModalOpen(false)}>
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
                          draggable={false}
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
                <button
                  type="button"
                  disabled={totalSelectedInCombo !== 3}
                  onClick={handleOpenPendingCombo}
                  className="w-full h-9 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 disabled:pointer-events-none text-amber-900 text-xs font-semibold transition-colors"
                >
                  ⏳ Anotar Combo por cobrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
