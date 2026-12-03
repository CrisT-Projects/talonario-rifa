import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { TalonarioApp } from "@/components/TalonarioApp";
import {
  EMPTY_RAFFLE_SETTINGS,
  normalizeTicket,
  type RaffleSettings,
  type RawTicketRow,
  type Ticket,
} from "@/types/ticket";

function TalonarioSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-24 animate-pulse rounded-3xl bg-white shadow-2xs" />
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 sm:gap-3 md:grid-cols-8 lg:grid-cols-10">
          {Array.from({ length: 40 }).map((_, index) => (
            <div
              key={index}
              className="h-[104px] animate-pulse rounded-2xl bg-white shadow-2xs"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

async function loadInitialTalonarioData() {
  const supabase = await createClient();

  const [ticketsResult, settingsResult, claimsResult] = await Promise.all([
    supabase
      .from("tickets")
      .select("number, buyer_name, phone, is_paid, updated_at")
      .order("number", { ascending: true }),
    supabase
      .from("raffle_settings")
      .select(
        "expires_at, description, prize, ticket_price, draw_date, lottery_name, prize_image_url, payment_method, payment_key, payment_holder"
      )
      .eq("id", 1)
      .maybeSingle(),
    supabase.auth.getClaims(),
  ]);

  const emailClaim = claimsResult.data?.claims?.email;
  const initialAdminEmail = typeof emailClaim === "string" ? emailClaim : null;
  const isAdmin = Boolean(initialAdminEmail);

  const rawTickets = (ticketsResult.data as RawTicketRow[] | null) ?? [];
  const initialTickets: Ticket[] = rawTickets.map((row) =>
    normalizeTicket(row, isAdmin)
  );

  const raw = settingsResult.data;
  const initialSettings: RaffleSettings = raw
    ? {
        expires_at: typeof raw.expires_at === "string" ? raw.expires_at : null,
        description: typeof raw.description === "string" ? raw.description : null,
        prize: typeof raw.prize === "string" ? raw.prize : null,
        ticket_price:
          typeof raw.ticket_price === "string" ? raw.ticket_price : null,
        draw_date: typeof raw.draw_date === "string" ? raw.draw_date : null,
        lottery_name:
          typeof raw.lottery_name === "string" ? raw.lottery_name : null,
        prize_image_url:
          typeof raw.prize_image_url === "string" ? raw.prize_image_url : null,
        payment_method:
          typeof raw.payment_method === "string" ? raw.payment_method : null,
        payment_key:
          typeof raw.payment_key === "string" ? raw.payment_key : null,
        payment_holder:
          typeof raw.payment_holder === "string" ? raw.payment_holder : null,
      }
    : EMPTY_RAFFLE_SETTINGS;

  const initialNowMs = Date.now();

  return {
    initialTickets,
    initialSettings,
    initialAdminEmail,
    initialNowMs,
  };
}

async function TalonarioLoader() {
  const {
    initialTickets,
    initialSettings,
    initialAdminEmail,
    initialNowMs,
  } = await loadInitialTalonarioData();

  return (
    <TalonarioApp
      initialTickets={initialTickets}
      initialSettings={initialSettings}
      initialAdminEmail={initialAdminEmail}
      initialNowMs={initialNowMs}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<TalonarioSkeleton />}>
      <TalonarioLoader />
    </Suspense>
  );
}
