"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Phone,
  Search,
  Star,
  Ticket as TicketIcon,
  Users,
  X,
} from "lucide-react";
import type { Ticket } from "@/types/ticket";

interface StatsPanelProps {
  tickets: Ticket[];
  isAdmin: boolean;
  isExpired: boolean;
  onSelectTicket: (ticket: Ticket) => void;
}

interface ParticipantGroup {
  key: string;
  displayName: string;
  phones: string[];
  tickets: Ticket[];
  paidCount: number;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function StatsPanel({
  tickets,
  isAdmin,
  isExpired,
  onSelectTicket,
}: StatsPanelProps) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const metrics = useMemo(() => {
    let occupied = 0;
    let paid = 0;
    const groupsMap = new Map<string, ParticipantGroup>();

    for (const ticket of tickets) {
      const name = ticket.buyer_name?.trim();
      if (!name) continue;

      occupied += 1;
      if (ticket.is_paid) paid += 1;

      const key = normalizeText(name);
      const existing = groupsMap.get(key);
      if (existing) {
        existing.tickets.push(ticket);
        if (ticket.is_paid) existing.paidCount += 1;
        if (ticket.phone && !existing.phones.includes(ticket.phone)) {
          existing.phones.push(ticket.phone);
        }
      } else {
        groupsMap.set(key, {
          key,
          displayName: name,
          phones: ticket.phone ? [ticket.phone] : [],
          tickets: [ticket],
          paidCount: ticket.is_paid ? 1 : 0,
        });
      }
    }

    const participants = Array.from(groupsMap.values()).sort((a, b) => {
      if (b.tickets.length !== a.tickets.length) {
        return b.tickets.length - a.tickets.length;
      }
      return a.displayName.localeCompare(b.displayName, "es");
    });

    const total = tickets.length || 100;
    const available = total - occupied;
    const pending = occupied - paid;
    const percentage = Math.round((occupied / total) * 100);

    return {
      total,
      occupied,
      available,
      paid,
      pending,
      percentage,
      participants,
    };
  }, [tickets]);

  const filteredParticipants = useMemo(() => {
    const normalized = normalizeText(deferredQuery);
    if (!normalized) return metrics.participants;

    return metrics.participants.filter((group) => {
      if (group.key.includes(normalized)) return true;
      return group.tickets.some((t) => t.number.includes(normalized));
    });
  }, [deferredQuery, metrics.participants]);

  return (
    <section className="space-y-6" aria-label="Estadísticas de la rifa">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Elegidos</span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {metrics.occupied}
            <span className="text-base font-semibold text-slate-400">
              {" "}
              / {metrics.total}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Disponibles</span>
            <TicketIcon className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-indigo-700 sm:text-3xl">
            {metrics.available}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Participantes</span>
            <Users className="h-4 w-4 text-violet-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {metrics.participants.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>{isAdmin ? "Pagados" : "Avance"}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          {isAdmin ? (
            <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-700 sm:text-3xl">
              {metrics.paid}
              <span className="text-sm font-semibold text-amber-600">
                {" "}
                ({metrics.pending} pend.)
              </span>
            </p>
          ) : (
            <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-700 sm:text-3xl">
              {metrics.percentage}%
            </p>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Progreso del talonario
            </h2>
            <p className="text-xs text-slate-500">
              Actualizado automáticamente en tiempo real
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 font-mono text-sm font-bold text-indigo-700">
            {metrics.percentage}% completado
          </span>
        </div>

        <div
          className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={metrics.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Porcentaje de números elegidos"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-amber-500 transition-all duration-500 ease-out"
            style={{ width: `${metrics.percentage}%` }}
          />
        </div>
      </div>

      {/* Instant Name Search & Participant List */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Buscador instantáneo de participantes
            </h2>
            <p className="text-xs text-slate-500">
              Escribe un nombre o un número (00–99) para ver a quién pertenece
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre o número..."
              aria-label="Buscar participante por nombre o número"
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-5">
          {metrics.participants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
              <Star className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Aún no hay números reservados
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cuando alguien elija un número del 00 al 99 aparecerá aquí al
                instante.
              </p>
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No se encontraron resultados para &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Prueba con otro nombre o número de dos dígitos.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredParticipants.map((group) => (
                <li
                  key={group.key}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {group.displayName}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                        {group.tickets.length}{" "}
                        {group.tickets.length === 1 ? "número" : "números"}
                      </span>
                    </div>
                    {isAdmin && group.phones.length > 0 ? (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="h-3 w-3" />
                        {group.phones.join(" · ")}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {group.tickets.map((ticket) => {
                      const canEdit = isAdmin && !isExpired;
                      const chipClass = [
                        "inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-mono text-xs font-bold transition-all",
                        ticket.is_paid
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-900",
                        canEdit
                          ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-xs"
                          : "cursor-default",
                      ].join(" ");

                      if (canEdit) {
                        return (
                          <button
                            key={ticket.number}
                            type="button"
                            onClick={() => onSelectTicket(ticket)}
                            title={`Editar #${ticket.number}`}
                            className={chipClass}
                          >
                            <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                            #{ticket.number}
                            {ticket.is_paid ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-600" />
                            )}
                          </button>
                        );
                      }

                      return (
                        <span key={ticket.number} className={chipClass}>
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          #{ticket.number}
                          {isAdmin ? (
                            ticket.is_paid ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-600" />
                            )
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
