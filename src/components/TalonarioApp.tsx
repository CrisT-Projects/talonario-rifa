"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gift,
  Grid2x2,
  Lock,
  LogOut,
  Radio,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  clearKeepSessionPreference,
  isExpiredEphemeralSession,
  setKeepSessionPreference,
} from "@/lib/supabase/session-persistence";
import {
  normalizeTicket,
  type RaffleSettings,
  type RawTicketRow,
  type Ticket,
} from "@/types/ticket";
import { TicketCard } from "@/components/TicketCard";
import { ReserveModal } from "@/components/ReserveModal";
import { AdminEditModal } from "@/components/AdminEditModal";
import { AdminLoginModal } from "@/components/AdminLoginModal";
import { StatsPanel } from "@/components/StatsPanel";
import { ShareModal } from "@/components/ShareModal";
import { ExpirationModal } from "@/components/ExpirationModal";
import { RaffleInfoCard, hasRaffleInfo } from "@/components/RaffleInfoCard";
import {
  RaffleDetailsModal,
  type RaffleDetailsInput,
} from "@/components/RaffleDetailsModal";

interface TalonarioAppProps {
  initialTickets: Ticket[];
  initialSettings: RaffleSettings;
  initialAdminEmail: string | null;
  initialNowMs: number;
}

type ActiveTab = "grid" | "stats";
type GridFilter = "all" | "available" | "occupied" | "paid" | "pending";

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "info" | "error";
}

const RAFFLE_IMAGES_BUCKET = "raffle-images";

function extractStoragePathFromPublicUrl(url: string | null): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${RAFFLE_IMAGES_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatExpirationDate(iso: string): string {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function formatTimeRemaining(diffMs: number): string {
  if (diffMs <= 0) return "Cerrado";
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return totalMinutes === 1 ? "Cierra en 1 min" : `Cierra en ${totalMinutes} min`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0
      ? `Cierra en ${totalHours}h ${remMinutes}m`
      : `Cierra en ${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0
    ? `Cierra en ${days}d ${remHours}h`
    : `Cierra en ${days}d`;
}

export function TalonarioApp({
  initialTickets,
  initialSettings,
  initialAdminEmail,
  initialNowMs,
}: TalonarioAppProps) {
  const supabase = useMemo(() => createClient(), []);

  const [tickets, setTickets] = useState<Ticket[]>(initialTickets);
  const [settings, setSettings] = useState<RaffleSettings>(initialSettings);
  const [adminEmail, setAdminEmail] = useState<string | null>(initialAdminEmail);
  const [nowMs, setNowMs] = useState<number>(initialNowMs);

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
  const [expirationOpen, setExpirationOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isAdmin = Boolean(adminEmail);
  const isAdminRef = useRef(isAdmin);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  const expiresAt = settings.expires_at;
  const expiresAtMs = expiresAt ? new Date(expiresAt).getTime() : null;
  const isExpired = expiresAtMs !== null && nowMs >= expiresAtMs;
  const remainingMs = expiresAtMs !== null ? expiresAtMs - nowMs : null;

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

  // Sync latest tickets with privacy enforced for non-admins
  const refreshTickets = useCallback(
    async (includePrivate: boolean) => {
      const { data, error } = await supabase
        .from("tickets")
        .select("number, buyer_name, phone, is_paid, updated_at")
        .order("number", { ascending: true });

      if (!error && data) {
        setTickets(
          (data as RawTicketRow[]).map((row) =>
            normalizeTicket(row, includePrivate)
          )
        );
      }
    },
    [supabase]
  );

  // End ephemeral admin sessions automatically if the browser was closed and reopened
  useEffect(() => {
    if (!initialAdminEmail) return;
    if (!isExpiredEphemeralSession()) return;

    void supabase.auth.signOut().then(() => {
      clearKeepSessionPreference();
      setAdminEmail(null);
      setActiveTab("grid");
      setTickets((prev) =>
        prev.map((item) => ({
          ...item,
          buyer_name: null,
          phone: null,
          is_paid: false,
        }))
      );
    });
  }, [initialAdminEmail, supabase]);

  // Keep local clock synchronized and lock automatically right when expiration hits
  useEffect(() => {
    if (!expiresAtMs) return;

    const msUntilExpiry = expiresAtMs - Date.now();
    if (msUntilExpiry <= 0) {
      const syncTimer = window.setTimeout(() => {
        setNowMs(Date.now());
        setReserveTarget(null);
        setEditTarget(null);
      }, 0);
      return () => window.clearTimeout(syncTimer);
    }

    const intervalMs = msUntilExpiry <= 120_000 ? 1_000 : 15_000;
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expiresAtMs) {
        setReserveTarget(null);
        setEditTarget(null);
        window.clearInterval(intervalId);
      }
    }, intervalMs);

    const exactTimeoutId =
      msUntilExpiry <= 2_147_483_647
        ? window.setTimeout(() => {
            setNowMs(Date.now());
            setReserveTarget(null);
            setEditTarget(null);
          }, msUntilExpiry + 50)
        : null;

    return () => {
      window.clearInterval(intervalId);
      if (exactTimeoutId !== null) window.clearTimeout(exactTimeoutId);
    };
  }, [expiresAtMs]);

  // Listen to auth changes (login / logout / session refresh)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const nextEmail = session?.user?.email ?? null;
      const wasAdmin = isAdminRef.current;
      isAdminRef.current = Boolean(nextEmail);
      setAdminEmail(nextEmail);

      if (!nextEmail) {
        setActiveTab("grid");
        setEditTarget(null);
        setExpirationOpen(false);
        setDetailsOpen(false);
        setFilter((current) =>
          current === "paid" || current === "pending" ? "all" : current
        );
        if (wasAdmin) {
          setTickets((prev) =>
            prev.map((item) => ({
              ...item,
              buyer_name: null,
              phone: null,
              is_paid: false,
            }))
          );
        }
      } else if (!wasAdmin && event === "SIGNED_IN") {
        void refreshTickets(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, refreshTickets]);

  // Subscribe to Supabase Realtime postgres_changes on public.tickets & public.raffle_settings
  useEffect(() => {
    const channel = supabase
      .channel("talonario-live-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tickets",
        },
        (payload) => {
          if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
            const raw = payload.new as RawTicketRow;
            const updated = normalizeTicket(raw, isAdminRef.current);
            setTickets((prev) =>
              prev.map((item) =>
                item.number === updated.number ? updated : item
              )
            );
            setEditTarget((current) =>
              current && current.number === updated.number ? updated : current
            );
          } else if (payload.eventType === "DELETE") {
            const removed = payload.old as Partial<RawTicketRow>;
            if (removed.number) {
              setTickets((prev) =>
                prev.filter((item) => item.number !== removed.number)
              );
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "raffle_settings",
          filter: "id=eq.1",
        },
        (payload) => {
          if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
            const row = payload.new as Partial<RaffleSettings>;
            const nextExpires = row.expires_at ?? null;
            setSettings((prev) => ({
              expires_at: nextExpires,
              description:
                row.description !== undefined
                  ? row.description
                  : prev.description,
              prize: row.prize !== undefined ? row.prize : prev.prize,
              ticket_price:
                row.ticket_price !== undefined
                  ? row.ticket_price
                  : prev.ticket_price,
              draw_date:
                row.draw_date !== undefined ? row.draw_date : prev.draw_date,
              lottery_name:
                row.lottery_name !== undefined
                  ? row.lottery_name
                  : prev.lottery_name,
              prize_image_url:
                row.prize_image_url !== undefined
                  ? row.prize_image_url
                  : prev.prize_image_url,
              payment_method:
                row.payment_method !== undefined
                  ? row.payment_method
                  : prev.payment_method,
              payment_key:
                row.payment_key !== undefined
                  ? row.payment_key
                  : prev.payment_key,
              payment_holder:
                row.payment_holder !== undefined
                  ? row.payment_holder
                  : prev.payment_holder,
            }));
            setNowMs(Date.now());
            if (nextExpires && new Date(nextExpires).getTime() <= Date.now()) {
              setReserveTarget(null);
              setEditTarget(null);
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
      if (ticket.is_occupied) {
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
      const isOccupied = ticket.is_occupied;

      if (filter === "available" && isOccupied) return false;
      if (filter === "occupied" && !isOccupied) return false;
      if (filter === "paid" && (!isOccupied || !ticket.is_paid)) return false;
      if (filter === "pending" && (!isOccupied || ticket.is_paid)) return false;

      if (!normalizedSearch) return true;

      const numberMatches = ticket.number.includes(normalizedSearch);
      const nameMatches =
        isAdmin && ticket.buyer_name
          ? normalizeText(ticket.buyer_name).includes(normalizedSearch)
          : false;

      if (nameMatches || numberMatches) {
        matched.add(ticket.number);
        return true;
      }
      return false;
    });

    return { visibleTickets: filtered, matchingNumbers: matched };
  }, [tickets, filter, deferredSearch, isAdmin]);

  const handleSelectTicket = useCallback(
    (ticket: Ticket) => {
      if (isExpired) return;
      if (!ticket.is_occupied) {
        setReserveTarget(ticket);
      } else if (isAdmin) {
        setEditTarget(ticket);
      }
    },
    [isAdmin, isExpired]
  );

  const handleReserveTicket = useCallback(
    async (
      ticketNumber: string,
      buyerName: string,
      phone: string | null
    ): Promise<{ ok: boolean; error?: string }> => {
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
        setNowMs(Date.now());
        return {
          ok: false,
          error:
            "El talonario ya cerró porque alcanzó su fecha límite de participación.",
        };
      }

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
          error:
            "No se pudo reservar el número. Es posible que el talonario haya cerrado.",
        };
      }

      if (!data || data.length === 0) {
        await refreshTickets(isAdminRef.current);
        return {
          ok: false,
          error:
            "Este número ya no está disponible o el talonario cerró por fecha límite.",
        };
      }

      const updated = normalizeTicket(data[0] as RawTicketRow, isAdminRef.current);
      setTickets((prev) =>
        prev.map((item) => (item.number === updated.number ? updated : item))
      );
      showToast(`¡Número #${ticketNumber} reservado con éxito!`);
      return { ok: true };
    },
    [supabase, expiresAt, refreshTickets, showToast]
  );

  const handleAdminUpdate = useCallback(
    async (
      ticketNumber: string,
      payload: { buyer_name: string; phone: string | null; is_paid: boolean }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
        setNowMs(Date.now());
        return {
          ok: false,
          error:
            "El talonario está bloqueado por fecha de expiración. Cambia o quita la fecha límite para editar.",
        };
      }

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
            "No se pudieron guardar los cambios. Verifica tu sesión o si la fecha de cierre ya expiró.",
        };
      }

      const updated = normalizeTicket(data[0] as RawTicketRow, true);
      setTickets((prev) =>
        prev.map((item) => (item.number === updated.number ? updated : item))
      );
      showToast(`Cambios guardados en el número #${ticketNumber}.`);
      return { ok: true };
    },
    [supabase, expiresAt, showToast]
  );

  const handleAdminRelease = useCallback(
    async (ticketNumber: string): Promise<{ ok: boolean; error?: string }> => {
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
        setNowMs(Date.now());
        return {
          ok: false,
          error:
            "El talonario está bloqueado por fecha de expiración. Cambia o quita la fecha límite para liberar.",
        };
      }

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
          error:
            "No se pudo liberar el número. Verifica tu sesión o si la fecha de cierre ya expiró.",
        };
      }

      const updated = normalizeTicket(data[0] as RawTicketRow, true);
      setTickets((prev) =>
        prev.map((item) => (item.number === updated.number ? updated : item))
      );
      showToast(`Número #${ticketNumber} liberado y disponible nuevamente.`, "info");
      return { ok: true };
    },
    [supabase, expiresAt, showToast]
  );

  const handleSaveExpiration = useCallback(
    async (
      nextExpiresAt: string | null
    ): Promise<{ ok: boolean; error?: string }> => {
      const { data, error } = await supabase
        .from("raffle_settings")
        .update({ expires_at: nextExpiresAt })
        .eq("id", 1)
        .select("expires_at");

      if (error || !data || data.length === 0) {
        return {
          ok: false,
          error:
            "No se pudo guardar la configuración. Verifica que tengas sesión de administrador activa.",
        };
      }

      const savedValue = (data[0] as { expires_at: string | null }).expires_at;
      setSettings((prev) => ({ ...prev, expires_at: savedValue }));
      setNowMs(Date.now());

      if (savedValue) {
        showToast(
          `Fecha límite configurada: ${formatExpirationDate(savedValue)}.`
        );
      } else {
        showToast("Fecha límite eliminada. El talonario está abierto.", "info");
      }

      return { ok: true };
    },
    [supabase, showToast]
  );

  const handleSaveRaffleDetails = useCallback(
    async (
      input: RaffleDetailsInput
    ): Promise<{ ok: boolean; error?: string }> => {
      const previousImageUrl = settings.prize_image_url;
      let nextImageUrl: string | null = input.removeImage
        ? null
        : previousImageUrl;

      if (input.imageFile) {
        const rawExt = input.imageFile.name.split(".").pop()?.toLowerCase() ?? "jpg";
        const safeExt = /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : "jpg";
        const filePath = `prize-${Date.now()}.${safeExt}`;

        const { error: uploadError } = await supabase.storage
          .from(RAFFLE_IMAGES_BUCKET)
          .upload(filePath, input.imageFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: input.imageFile.type,
          });

        if (uploadError) {
          return {
            ok: false,
            error:
              "No se pudo subir la imagen. Verifica que pese menos de 5 MB e intenta nuevamente.",
          };
        }

        const { data: urlData } = supabase.storage
          .from(RAFFLE_IMAGES_BUCKET)
          .getPublicUrl(filePath);
        nextImageUrl = urlData.publicUrl;
      }

      const { data, error } = await supabase
        .from("raffle_settings")
        .update({
          prize: input.prize,
          description: input.description,
          ticket_price: input.ticket_price,
          draw_date: input.draw_date,
          lottery_name: input.lottery_name,
          payment_method: input.payment_method,
          payment_key: input.payment_key,
          payment_holder: input.payment_holder,
          prize_image_url: nextImageUrl,
        })
        .eq("id", 1)
        .select(
          "expires_at, description, prize, ticket_price, draw_date, lottery_name, prize_image_url, payment_method, payment_key, payment_holder"
        );

      if (error || !data || data.length === 0) {
        return {
          ok: false,
          error:
            "No se pudo guardar la información de la rifa. Verifica tu sesión de administrador.",
        };
      }

      // Clean up replaced or removed image in storage (best-effort)
      if (previousImageUrl && previousImageUrl !== nextImageUrl) {
        const oldPath = extractStoragePathFromPublicUrl(previousImageUrl);
        if (oldPath) {
          void supabase.storage.from(RAFFLE_IMAGES_BUCKET).remove([oldPath]);
        }
      }

      setSettings(data[0] as RaffleSettings);
      showToast("Información de la rifa actualizada.");
      return { ok: true };
    },
    [supabase, settings.prize_image_url, showToast]
  );

  const handleAdminLogin = useCallback(
    async (
      email: string,
      password: string,
      keepSignedIn: boolean
    ): Promise<{ ok: boolean; error?: string }> => {
      // Set cookie persistence preference BEFORE signing in so auth cookies respect it
      setKeepSessionPreference(keepSignedIn);

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        clearKeepSessionPreference();
        return {
          ok: false,
          error: "Credenciales incorrectas. Verifica tu correo y contraseña.",
        };
      }

      isAdminRef.current = true;
      setAdminEmail(data.user.email ?? email);
      await refreshTickets(true);
      showToast(
        keepSignedIn
          ? "Modo Administrador activado (sesión guardada)."
          : "Modo Administrador activado (sesión temporal).",
        "success"
      );
      return { ok: true };
    },
    [supabase, refreshTickets, showToast]
  );

  const handleAdminLogout = useCallback(async () => {
    clearKeepSessionPreference();
    await supabase.auth.signOut();
    isAdminRef.current = false;
    setAdminEmail(null);
    setActiveTab("grid");
    setEditTarget(null);
    setExpirationOpen(false);
    setDetailsOpen(false);
    setTickets((prev) =>
      prev.map((item) => ({
        ...item,
        buyer_name: null,
        phone: null,
        is_paid: false,
      }))
    );
    if (filter === "paid" || filter === "pending") {
      setFilter("all");
    }
    showToast("Sesión de administrador cerrada.", "info");
  }, [supabase, filter, showToast]);

  const handleOpenShare = useCallback(() => {
    const currentUrl =
      typeof window !== "undefined" ? window.location.origin : "";
    setShareUrl(currentUrl);
  }, []);

  const infoConfigured = hasRaffleInfo(settings);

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
            {/* Share QR / WhatsApp button */}
            <button
              type="button"
              onClick={handleOpenShare}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition-colors hover:border-indigo-300 hover:bg-indigo-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Compartir</span>
            </button>

            {isAdmin ? (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 lg:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin: {adminEmail}
                </span>
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cerrar sesión</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Acceso Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Public Raffle Details Card (Prize, Description, Price, Draw Date, Lottery, Payment, Optional Image) */}
        <RaffleInfoCard
          settings={settings}
          isAdmin={isAdmin}
          onEdit={() => setDetailsOpen(true)}
        />

        {/* Raffle Expiration / Closed Status Banner */}
        {expiresAt ? (
          isExpired ? (
            <div
              role="status"
              className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-950 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-rose-950">
                    Talonario cerrado — Rifa expirada
                  </p>
                  <p className="text-xs text-rose-800">
                    La fecha límite venció el{" "}
                    <span className="font-semibold">
                      {formatExpirationDate(expiresAt)}
                    </span>
                    . Ya no se permiten nuevas reservas ni ediciones.
                  </p>
                </div>
              </div>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setExpirationOpen(true)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-rose-700"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Cambiar / Reabrir
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-2 rounded-2xl border border-amber-200/90 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs sm:text-sm">
                  <span className="font-bold">Cierre del talonario:</span>{" "}
                  {formatExpirationDate(expiresAt)}
                </p>
              </div>
              {remainingMs !== null ? (
                <span className="shrink-0 rounded-full bg-amber-200/80 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-950">
                  {formatTimeRemaining(remainingMs)}
                </span>
              ) : null}
            </div>
          )
        ) : null}

        {/* Admin Active Banner */}
        {isAdmin ? (
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-sm text-indigo-950 lg:flex-row lg:items-center">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-indigo-600" />
              <p>
                <span className="font-bold">Modo Administrador:</span>{" "}
                {isExpired
                  ? "El talonario está bloqueado por fecha de cierre. Modifica o quita la fecha límite para volver a editar."
                  : "Haz clic en cualquier número ocupado (★) para editar datos, marcar Pagado o liberar el boleto."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold text-indigo-700 shadow-2xs">
                {stats.paid} pagados · {stats.pending} pendientes
              </span>
              <button
                type="button"
                onClick={() => setDetailsOpen(true)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-indigo-700"
              >
                <Gift className="h-3.5 w-3.5" />
                {infoConfigured ? "Editar info rifa" : "Info de la rifa"}
              </button>
              <button
                type="button"
                onClick={() => setExpirationOpen(true)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-slate-800"
              >
                <CalendarClock className="h-3.5 w-3.5 text-amber-300" />
                {expiresAt ? "Editar cierre" : "Fecha de cierre"}
              </button>
            </div>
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
            isExpired={isExpired}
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
                      label: isAdmin ? `Elegidos (${stats.occupied})` : "Ocupados",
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
                  placeholder={
                    isAdmin
                      ? "Filtrar por nombre o número..."
                      : "Buscar número (00–99)..."
                  }
                  aria-label={
                    isAdmin
                      ? "Filtrar cuadrícula por nombre o número"
                      : "Buscar número del 00 al 99"
                  }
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
                {isExpired
                  ? "Sin reservar (cerrado)"
                  : "Disponible (haz clic para reservar)"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {isAdmin ? "Ocupado / Pendiente" : "Ocupado"}
              </span>
              {isAdmin ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border border-emerald-400 bg-emerald-100" />
                  Pagado
                </span>
              ) : null}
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
                    isExpired={isExpired}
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
          settings={settings}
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

      {detailsOpen && isAdmin ? (
        <RaffleDetailsModal
          settings={settings}
          onClose={() => setDetailsOpen(false)}
          onSave={handleSaveRaffleDetails}
        />
      ) : null}

      {expirationOpen && isAdmin ? (
        <ExpirationModal
          key={expiresAt ?? "no-expiration"}
          expiresAt={expiresAt}
          isExpired={isExpired}
          onClose={() => setExpirationOpen(false)}
          onSave={handleSaveExpiration}
        />
      ) : null}

      {shareUrl ? (
        <ShareModal
          url={shareUrl}
          settings={settings}
          isExpired={isExpired}
          onClose={() => setShareUrl(null)}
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
