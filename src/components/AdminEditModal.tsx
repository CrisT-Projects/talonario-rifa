"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { Ticket } from "@/types/ticket";

interface AdminEditModalProps {
  ticket: Ticket;
  onClose: () => void;
  onUpdate: (
    ticketNumber: string,
    payload: { buyer_name: string; phone: string | null; is_paid: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onRelease: (ticketNumber: string) => Promise<{ ok: boolean; error?: string }>;
}

export function AdminEditModal({
  ticket,
  onClose,
  onUpdate,
  onRelease,
}: AdminEditModalProps) {
  const [buyerName, setBuyerName] = useState(ticket.buyer_name ?? "");
  const [phone, setPhone] = useState(ticket.phone ?? "");
  const [isPaid, setIsPaid] = useState(ticket.is_paid);
  const [confirmRelease, setConfirmRelease] = useState(false);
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

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedName = buyerName.trim();
    const cleanedPhone = phone.trim();

    if (cleanedName.length < 2) {
      setError("El nombre del participante debe tener al menos 2 caracteres.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await onUpdate(ticket.number, {
      buyer_name: cleanedName,
      phone: cleanedPhone.length > 0 ? cleanedPhone : null,
      is_paid: isPaid,
    });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "No se pudieron guardar los cambios.");
      return;
    }

    onClose();
  };

  const handleRelease = async () => {
    if (!confirmRelease) {
      setConfirmRelease(true);
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await onRelease(ticket.number);

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "No se pudo liberar el número.");
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-edit-modal-title"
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
          <div className="flex items-center gap-3.5">
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-400/20 font-mono text-2xl font-extrabold text-amber-300 ring-1 ring-amber-400/40">
              {ticket.number}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Edición de Administrador
              </div>
              <h2 id="admin-edit-modal-title" className="text-lg font-bold">
                Gestionar número #{ticket.number}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar ventana"
            className="rounded-xl p-2 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="admin-buyer-name"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Nombre del participante
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-buyer-name"
                type="text"
                required
                maxLength={80}
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-phone"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Teléfono
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-phone"
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Sin teléfono registrado"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Payment status toggle */}
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">
              Estado de pago
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsPaid(true)}
                className={[
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all",
                  isPaid
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                ].join(" ")}
              >
                <CheckCircle2 className="h-4 w-4" />
                Pagado
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsPaid(false)}
                className={[
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all",
                  !isPaid
                    ? "border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                ].join(" ")}
              >
                <Clock className="h-4 w-4" />
                Pendiente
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

          {/* Primary Actions */}
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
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
                    Guardar cambios
                  </>
                )}
              </button>
            </div>

            {/* Danger zone: Release ticket */}
            <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-rose-900">
                  <p className="font-semibold">Liberar número #{ticket.number}</p>
                  <p className="text-rose-700/80">
                    {confirmRelease
                      ? "Haz clic nuevamente para confirmar y dejarlo disponible."
                      : "Borra el participante para que vuelva a estar libre."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRelease}
                  disabled={submitting}
                  className={[
                    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50",
                    confirmRelease
                      ? "bg-rose-600 text-white hover:bg-rose-700"
                      : "border border-rose-200 bg-white text-rose-700 hover:bg-rose-100",
                  ].join(" ")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {confirmRelease ? "Confirmar" : "Liberar"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
