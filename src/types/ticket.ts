export interface Ticket {
  number: string;
  buyer_name: string | null;
  phone: string | null;
  is_paid: boolean;
  updated_at: string;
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
