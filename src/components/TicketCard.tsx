"use client";

import { memo } from "react";
import { CheckCircle2, Clock, Lock, Pencil, Star } from "lucide-react";
import type { Ticket } from "@/types/ticket";

interface TicketCardProps {
  ticket: Ticket;
  isAdmin: boolean;
  isHighlighted: boolean;
  onSelect: (ticket: Ticket) => void;
}

function TicketCardComponent({
  ticket,
  isAdmin,
  isHighlighted,
  onSelect,
}: TicketCardProps) {
  const isOccupied = Boolean(ticket.buyer_name && ticket.buyer_name.trim());
  const isClickable = !isOccupied || isAdmin;

  const handleClick = () => {
    if (!isClickable) return;
    onSelect(ticket);
  };

  if (isOccupied) {
    const isPaid = ticket.is_paid;

    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={!isClickable}
        title={
          isAdmin
            ? `Editar #${ticket.number} — ${ticket.buyer_name}${
                ticket.phone ? ` (${ticket.phone})` : ""
              }`
            : `#${ticket.number} reservado por ${ticket.buyer_name}`
        }
        aria-label={
          isAdmin
            ? `Editar número ${ticket.number}, reservado por ${ticket.buyer_name}`
            : `Número ${ticket.number}, ocupado por ${ticket.buyer_name}`
        }
        className={[
          "group relative flex min-h-[104px] flex-col items-center justify-between rounded-2xl border p-2.5 text-center transition-all duration-200 select-none",
          isPaid
            ? "border-emerald-300/90 bg-gradient-to-b from-emerald-50 to-emerald-100/70 text-emerald-950 shadow-xs"
            : "border-amber-300/90 bg-gradient-to-b from-amber-50 to-amber-100/75 text-amber-950 shadow-xs",
          isAdmin
            ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            : "cursor-default",
          isHighlighted
            ? "ring-2 ring-indigo-600 ring-offset-2 scale-[1.02] shadow-md"
            : "",
        ].join(" ")}
      >
        {/* Top row: prominent star + admin edit or public lock indicator */}
        <div className="flex w-full items-center justify-between">
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/25 text-amber-500"
            aria-hidden="true"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
          </span>

          {isAdmin ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-white/85 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 shadow-2xs transition-colors group-hover:bg-indigo-600 group-hover:text-white">
              <Pencil className="h-2.5 w-2.5" />
            </span>
          ) : (
            <Lock
              className="h-3 w-3 text-amber-700/45"
              aria-hidden="true"
            />
          )}
        </div>

        {/* Ticket Number with featured Star badge */}
        <div className="my-0.5 flex flex-col items-center">
          <span className="font-mono text-xl font-extrabold leading-none tracking-tight sm:text-2xl">
            {ticket.number}
          </span>
        </div>

        {/* Participant Name + Admin payment badge */}
        <div className="flex w-full flex-col items-center gap-1">
          <span className="w-full truncate text-[11px] font-semibold leading-tight text-slate-800 sm:text-xs">
            {ticket.buyer_name}
          </span>

          {isAdmin ? (
            <span
              className={[
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                isPaid
                  ? "bg-emerald-600 text-white"
                  : "bg-amber-200/90 text-amber-900",
              ].join(" ")}
            >
              {isPaid ? (
                <>
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  Pagado
                </>
              ) : (
                <>
                  <Clock className="h-2.5 w-2.5" />
                  Pendiente
                </>
              )}
            </span>
          ) : null}
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`Reservar número #${ticket.number}`}
      aria-label={`Número ${ticket.number}, disponible. Haz clic para reservar`}
      className={[
        "group relative flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 bg-white p-2.5 text-center shadow-2xs transition-all duration-200 select-none",
        "hover:-translate-y-0.5 hover:border-solid hover:border-indigo-400 hover:bg-indigo-50/50 hover:shadow-md",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2",
        isHighlighted
          ? "ring-2 ring-indigo-600 ring-offset-2"
          : "",
      ].join(" ")}
    >
      <span className="font-mono text-2xl font-bold tracking-tight text-slate-800 transition-colors group-hover:text-indigo-700 sm:text-[26px]">
        {ticket.number}
      </span>
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
        Disponible
      </span>
    </button>
  );
}

export const TicketCard = memo(TicketCardComponent);
