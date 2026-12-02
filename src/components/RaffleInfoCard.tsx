"use client";

import { useEffect, useState } from "react";
import {
  Award,
  Banknote,
  Calendar,
  Check,
  Copy,
  KeyRound,
  Landmark,
  Maximize2,
  Pencil,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import type { RaffleSettings } from "@/types/ticket";

interface RaffleInfoCardProps {
  settings: RaffleSettings;
  isAdmin: boolean;
  onEdit?: () => void;
}

export function hasRaffleInfo(settings: RaffleSettings): boolean {
  return Boolean(
    settings.prize?.trim() ||
      settings.description?.trim() ||
      settings.ticket_price?.trim() ||
      settings.draw_date?.trim() ||
      settings.lottery_name?.trim() ||
      settings.prize_image_url?.trim() ||
      settings.payment_method?.trim() ||
      settings.payment_key?.trim() ||
      settings.payment_holder?.trim()
  );
}

async function copyTextToClipboard(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

export function RaffleInfoCard({
  settings,
  isAdmin,
  onEdit,
}: RaffleInfoCardProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen]);

  if (!hasRaffleInfo(settings)) return null;

  const hasImage = Boolean(settings.prize_image_url?.trim());
  const hasMetadata = Boolean(
    settings.ticket_price?.trim() ||
      settings.draw_date?.trim() ||
      settings.lottery_name?.trim()
  );
  const hasPayment = Boolean(
    settings.payment_method?.trim() ||
      settings.payment_key?.trim() ||
      settings.payment_holder?.trim()
  );

  const handleCopyKey = async () => {
    const keyToCopy = settings.payment_key?.trim();
    if (!keyToCopy) return;
    await copyTextToClipboard(keyToCopy);
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 2400);
  };

  return (
    <>
      <section
        aria-label="Información de la rifa"
        className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div
          className={[
            "grid gap-6 p-5 sm:p-6",
            hasImage ? "md:grid-cols-[1.35fr_1fr] md:items-center" : "",
          ].join(" ")}
        >
          {/* Details Column */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200/80">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                Detalles de la rifa
              </span>

              {isAdmin && onEdit ? (
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Pencil className="h-3 w-3" />
                  Editar info
                </button>
              ) : null}
            </div>

            {settings.prize?.trim() ? (
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs">
                  <Trophy className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Premio
                  </p>
                  <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    {settings.prize}
                  </h2>
                </div>
              </div>
            ) : null}

            {settings.description?.trim() ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {settings.description}
              </p>
            ) : null}

            {hasMetadata ? (
              <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                {settings.ticket_price?.trim() ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <Banknote className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        Valor
                      </p>
                      <p className="truncate text-sm font-extrabold text-emerald-950">
                        {settings.ticket_price}
                      </p>
                    </div>
                  </div>
                ) : null}

                {settings.draw_date?.trim() ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        Fecha de juego
                      </p>
                      <p className="truncate text-sm font-bold text-indigo-950">
                        {settings.draw_date}
                      </p>
                    </div>
                  </div>
                ) : null}

                {settings.lottery_name?.trim() ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-violet-200/80 bg-violet-50/70 px-3.5 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
                      <Award className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-violet-700">
                        Juega con
                      </p>
                      <p className="truncate text-sm font-bold text-violet-950">
                        {settings.lottery_name}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Payment Account & Copy Key Box */}
            {hasPayment ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-teal-200/90 bg-gradient-to-r from-teal-50/90 to-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-2xs">
                    <Landmark className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Datos para pagar
                      {settings.payment_method?.trim()
                        ? ` · ${settings.payment_method.trim()}`
                        : ""}
                    </p>
                    {settings.payment_key?.trim() ? (
                      <p className="mt-0.5 flex items-center gap-1.5 break-all font-mono text-sm font-extrabold text-slate-900 sm:text-base">
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                        <span>{settings.payment_key.trim()}</span>
                      </p>
                    ) : null}
                    {settings.payment_holder?.trim() ? (
                      <p className="mt-0.5 text-xs font-medium text-slate-600">
                        Titular: {settings.payment_holder.trim()}
                      </p>
                    ) : null}
                  </div>
                </div>

                {settings.payment_key?.trim() ? (
                  <button
                    type="button"
                    onClick={handleCopyKey}
                    className={[
                      "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold shadow-2xs transition-all",
                      copiedKey
                        ? "bg-emerald-600 text-white"
                        : "bg-teal-600 text-white hover:bg-teal-700",
                    ].join(" ")}
                  >
                    {copiedKey ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        ¡Llave copiada!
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
            ) : null}
          </div>

          {/* Optional Product / Prize Image Column */}
          {hasImage ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Ver imagen del premio en tamaño completo"
                className="group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings.prize_image_url!}
                  alt={
                    settings.prize?.trim()
                      ? `Premio: ${settings.prize}`
                      : "Imagen de la rifa"
                  }
                  className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-xl bg-slate-900/75 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-xs transition-colors group-hover:bg-slate-900">
                  <Maximize2 className="h-3 w-3" />
                  Ampliar
                </span>
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && hasImage ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada de la imagen del premio"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Cerrar imagen"
            className="absolute right-4 top-4 cursor-pointer rounded-full bg-white/15 p-2.5 text-white transition-colors hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={settings.prize_image_url!}
            alt={
              settings.prize?.trim()
                ? `Premio: ${settings.prize}`
                : "Imagen de la rifa"
            }
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      ) : null}
    </>
  );
}
