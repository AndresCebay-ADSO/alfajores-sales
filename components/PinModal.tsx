'use client';

import React, { useState } from 'react';

interface PinModalProps {
  isOpen: boolean;
  onUnlockSuccess: () => void;
  onClose: () => void;
  expectedPin: string;
}

export function PinModal({
  isOpen,
  onUnlockSuccess,
  onClose,
  expectedPin,
}: PinModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      setPinInput('');
      setError(false);
      onUnlockSuccess();
    } else {
      setError(true);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-drag" onClick={onClose}>
          <span></span>
        </div>

        <form onSubmit={handleSubmit} className="sheet-body">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                🔒 Modo Protegido
              </p>
              <h2 className="text-lg font-bold text-neutral-900">
                Ingresa tu PIN de vendedor
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Una vez desbloqueado, se recordará en este dispositivo para que no tengas que volver a escribirlo.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center text-xs"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1.5">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={8}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (error) setError(false);
              }}
              placeholder="PIN (ej. 2026)"
              className={`w-full h-11 px-3 rounded-lg border text-center text-lg tracking-widest font-semibold focus:outline-none ${
                error
                  ? 'border-red-400 bg-red-50 text-red-900'
                  : 'border-neutral-300 focus:border-neutral-900'
              }`}
            />
            {error && (
              <p className="text-xs text-red-600 text-center font-medium">
                PIN incorrecto. Intenta de nuevo.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-neutral-200 text-neutral-600 text-xs font-medium hover:bg-neutral-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold transition-colors"
            >
              Desbloquear
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
