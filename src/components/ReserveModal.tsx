"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Landmark,
  Loader2,
  Phone,
  Star,
  Ticket as TicketIcon,
  User,
  X,
} from "lucide-react";
import type { RaffleSettings, Ticket } from "@/types/ticket";

interface ReserveModalProps {
  ticket: Ticket;
  settings: RaffleSettings;
  onClose: () => void;
  onReserve: (
    ticketNumber: string,
    buyerName: string,
    phone: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function ReserveModal({
  ticket,
  settings,
  onClose,
  onReserve,
}: ReserveModalProps) {
  const [buyerName, setBuyerName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const hasPayment = Boolean(
    settings.payment_method?.trim() ||
      settings.payment_key?.trim() ||
      settings.payment_holder?.trim()
  );

  const handleCopyKey = async () => {
    const keyToCopy = settings.payment_key?.trim();
    if (!keyToCopy) return;
    try {
      await navigator.clipboard.writeText(keyToCopy);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = keyToCopy;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 2400);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedName = buyerName.trim();
    const cleanedPhone = phone.trim();

    if (cleanedName.length < 2) {
      setError("Por favor ingresa tu nombre completo (mínimo 2 caracteres).");
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await onReserve(
      ticket.number,
      cleanedName,
      cleanedPhone.length > 0 ? cleanedPhone : null
    );

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "No se pudo reservar el número. Intenta de nuevo.");
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserve-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div className="flex items-center gap-3.5">
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-white/15 font-mono text-2xl font-extrabold tracking-tight ring-1 ring-white/25 backdrop-blur-xs">
              {ticket.number}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-indigo-100">
                <TicketIcon className="h-3.5 w-3.5" />
                Reservar boleto
              </div>
              <h2 id="reserve-modal-title" className="text-lg font-bold">
                Número #{ticket.number}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar ventana"
            className="cursor-pointer rounded-xl p-2 text-white/80 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <p className="text-sm text-slate-600">
            Completa tus datos para apartar este número. Una vez guardado, quedará
            protegido a tu nombre en el talonario.
          </p>

          <div>
            <label
              htmlFor="reserve-buyer-name"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Nombre completo <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={nameInputRef}
                id="reserve-buyer-name"
                type="text"
                required
                maxLength={80}
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Ej. María González"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reserve-phone"
              className="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-700"
            >
              <span>Teléfono</span>
              <span className="text-xs font-normal text-slate-400">Opcional</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reserve-phone"
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. +57 300 123 4567"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Payment Account / Copy Key Quick Strip */}
          {hasPayment ? (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                    <Landmark className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Pago
                      {settings.payment_method?.trim()
                        ? ` · ${settings.payment_method.trim()}`
                        : ""}
                    </span>
                  </p>
                  {settings.payment_key?.trim() ? (
                    <p className="mt-1 flex items-center gap-1 break-all font-mono text-xs font-extrabold text-slate-900">
                      <KeyRound className="h-3 w-3 shrink-0 text-teal-600" />
                      <span>{settings.payment_key.trim()}</span>
                    </p>
                  ) : null}
                  {settings.payment_holder?.trim() ? (
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Titular: {settings.payment_holder.trim()}
                    </p>
                  ) : null}
                </div>

                {settings.payment_key?.trim() ? (
                  <button
                    type="button"
                    onClick={handleCopyKey}
                    className={[
                      "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors",
                      copiedKey
                        ? "bg-emerald-600 text-white"
                        : "bg-teal-600 text-white hover:bg-teal-700",
                    ].join(" ")}
                  >
                    {copiedKey ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copiada
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar llave
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 pt-2">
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
                  <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                  Confirmar reserva
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
