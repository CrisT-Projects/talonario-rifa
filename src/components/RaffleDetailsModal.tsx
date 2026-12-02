"use client";

import { useEffect, useRef, useState } from "react";
import {
  Award,
  Banknote,
  Calendar,
  FileText,
  Gift,
  ImagePlus,
  KeyRound,
  Landmark,
  Loader2,
  Save,
  Trash2,
  Trophy,
  User,
  X,
} from "lucide-react";
import type { RaffleSettings } from "@/types/ticket";

export interface RaffleDetailsInput {
  prize: string | null;
  description: string | null;
  ticket_price: string | null;
  draw_date: string | null;
  lottery_name: string | null;
  payment_method: string | null;
  payment_key: string | null;
  payment_holder: string | null;
  imageFile: File | null;
  removeImage: boolean;
}

interface RaffleDetailsModalProps {
  settings: RaffleSettings;
  onClose: () => void;
  onSave: (input: RaffleDetailsInput) => Promise<{ ok: boolean; error?: string }>;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function RaffleDetailsModal({
  settings,
  onClose,
  onSave,
}: RaffleDetailsModalProps) {
  const [prize, setPrize] = useState(settings.prize ?? "");
  const [description, setDescription] = useState(settings.description ?? "");
  const [ticketPrice, setTicketPrice] = useState(settings.ticket_price ?? "");
  const [drawDate, setDrawDate] = useState(settings.draw_date ?? "");
  const [lotteryName, setLotteryName] = useState(settings.lottery_name ?? "");
  const [paymentMethod, setPaymentMethod] = useState(
    settings.payment_method ?? ""
  );
  const [paymentKey, setPaymentKey] = useState(settings.payment_key ?? "");
  const [paymentHolder, setPaymentHolder] = useState(
    settings.payment_holder ?? ""
  );

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const displayedImageUrl =
    localPreviewUrl ?? (removeImage ? null : settings.prize_image_url);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Formato no compatible. Usa una imagen JPG, PNG, WEBP o GIF.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError("La imagen supera el límite de 5 MB. Elige una más liviana.");
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    setError(null);
    setImageFile(file);
    setRemoveImage(false);
    setLocalPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setLocalPreviewUrl(null);
    setImageFile(null);
    setRemoveImage(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const normalizeField = (val: string) => {
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const result = await onSave({
      prize: normalizeField(prize),
      description: normalizeField(description),
      ticket_price: normalizeField(ticketPrice),
      draw_date: normalizeField(drawDate),
      lottery_name: normalizeField(lotteryName),
      payment_method: normalizeField(paymentMethod),
      payment_key: normalizeField(paymentKey),
      payment_holder: normalizeField(paymentHolder),
      imageFile,
      removeImage,
    });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "No se pudo guardar la información de la rifa.");
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="raffle-details-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 id="raffle-details-modal-title" className="text-base font-bold">
                Información pública de la rifa
              </h2>
              <p className="text-xs text-slate-300">
                Visible para todas las personas que entren al talonario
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

        {/* Scrollable Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-6"
        >
          {/* Prize */}
          <div>
            <label
              htmlFor="raffle-prize"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Premio
            </label>
            <div className="relative">
              <Trophy className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="raffle-prize"
                type="text"
                maxLength={140}
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
                placeholder="Ej. Combo de productos + $500.000 en efectivo"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="raffle-description"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Descripción de la rifa
            </label>
            <div className="relative">
              <FileText className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <textarea
                id="raffle-description"
                rows={3}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Participa eligiendo tu número favorito. Incluye envío gratis a todo el país..."
                disabled={submitting}
                className="w-full resize-y rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Price + Draw Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="raffle-price"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Valor del número
              </label>
              <div className="relative">
                <Banknote className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="raffle-price"
                  type="text"
                  maxLength={50}
                  value={ticketPrice}
                  onChange={(e) => setTicketPrice(e.target.value)}
                  placeholder="Ej. $10.000"
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="raffle-draw-date"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Fecha de juego
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="raffle-draw-date"
                  type="text"
                  maxLength={80}
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  placeholder="Ej. Sábado 20 de dic, 10:30 p. m."
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          {/* Lottery */}
          <div>
            <label
              htmlFor="raffle-lottery"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              ¿Con qué lotería juega?
            </label>
            <div className="relative">
              <Award className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="raffle-lottery"
                type="text"
                maxLength={100}
                value={lotteryName}
                onChange={(e) => setLotteryName(e.target.value)}
                placeholder="Ej. Lotería de Boyacá (últimas 2 cifras)"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Payment Account / Key Section */}
          <div className="space-y-3 rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4">
            <div>
              <h3 className="text-sm font-bold text-teal-950">
                Cuenta o llave para pagos
              </h3>
              <p className="text-xs text-teal-800/80">
                Se mostrará a los participantes con un botón para copiar la llave
                fácilmente.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="raffle-payment-method"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Banco / Plataforma
                </label>
                <div className="relative">
                  <Landmark className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="raffle-payment-method"
                    type="text"
                    maxLength={80}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    placeholder="Ej. Nequi / Llave Bre-B"
                    disabled={submitting}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="raffle-payment-holder"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Titular (opcional)
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="raffle-payment-holder"
                    type="text"
                    maxLength={80}
                    value={paymentHolder}
                    onChange={(e) => setPaymentHolder(e.target.value)}
                    placeholder="Ej. María González"
                    disabled={submitting}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="raffle-payment-key"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Llave o número de cuenta (valor copiable)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="raffle-payment-key"
                  type="text"
                  maxLength={100}
                  value={paymentKey}
                  onChange={(e) => setPaymentKey(e.target.value)}
                  placeholder="Ej. @mirifa, 3001234567 o 123-456789-00"
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          {/* Optional Image Upload */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-700">
              <span>Imagen del premio / productos</span>
              <span className="text-xs font-normal text-slate-400">Opcional</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              disabled={submitting}
              className="hidden"
            />

            {displayedImageUrl ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={displayedImageUrl}
                  alt="Vista previa de la imagen del premio"
                  className="max-h-52 w-full object-cover"
                />
                <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3.5 py-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Cambiar imagen
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleRemoveImage}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Quitar imagen
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 disabled:opacity-50"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-2xs ring-1 ring-slate-200">
                  <ImagePlus className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Subir foto de los productos o premio
                  </p>
                  <p className="text-xs text-slate-500">
                    JPG, PNG, WEBP o GIF (máx. 5 MB)
                  </p>
                </div>
              </button>
            )}
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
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
                  Guardar información
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
