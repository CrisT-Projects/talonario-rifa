"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  QrCode,
  Share2,
  X,
} from "lucide-react";

import type { RaffleSettings } from "@/types/ticket";

interface ShareModalProps {
  url: string;
  settings: RaffleSettings;
  isExpired: boolean;
  onClose: () => void;
}

function formatExpirationLabel(iso: string): string {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function ShareModal({
  url,
  settings,
  isExpired,
  onClose,
}: ShareModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [url]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const isFutureExpiration = Boolean(settings.expires_at) && !isExpired;

  const messageLines: string[] = ["🎟️ ¡Participa en nuestra rifa!"];
  if (settings.prize?.trim()) {
    messageLines.push(`🏆 Premio: ${settings.prize.trim()}`);
  }
  if (settings.ticket_price?.trim()) {
    messageLines.push(`💵 Valor: ${settings.ticket_price.trim()}`);
  }
  if (settings.draw_date?.trim()) {
    messageLines.push(`📅 Fecha de juego: ${settings.draw_date.trim()}`);
  }
  if (settings.lottery_name?.trim()) {
    messageLines.push(`🎰 Juega con: ${settings.lottery_name.trim()}`);
  }
  if (settings.payment_key?.trim()) {
    const methodLabel = settings.payment_method?.trim()
      ? ` (${settings.payment_method.trim()})`
      : "";
    messageLines.push(`💳 Pago${methodLabel}: ${settings.payment_key.trim()}`);
  }
  if (isFutureExpiration && settings.expires_at) {
    messageLines.push(
      `⏳ Cierra el: ${formatExpirationLabel(settings.expires_at)}`
    );
  }
  messageLines.push(`Elige tu número del 00 al 99 aquí:\n${url}`);

  const whatsappText = messageLines.join("\n");

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="share-modal-title" className="text-base font-bold">
                Compartir Talonario
              </h2>
              <p className="text-xs text-indigo-100">
                Envía el enlace por WhatsApp o muestra el código QR
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="cursor-pointer rounded-xl p-2 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          {/* QR Code Box */}
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <QrCode className="h-3.5 w-3.5 text-indigo-600" />
              Escanea para abrir el talonario
            </div>

            <div className="flex h-52 w-52 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="Código QR del Talonario Digital de Rifas"
                  width={200}
                  height={200}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="h-44 w-44 animate-pulse rounded-xl bg-slate-100" />
              )}
            </div>

            {qrDataUrl ? (
              <a
                href={qrDataUrl}
                download="talonario-rifa-qr.png"
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar QR (PNG)
              </a>
            ) : null}
          </div>

          {/* WhatsApp CTA */}
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Enviar por WhatsApp
          </a>

          {/* Copy Link */}
          <div>
            <label
              htmlFor="share-url-input"
              className="mb-1.5 block text-xs font-semibold text-slate-500"
            >
              Enlace directo del talonario
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-url-input"
                type="text"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className={[
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors",
                  copied
                    ? "bg-emerald-100 text-emerald-800"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100",
                ].join(" ")}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
