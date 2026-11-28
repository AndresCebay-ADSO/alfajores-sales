'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  PRODUCTS,
  COSTO_CAJA_TOTAL,
  UNIDADES_TOTALES_CAJA,
  PRECIO_UNITARIO,
  PRECIO_COMBO_3,
  ProductItem,
} from '@/lib/products';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { formatCOP } from '@/lib/format';
import {
  PaymentMethod,
  SalePricingMode,
  MainTab,
  Transaction,
  TransactionItem,
} from '@/types';
import { HeaderBar } from '@/components/HeaderBar';
import { VitrinaTab } from '@/components/VitrinaTab';
import { CajaTab } from '@/components/CajaTab';
import { HistorialTab, HistoryFilter } from '@/components/HistorialTab';
import { ComboModal } from '@/components/ComboModal';
import { PendingModal, PendingDraft } from '@/components/PendingModal';
import { PinModal } from '@/components/PinModal';

const STORAGE_KEY_STOCK = 'diletoo_stock_v3';
const STORAGE_KEY_TRANSACTIONS = 'diletoo_transactions_v3';
const STORAGE_KEY_PIN_UNLOCKED = 'diletoo_pin_unlocked_v1';
const SELLER_PIN = process.env.NEXT_PUBLIC_SELLER_PIN || '2026';

export default function DiletooSalesPage() {
  const [mounted, setMounted] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(true);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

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
  const [pendingDraft, setPendingDraft] = useState<PendingDraft | null>(null);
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
      const savedLock = localStorage.getItem(STORAGE_KEY_PIN_UNLOCKED);
      if (savedStock) setStock(JSON.parse(savedStock));
      if (savedTx) setTransactions(JSON.parse(savedTx));
      if (savedLock !== null) {
        setIsUnlocked(savedLock === 'true');
      }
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

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4500);
  };

  // Guardia de PIN para proteger modificaciones cuando el candado está bloqueado
  const requireUnlocked = (action: () => void) => {
    if (isUnlocked) {
      action();
    } else {
      pendingActionRef.current = action;
      setIsPinModalOpen(true);
    }
  };

  const handleToggleLockClick = () => {
    if (isUnlocked) {
      setIsUnlocked(false);
      localStorage.setItem(STORAGE_KEY_PIN_UNLOCKED, 'false');
      triggerToast('🔒 Modo lectura activado (PIN 2026 para editar)');
    } else {
      pendingActionRef.current = null;
      setIsPinModalOpen(true);
    }
  };

  const handleUnlockSuccess = () => {
    setIsUnlocked(true);
    localStorage.setItem(STORAGE_KEY_PIN_UNLOCKED, 'true');
    setIsPinModalOpen(false);
    triggerToast('🔓 Modo vendedor desbloqueado en este dispositivo');
    if (pendingActionRef.current) {
      const fn = pendingActionRef.current;
      pendingActionRef.current = null;
      fn();
    }
  };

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

  const triggerButtonFeedback = (key: string) => {
    setRecentActionKey(key);
    if (actionFeedbackTimerRef.current) clearTimeout(actionFeedbackTimerRef.current);
    actionFeedbackTimerRef.current = setTimeout(() => {
      setRecentActionKey(null);
    }, 1100);
  };

  // Registrar transacción individual
  const executeRegister = (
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

  const handleRegister = (product: ProductItem, method: PaymentMethod) => {
    requireUnlocked(() => executeRegister(product, method));
  };

  // Abrir modal para anotar "Por cobrar"
  const handleOpenPendingSingle = (product: ProductItem) => {
    requireUnlocked(() => {
      const available = stock[product.id] ?? 0;
      if (available <= 0) return;
      setDebtorInput('');
      setPendingDraft({ type: 'single', product });
    });
  };

  const totalSelectedInCombo = useMemo(() => {
    return Object.values(comboSelection).reduce((acc, val) => acc + val, 0);
  }, [comboSelection]);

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
      executeRegister(pendingDraft.product, 'pendiente', cleanName);
    } else if (pendingDraft.type === 'combo') {
      executeRegisterCombo('pendiente', cleanName);
    }

    setPendingDraft(null);
    setDebtorInput('');
  };

  // Marcar una cuenta pendiente como pagada
  const handleSettlePending = (txId: string, paidMethod: 'efectivo' | 'nequi') => {
    requireUnlocked(async () => {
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
    });
  };

  // Lógica para Combo 3 x $10.000
  const handleOpenComboModal = () => {
    requireUnlocked(() => {
      setComboSelection({});
      setIsComboModalOpen(true);
    });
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

  const executeRegisterCombo = (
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
    requireUnlocked(() => {
      const current = stock[productId] ?? 0;
      const next = Math.max(0, current + delta);
      setStock((prev) => ({
        ...prev,
        [productId]: next,
      }));
      void persistStockToSupabase(productId, next);
    });
  };

  // Deshacer / Anular transacción
  const handleUndo = (txIdToUndo?: string) => {
    requireUnlocked(async () => {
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
    });
  };

  const handleResetInitial = () => {
    requireUnlocked(async () => {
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
              supabase
                .from('transactions')
                .delete()
                .neq('id', '00000000-0000-0000-0000-000000000000'),
            ]);
          } catch (e) {
            console.warn('Error resetting Supabase data:', e);
          }
        }
      }
    });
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
      <HeaderBar
        totalStockDisponible={totalStockDisponible}
        dbConnected={dbConnected}
        isUnlocked={isUnlocked}
        onToggleLockClick={handleToggleLockClick}
        totalEfectivo={totalEfectivo}
        totalNequi={totalNequi}
        totalPendiente={totalPendiente}
        totalRecaudado={totalRecaudado}
        pendingCount={pendingTransactions.length}
        transactionsCount={transactions.length}
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
      />

      <main className="content-area">
        {currentTab === 'vitrina' && (
          <VitrinaTab
            stock={stock}
            totalStockDisponible={totalStockDisponible}
            totalEfectivo={totalEfectivo}
            totalNequi={totalNequi}
            totalPendiente={totalPendiente}
            isPromoMode={isPromoMode}
            onTogglePromoMode={setIsPromoMode}
            onOpenComboModal={handleOpenComboModal}
            onRegisterSale={handleRegister}
            onOpenPendingSingle={handleOpenPendingSingle}
            onSelectTab={setCurrentTab}
            recentActionKey={recentActionKey}
          />
        )}

        {currentTab === 'caja' && (
          <CajaTab
            stock={stock}
            totalEfectivo={totalEfectivo}
            totalNequi={totalNequi}
            totalRecaudado={totalRecaudado}
            totalPendiente={totalPendiente}
            countEfectivo={countEfectivo}
            countNequi={countNequi}
            unidadesVendidas={unidadesVendidas}
            unidadesConsumidas={unidadesConsumidas}
            totalStockDisponible={totalStockDisponible}
            pendingTransactions={pendingTransactions}
            porcentajeRecuperado={porcentajeRecuperado}
            inversionRecuperada={inversionRecuperada}
            balanceInversion={balanceInversion}
            faltanteInversion={faltanteInversion}
            unidadesParaEquilibrio={unidadesParaEquilibrio}
            valorStockRestante={valorStockRestante}
            gananciaProyectadaTotal={gananciaProyectadaTotal}
            statsByProduct={statsByProduct}
            copiedReport={copiedReport}
            onSettlePending={handleSettlePending}
            onUndo={handleUndo}
            onManualStockChange={handleManualStockChange}
            onWhatsApp={handleWhatsApp}
            onCopyReport={handleCopyReport}
            onResetInitial={handleResetInitial}
          />
        )}

        {currentTab === 'historial' && (
          <HistorialTab
            filteredTransactions={filteredTransactions}
            filteredHistoryTotal={filteredHistoryTotal}
            historyFilter={historyFilter}
            pendingCount={pendingTransactions.length}
            onSelectFilter={setHistoryFilter}
            onSettlePending={handleSettlePending}
            onUndo={handleUndo}
          />
        )}
      </main>

      {toastMsg && (
        <div id="undo-toast" className="minimal-toast" role="status">
          <span id="toast-msg">{toastMsg}</span>
          {lastTxId && (
            <button type="button" onClick={() => handleUndo()} className="toast-undo">
              Deshacer
            </button>
          )}
        </div>
      )}

      <PendingModal
        pendingDraft={pendingDraft}
        debtorInput={debtorInput}
        recentDebtorNames={recentDebtorNames}
        onChangeDebtorInput={setDebtorInput}
        onConfirm={handleConfirmPendingDraft}
        onClose={() => setPendingDraft(null)}
      />

      <ComboModal
        isOpen={isComboModalOpen}
        stock={stock}
        comboSelection={comboSelection}
        totalSelectedInCombo={totalSelectedInCombo}
        onClose={() => setIsComboModalOpen(false)}
        onAdjustQty={handleAdjustComboQty}
        onRegisterCombo={(method) => executeRegisterCombo(method)}
        onOpenPendingCombo={handleOpenPendingCombo}
      />

      <PinModal
        isOpen={isPinModalOpen}
        expectedPin={SELLER_PIN}
        onUnlockSuccess={handleUnlockSuccess}
        onClose={() => {
          setIsPinModalOpen(false);
          pendingActionRef.current = null;
        }}
      />
    </div>
  );
}
