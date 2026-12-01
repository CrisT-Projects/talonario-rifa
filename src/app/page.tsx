import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { TalonarioApp } from "@/components/TalonarioApp";
import type { Ticket } from "@/types/ticket";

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
      .select("expires_at")
      .eq("id", 1)
      .maybeSingle(),
    supabase.auth.getClaims(),
  ]);

  const initialTickets: Ticket[] = (ticketsResult.data as Ticket[] | null) ?? [];
  const initialExpiresAt =
    typeof settingsResult.data?.expires_at === "string"
      ? settingsResult.data.expires_at
      : null;
  const emailClaim = claimsResult.data?.claims?.email;
  const initialAdminEmail = typeof emailClaim === "string" ? emailClaim : null;
  const initialNowMs = Date.now();

  return {
    initialTickets,
    initialExpiresAt,
    initialAdminEmail,
    initialNowMs,
  };
}

async function TalonarioLoader() {
  const {
    initialTickets,
    initialAdminEmail,
    initialExpiresAt,
    initialNowMs,
  } = await loadInitialTalonarioData();

  return (
    <TalonarioApp
      initialTickets={initialTickets}
      initialAdminEmail={initialAdminEmail}
      initialExpiresAt={initialExpiresAt}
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
