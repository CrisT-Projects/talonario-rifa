"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  CalendarOff,
  Loader2,
  Lock,
  Save,
  X,
} from "lucide-react";

interface ExpirationModalProps {
  expiresAt: string | null;
  isExpired: boolean;
  onClose: () => void;
  onSave: (nextExpiresAt: string | null) => Promise<{ ok: boolean; error?: string }>;
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function formatReadableDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function ExpirationModal({
  expiresAt,
  isExpired,
  onClose,
  onSave,
}: ExpirationModalProps) {
  const [localValue, setLocalValue] = useState<string>(() => {
    if (expiresAt) {
      return toLocalDateTimeInputValue(new Date(expiresAt));
    }
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    return toLocalDateTimeInputValue(tomorrow);
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const applyPreset = (offsetHours: number) => {
    const target = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
    target.setSeconds(0, 0);
    setLocalValue(toLocalDateTimeInputValue(target));
    setError(null);
  };

  const applyTodayEvening = () => {
    const target = new Date();
    target.setHours(20, 0, 0, 0);
    if (target.getTime() <= Date.now()) {
      target.setDate(target.getDate() + 1);
    }
    setLocalValue(toLocalDateTimeInputValue(target));
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!localValue) {
      setError("Selecciona una fecha y hora de cierre válida.");
      return;
    }

    const parsed = new Date(localValue);
    if (Number.isNaN(parsed.getTime())) {
      setError("La fecha ingresada no es válida.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await onSave(parsed.toISOString());

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "No se pudo guardar la fecha de expiración.");
      return;
    }

    onClose();
  };

  const handleClear = async () => {
    setSubmitting(true);
    setError(null);

    const result = await onSave(null);

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "No se pudo quitar la fecha límite.");
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expiration-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="expiration-modal-title" className="text-base font-bold">
                Fecha de expiración de la rifa
              </h2>
              <p className="text-xs text-slate-300">
                Bloquea automáticamente el talonario al llegar la hora
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar ventana"
            className="cursor-pointer rounded-xl p-2 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Current Status Pill */}
          <div
            className={[
              "flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold",
              isExpired
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : expiresAt
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-slate-50 text-slate-600",
            ].join(" ")}
          >
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              {isExpired && expiresAt
                ? `Cerrado desde el ${formatReadableDateTime(expiresAt)}`
                : expiresAt
                  ? `Cierre actual: ${formatReadableDateTime(expiresAt)}`
                  : "Sin fecha límite configurada (talonario abierto)"}
            </span>
          </div>

          <p className="text-sm text-slate-600">
            Después de la fecha y hora que definas, nadie podrá reservar ni
            editar ningún número del talonario. Siempre podrás cambiar o quitar
            esta fecha desde el modo administrador.
          </p>

          <div>
            <label
              htmlFor="raffle-expires-at"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Fecha y hora de cierre (tu hora local)
            </label>
            <input
              id="raffle-expires-at"
              type="datetime-local"
              required
              value={localValue}
              onChange={(e) => setLocalValue(e.target.value)}
              disabled={submitting}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>

          {/* Quick presets */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-500">
              Atajos rápidos
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => applyPreset(1)}
                className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                +1 hora
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={applyTodayEvening}
                className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                8:00 p. m.
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => applyPreset(24)}
                className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                +24 horas
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => applyPreset(24 * 7)}
                className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                +7 días
              </button>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Guardar fecha límite
                  </>
                )}
              </button>
            </div>

            {expiresAt ? (
              <button
                type="button"
                onClick={handleClear}
                disabled={submitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
              >
                <CalendarOff className="h-3.5 w-3.5" />
                Quitar fecha límite (reabrir talonario)
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
