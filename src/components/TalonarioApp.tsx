"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Grid2x2,
  Lock,
  LogOut,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Ticket } from "@/types/ticket";
import { TicketCard } from "@/components/TicketCard";
import { ReserveModal } from "@/components/ReserveModal";
import { AdminEditModal } from "@/components/AdminEditModal";
import { AdminLoginModal } from "@/components/AdminLoginModal";
import { StatsPanel } from "@/components/StatsPanel";

interface TalonarioAppProps {
  initialTickets: Ticket[];
  initialAdminEmail: string | null;
}

type ActiveTab = "grid" | "stats";
type GridFilter = "all" | "available" | "occupied" | "paid" | "pending";

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "info" | "error";
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function TalonarioApp({
  initialTickets,
  initialAdminEmail,
}: TalonarioAppProps) {
  const supabase = useMemo(() => createClient(), []);

  const [tickets, setTickets] = useState<Ticket[]>(initialTickets);
  const [adminEmail, setAdminEmail] = useState<string | null>(initialAdminEmail);
  const [activeTab, setActiveTab] = useState<ActiveTab>("grid");
  const [filter, setFilter] = useState<GridFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearch = useDeferredValue(searchQuery);

  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "connected" | "reconnecting"
  >("connecting");

  const [reserveTarget, setReserveTarget] = useState<Ticket | null>(null);
  const [editTarget, setEditTarget] = useState<Ticket | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isAdmin = Boolean(adminEmail);

  const showToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 3600);
    },
    []
  );

  // Sync latest tickets (used on mount fallback or reconnect)
  const refreshTickets = useCallback(async () => {
    const { data, error } = await supabase
      .from("tickets")
      .select("number, buyer_name, phone, is_paid, updated_at")
      .order("number", { ascending: true });

    if (!error && data) {
      setTickets(data as Ticket[]);
    }
  }, [supabase]);

  // Listen to auth changes (login / logout / session refresh)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextEmail = session?.user?.email ?? null;
      setAdminEmail(nextEmail);
      if (!nextEmail) {
        setActiveTab("grid");
        setEditTarget(null);
        setFilter((current) =>
          current === "paid" || current === "pending" ? "all" : current
        );
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Subscribe to Supabase Realtime postgres_changes on public.tickets
  useEffect(() => {
    const channel = supabase
      .channel("tickets-live-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tickets",
        },
        (payload) => {
          if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
            const updated = payload.new as Ticket;
            setTickets((prev) =>
              prev.map((item) =>
                item.number === updated.number ? updated : item
              )
            );
            setEditTarget((current) =>
              current && current.number === updated.number ? updated : current
            );
          } else if (payload.eventType === "DELETE") {
            const removed = payload.old as Partial<Ticket>;
            if (removed.number) {
              setTickets((prev) =>
                prev.filter((item) => item.number !== removed.number)
              );
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setRealtimeStatus("reconnecting");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase]);

  // Summary metrics
  const stats = useMemo(() => {
    let occupied = 0;
    let paid = 0;
    for (const ticket of tickets) {
      if (ticket.buyer_name && ticket.buyer_name.trim()) {
        occupied += 1;
        if (ticket.is_paid) paid += 1;
      }
    }
    const total = tickets.length || 100;
    const available = total - occupied;
    const pending = occupied - paid;
    const percentage = Math.round((occupied / total) * 100);
    return { total, occupied, available, paid, pending, percentage };
  }, [tickets]);

  // Filtered tickets for the main 00-99 grid
  const { visibleTickets, matchingNumbers } = useMemo(() => {
    const normalizedSearch = normalizeText(deferredSearch);
    const matched = new Set<string>();

    const filtered = tickets.filter((ticket) => {
      const isOccupied = Boolean(ticket.buyer_name && ticket.buyer_name.trim());

      if (filter === "available" && isOccupied) return false;
      if (filter === "occupied" && !isOccupied) return false;
      if (filter === "paid" && (!isOccupied || !ticket.is_paid)) return false;
      if (filter === "pending" && (!isOccupied || ticket.is_paid)) return false;

      if (!normalizedSearch) return true;

      const nameMatches = ticket.buyer_name
        ? normalizeText(ticket.buyer_name).includes(normalizedSearch)
        : false;
      const numberMatches = ticket.number.includes(normalizedSearch);

      if (nameMatches || numberMatches) {
        matched.add(ticket.number);
        return true;
      }
      return false;
    });

    return { visibleTickets: filtered, matchingNumbers: matched };
  }, [tickets, filter, deferredSearch]);

  const handleSelectTicket = useCallback(
    (ticket: Ticket) => {
      const isOccupied = Boolean(ticket.buyer_name && ticket.buyer_name.trim());
      if (!isOccupied) {
        setReserveTarget(ticket);
      } else if (isAdmin) {
        setEditTarget(ticket);
      }
    },
    [isAdmin]
  );

  const handleReserveTicket = useCallback(
    async (
      ticketNumber: string,
      buyerName: string,
      phone: string | null
    ): Promise<{ ok: boolean; error?: string }> => {
      const { data, error } = await supabase
        .from("tickets")
        .update({
          buyer_name: buyerName,
          phone,
          is_paid: false,
        })
        .eq("number", ticketNumber)
        .is("buyer_name", null)
        .select("number, buyer_name, phone, is_paid, updated_at");

      if (error) {
        return {
          ok: false,
          error: "Ocurrió un error al reservar el número. Intenta nuevamente.",
        };
      }

      if (!data || data.length === 0) {
        await refreshTickets();
        return {
          ok: false,
          error:
            "Este número acaba de ser reservado por otra persona. Elige otro disponible.",
        };
      }

      const updated = data[0] as Ticket;
      setTickets((prev) =>
        prev.map((item) => (item.number === updated.number ? updated : item))
      );
      showToast(`¡Número #${ticketNumber} reservado para ${buyerName}!`);
      return { ok: true };
    },
    [supabase, refreshTickets, showToast]
  );

  const handleAdminUpdate = useCallback(
    async (
      ticketNumber: string,
      payload: { buyer_name: string; phone: string | null; is_paid: boolean }
    ): Promise<{ ok: boolean; error?: string }> => {
      const { data, error } = await supabase
        .from("tickets")
        .update({
          buyer_name: payload.buyer_name,
          phone: payload.phone,
          is_paid: payload.is_paid,
        })
        .eq("number", ticketNumber)
        .select("number, buyer_name, phone, is_paid, updated_at");

      if (error || !data || data.length === 0) {
        return {
          ok: false,
          error:
            "No tienes permisos o tu sesión expiró. Vuelve a iniciar sesión como administrador.",
        };
      }

      const updated = data[0] as Ticket;
      setTickets((prev) =>
        prev.map((item) => (item.number === updated.number ? updated : item))
      );
      showToast(`Cambios guardados en el número #${ticketNumber}.`);
      return { ok: true };
    },
    [supabase, showToast]
  );

  const handleAdminRelease = useCallback(
    async (ticketNumber: string): Promise<{ ok: boolean; error?: string }> => {
      const { data, error } = await supabase
        .from("tickets")
        .update({
          buyer_name: null,
          phone: null,
          is_paid: false,
        })
        .eq("number", ticketNumber)
        .select("number, buyer_name, phone, is_paid, updated_at");

      if (error || !data || data.length === 0) {
        return {
          ok: false,
          error: "No se pudo liberar el número. Verifica tu sesión de administrador.",
        };
      }

      const updated = data[0] as Ticket;
      setTickets((prev) =>
        prev.map((item) => (item.number === updated.number ? updated : item))
      );
      showToast(`Número #${ticketNumber} liberado y disponible nuevamente.`, "info");
      return { ok: true };
    },
    [supabase, showToast]
  );

  const handleAdminLogin = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        return {
          ok: false,
          error: "Credenciales incorrectas. Verifica tu correo y contraseña.",
        };
      }

      setAdminEmail(data.user.email ?? email);
      showToast("Modo Administrador activado.", "success");
      return { ok: true };
    },
    [supabase, showToast]
  );

  const handleAdminLogout = useCallback(async () => {
    await supabase.auth.signOut();
    setAdminEmail(null);
    setActiveTab("grid");
    setEditTarget(null);
    if (filter === "paid" || filter === "pending") {
      setFilter("all");
    }
    showToast("Sesión de administrador cerrada.", "info");
  }, [supabase, filter, showToast]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <TicketIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  Talonario Digital de Rifas
                </h1>
                <span
                  title={
                    realtimeStatus === "connected"
                      ? "Sincronización en vivo activa"
                      : "Conectando en tiempo real..."
                  }
                  className={[
                    "hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline-flex",
                    realtimeStatus === "connected"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700",
                  ].join(" ")}
                >
                  <Radio
                    className={[
                      "h-3 w-3",
                      realtimeStatus === "connected" ? "animate-pulse" : "",
                    ].join(" ")}
                  />
                  {realtimeStatus === "connected" ? "En vivo" : "Sincronizando"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Elige tu número de la suerte del 00 al 99
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin ? (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 md:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin: {adminEmail}
                </span>
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Acceso Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Admin Active Banner */}
        {isAdmin ? (
          <div className="flex flex-col items-start justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-sm text-indigo-950 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-indigo-600" />
              <p>
                <span className="font-bold">Modo Edición Activo:</span> Haz clic
                en cualquier número ocupado (★) para editar datos, marcar{" "}
                <span className="font-semibold text-emerald-700">Pagado</span> o
                liberar el boleto.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold text-indigo-700 shadow-2xs">
              {stats.paid} pagados · {stats.pending} pendientes
            </span>
          </div>
        ) : null}

        {/* Top Progress Summary & Navigation Tabs (Admin Only) */}
        {isAdmin ? (
          <div className="flex flex-col gap-4 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Progress Overview */}
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-bold text-slate-900">
                    {stats.occupied} / {stats.total} números elegidos
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    ({stats.available} disponibles)
                  </span>
                </div>
                <span className="font-mono text-sm font-extrabold text-indigo-700">
                  {stats.percentage}%
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-valuenow={stats.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progreso de números elegidos"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-amber-500 transition-all duration-500 ease-out"
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
            </div>

            {/* View Switcher Tabs */}
            <div
              className="inline-flex shrink-0 rounded-2xl bg-slate-100 p-1"
              role="tablist"
              aria-label="Vistas del talonario"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "grid"}
                onClick={() => setActiveTab("grid")}
                className={[
                  "inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all sm:flex-initial",
                  activeTab === "grid"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                <Grid2x2 className="h-4 w-4" />
                Talonario 00–99
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "stats"}
                onClick={() => setActiveTab("stats")}
                className={[
                  "inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all sm:flex-initial",
                  activeTab === "stats"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                <BarChart3 className="h-4 w-4" />
                Estadísticas
              </button>
            </div>
          </div>
        ) : null}

        {/* Tab Panel Content */}
        {activeTab === "stats" && isAdmin ? (
          <StatsPanel
            tickets={tickets}
            isAdmin={isAdmin}
            onSelectTicket={handleSelectTicket}
          />
        ) : (
          <section className="space-y-4" aria-label="Cuadrícula de números 00 al 99">
            {/* Quick Search + Filter Bar + Legend */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: "all",
                      label: isAdmin ? `Todos (${stats.total})` : "Todos",
                    },
                    {
                      id: "available",
                      label: isAdmin
                        ? `Disponibles (${stats.available})`
                        : "Disponibles",
                    },
                    {
                      id: "occupied",
                      label: isAdmin ? `Elegidos (${stats.occupied})` : "Elegidos",
                    },
                    ...(isAdmin
                      ? [
                          { id: "paid", label: `Pagados (${stats.paid})` },
                          { id: "pending", label: `Pendientes (${stats.pending})` },
                        ]
                      : []),
                  ] as { id: GridFilter; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={[
                      "cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                      filter === item.id
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
                    ].join(" ")}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por nombre o número..."
                  aria-label="Filtrar cuadrícula por nombre o número"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Limpiar filtro"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-dashed border-slate-400 bg-white" />
                Disponible (haz clic para reservar)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                Ocupado / Reservado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-emerald-400 bg-emerald-100" />
                Pagado
              </span>
            </div>

            {/* Responsive 00 - 99 Grid */}
            {visibleTickets.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No hay números que coincidan con tu filtro.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setSearchQuery("");
                  }}
                  className="mt-3 cursor-pointer rounded-xl bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  Mostrar los 100 números
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 sm:gap-3 md:grid-cols-8 lg:grid-cols-10">
                {visibleTickets.map((ticket) => (
                  <TicketCard
                    key={ticket.number}
                    ticket={ticket}
                    isAdmin={isAdmin}
                    isHighlighted={
                      deferredSearch.trim().length > 0 &&
                      matchingNumbers.has(ticket.number)
                    }
                    onSelect={handleSelectTicket}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Modals */}
      {reserveTarget ? (
        <ReserveModal
          key={reserveTarget.number}
          ticket={reserveTarget}
          onClose={() => setReserveTarget(null)}
          onReserve={handleReserveTicket}
        />
      ) : null}

      {editTarget ? (
        <AdminEditModal
          key={editTarget.number}
          ticket={editTarget}
          onClose={() => setEditTarget(null)}
          onUpdate={handleAdminUpdate}
          onRelease={handleAdminRelease}
        />
      ) : null}

      {loginOpen ? (
        <AdminLoginModal
          onClose={() => setLoginOpen(false)}
          onLogin={handleAdminLogin}
        />
      ) : null}

      {/* Toast Notification */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={[
            "fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl",
            toast.tone === "success"
              ? "bg-emerald-600"
              : toast.tone === "error"
                ? "bg-rose-600"
                : "bg-slate-900",
          ].join(" ")}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      ) : null}
    </div>
  );
}
