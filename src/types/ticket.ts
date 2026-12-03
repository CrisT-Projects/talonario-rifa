export interface RawTicketRow {
  number: string;
  buyer_name: string | null;
  phone: string | null;
  is_paid: boolean;
  updated_at: string;
}

export interface Ticket {
  number: string;
  is_occupied: boolean;
  buyer_name: string | null;
  phone: string | null;
  is_paid: boolean;
  updated_at: string;
}

export function normalizeTicket(
  row: RawTicketRow,
  includePrivate: boolean
): Ticket {
  const isOccupied = Boolean(row.buyer_name && row.buyer_name.trim());
  if (includePrivate) {
    return {
      number: row.number,
      is_occupied: isOccupied,
      buyer_name: row.buyer_name,
      phone: row.phone,
      is_paid: Boolean(row.is_paid),
      updated_at: row.updated_at,
    };
  }

  return {
    number: row.number,
    is_occupied: isOccupied,
    buyer_name: null,
    phone: null,
    is_paid: false,
    updated_at: row.updated_at,
  };
}

export interface RaffleSettings {
  expires_at: string | null;
  description: string | null;
  prize: string | null;
  ticket_price: string | null;
  draw_date: string | null;
  lottery_name: string | null;
  prize_image_url: string | null;
  payment_method: string | null;
  payment_key: string | null;
  payment_holder: string | null;
}

export const EMPTY_RAFFLE_SETTINGS: RaffleSettings = {
  expires_at: null,
  description: null,
  prize: null,
  ticket_price: null,
  draw_date: null,
  lottery_name: null,
  prize_image_url: null,
  payment_method: null,
  payment_key: null,
  payment_holder: null,
};
