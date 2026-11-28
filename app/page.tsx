'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  PRODUCTS,
  COSTO_CAJA_TOTAL,
  UNIDADES_TOTALES_CAJA,
  PRECIO_UNITARIO,
  ProductItem,
} from '@/lib/products';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { formatCOP, isTodayInColombia } from '@/lib/format';
import { PaymentMethod, MainTab, Transaction } from '@/types';
import { HeaderBar } from '@/components/HeaderBar';
import { VitrinaTab } from '@/components/VitrinaTab';
import { CajaTab } from '@/components/CajaTab';
import { HistorialTab, HistoryFilter } from '@/components/HistorialTab';
import { PendingModal } from '@/components/PendingModal';
import { PinModal } from '@/components/PinModal';

const STORAGE_KEY_STOCK = 'diletoo_stock_v3';
const STORAGE_KEY_TRANSACTIONS = 'diletoo_transactions_v3';
const STORAGE_KEY_PIN_UNLOCKED = 'diletoo_pin_unlocked_v1';
const SELLER_PIN = process.env.NEXT_PUBLIC_SELLER_PIN || '2026';

export default function DiletooSalesPage() {
  const [mounted, setMounted] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const [currentTab, setCurrentTab] = useState<MainTab>('vitrina');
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

  // Modal de Por Cobrar (Fiado)
  const [pendingProduct, setPendingProduct] = useState<ProductItem | null>(null);
  const [debtorInput, setDebtorInput] = useState<string>('');

  // Toast para deshacer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastTxId, setLastTxId] = useState<string | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const triggerToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4500);
  }, []);

  // Sincronización con Supabase (sin auto-seeding en cliente [H-12])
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
          nextStock[row.id] = Math.max(0, Number(row.stock ?? 0));
        });
        setStock(nextStock);
      }

      if (txData) {
        const mappedTx: Transaction[] = txData.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          productId: String(row.product_id),
          productName: String(row.product_name),
          amount: Math.max(0, Number(row.amount ?? 0)),
          method: (row.method as PaymentMethod) || 'efectivo',
          timestamp: row.created_at
            ? new Date(String(row.created_at)).getTime()
            : Date.now(),
          debtorName: row.debtor_name ? String(row.debtor_name).slice(0, 50) : undefined,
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
      triggerToast('🔒 Modo lectura activado en este dispositivo');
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

  // Helpers para persistir en Supabase con verificación explícita de { error } ([H-07], [H-11])
  const persistStockToSupabase = async (productId: string, newStockVal: number) => {
    if (!supabase) return;
    try {
      const { error } = await supabase
        .from('products')
        .update({ stock: Math.max(0, newStockVal), updated_at: new Date().toISOString() })
        .eq('id', productId);

      if (error) {
        console.warn('Error updating stock in Supabase:', error.message);
        triggerToast('⚠️ Error al guardar stock en la nube. Reintentando sincronización...');
        await fetchFromSupabase();
      }
    } catch (e) {
      console.warn('Exception updating stock in Supabase:', e);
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
        debtor_name: tx.debtorName ? tx.debtorName.slice(0, 50) : null,
        created_at: new Date(tx.timestamp).toISOString(),
      });

      if (error) {
        console.warn('Error inserting transaction in Supabase:', error.message);
        triggerToast('⚠️ No se pudo guardar la venta en la nube. Verifica tu conexión.');
        await fetchFromSupabase();
      }
    } catch (e) {
      console.warn('Exception inserting transaction in Supabase:', e);
    }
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

  const recaudadoHoy = useMemo(() => {
    return transactions
      .filter(
        (t) =>
          (t.method === 'efectivo' || t.method === 'nequi') &&
          isTodayInColombia(t.timestamp)
      )
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const unidadesVendidas = useMemo(() => {
    return transactions.filter((t) => t.method !== 'consumido').length;
  }, [transactions]);

  const unidadesConsumidas = useMemo(() => {
    return transactions.filter((t) => t.method === 'consumido').length;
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
      if (map[tx.productId]) {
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

  // Registrar transacción individual ($4.000 fijo o $0 consumo)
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

    const amount = method === 'consumido' ? 0 : product.price;
    const cleanDebtor = debtorName?.trim().slice(0, 50) || undefined;
    const nextStockVal = Math.max(0, available - 1);

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      amount,
      method,
      timestamp: Date.now(),
      debtorName: cleanDebtor,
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
      setPendingProduct(product);
    });
  };

  const handleConfirmPending = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingProduct) return;
    const cleanName = debtorInput.trim().slice(0, 50) || 'Por cobrar';
    executeRegister(pendingProduct, 'pendiente', cleanName);
    setPendingProduct(null);
    setDebtorInput('');
  };

  // Marcar una cuenta pendiente como pagada
  const handleSettlePending = (txId: string, paidMethod: 'efectivo' | 'nequi') => {
    requireUnlocked(async () => {
      const targetTx = transactions.find((t) => t.id === txId);
      if (!targetTx) return;

      const settledTimestamp = Date.now();

      setTransactions((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                method: paidMethod,
                timestamp: settledTimestamp,
              }
            : t
        )
      );

      if (supabase) {
        try {
          const { error } = await supabase
            .from('transactions')
            .update({
              method: paidMethod,
              created_at: new Date(settledTimestamp).toISOString(),
            })
            .eq('id', txId);

          if (error) {
            console.warn('Error updating settled transaction in Supabase:', error.message);
            triggerToast('⚠️ No se pudo actualizar el cobro en la nube.');
            await fetchFromSupabase();
            return;
          }
        } catch (e) {
          console.warn('Exception updating settled transaction in Supabase:', e);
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

  // Deshacer / Anular transacción (con confirmación cuando se anula desde Historial/Caja [H-10])
  const handleUndo = (txIdToUndo?: string) => {
    requireUnlocked(async () => {
      const idToRevert = txIdToUndo || lastTxId;
      if (!idToRevert) return;

      const tx = transactions.find((t) => t.id === idToRevert);
      if (!tx) return;

      if (txIdToUndo) {
        const debtorLabel = tx.debtorName ? ` (${tx.debtorName})` : '';
        const confirmed = window.confirm(
          `¿Anular el registro de "${tx.productName}"${debtorLabel} por ${formatCOP(tx.amount)} y devolver 1 unidad al inventario?`
        );
        if (!confirmed) return;
      }

      const nextVal = (stock[tx.productId] || 0) + 1;
      setStock((prev) => ({
        ...prev,
        [tx.productId]: nextVal,
      }));
      void persistStockToSupabase(tx.productId, nextVal);

      setTransactions((prev) => prev.filter((t) => t.id !== idToRevert));
      setToastMsg(null);
      setLastTxId(null);

      if (supabase) {
        try {
          const { error } = await supabase
            .from('transactions')
            .delete()
            .eq('id', idToRevert);

          if (error) {
            console.warn('Error deleting transaction in Supabase:', error.message);
            triggerToast('⚠️ No se pudo anular el registro en la nube.');
            await fetchFromSupabase();
          }
        } catch (e) {
          console.warn('Exception deleting transaction in Supabase:', e);
        }
      }
    });
  };

  // Reiniciar inventario y caja (bloqueado si existen cuentas por cobrar pendientes [H-04])
  const handleResetInitial = () => {
    requireUnlocked(async () => {
      if (pendingTransactions.length > 0) {
        window.alert(
          `Tienes ${pendingTransactions.length} cuenta(s) por cobrar pendiente(s) por ${formatCOP(totalPendiente)}. Cóbralas o anúlalas antes de reiniciar la caja para no perder el registro de quién te debe.`
        );
        return;
      }

      if (
        window.confirm(
          '¿Restaurar inventario a 10 unidades por sabor y reiniciar la caja desde cero?'
        )
      ) {
        const resetMap = PRODUCTS.reduce(
          (acc, p) => ({ ...acc, [p.id]: p.stockInitial }),
          {} as Record<string, number>
        );
        setStock(resetMap);
        setTransactions([]);
        setToastMsg(null);

        if (supabase) {
          try {
            const results = await Promise.all([
              ...PRODUCTS.map((p) =>
                supabase!
                  .from('products')
                  .update({
                    stock: p.stockInitial,
                    price: p.price,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', p.id)
              ),
              supabase
                .from('transactions')
                .delete()
                .neq('id', '00000000-0000-0000-0000-000000000000'),
            ]);

            const hasErr = results.some((r) => r.error);
            if (hasErr) {
              triggerToast('⚠️ Ocurrió un error al reiniciar en la nube.');
              await fetchFromSupabase();
            }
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
      `💰 *Total recaudado: ${formatCOP(totalRecaudado)}* (Hoy: ${formatCOP(recaudadoHoy)})\n` +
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
            totalEfectivo={totalEfectivo}
            totalNequi={totalNequi}
            totalPendiente={totalPendiente}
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
            recaudadoHoy={recaudadoHoy}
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
        pendingProduct={pendingProduct}
        debtorInput={debtorInput}
        recentDebtorNames={recentDebtorNames}
        onChangeDebtorInput={setDebtorInput}
        onConfirm={handleConfirmPending}
        onClose={() => setPendingProduct(null)}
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
