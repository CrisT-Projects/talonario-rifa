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

async function TalonarioLoader() {
  const supabase = await createClient();

  const [ticketsResult, claimsResult] = await Promise.all([
    supabase
      .from("tickets")
      .select("number, buyer_name, phone, is_paid, updated_at")
      .order("number", { ascending: true }),
    supabase.auth.getClaims(),
  ]);

  const initialTickets: Ticket[] = (ticketsResult.data as Ticket[] | null) ?? [];
  const emailClaim = claimsResult.data?.claims?.email;
  const initialAdminEmail = typeof emailClaim === "string" ? emailClaim : null;

  return (
    <TalonarioApp
      initialTickets={initialTickets}
      initialAdminEmail={initialAdminEmail}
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
