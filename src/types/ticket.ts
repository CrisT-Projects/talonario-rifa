export interface Ticket {
  number: string;
  buyer_name: string | null;
  phone: string | null;
  is_paid: boolean;
  updated_at: string;
}
