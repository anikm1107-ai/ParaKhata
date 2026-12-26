export type LanguageCode = "en" | "bn" | "banglish";

export interface CatalogItem {
  id: string;
  name: string;
  aliases: string[];
  unit: "kg" | "L" | "pack" | "piece";
  unitPrice: number;
  category: string;
  inStock: boolean;
}

export interface OrderItem {
  name: string;
  qty: string;
  price: number;
  catalogItemId?: string;
  unitRateLabel?: string;
  priceSource?: "catalog" | "unlisted";
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  lane: string;
  language: LanguageCode;
  spaceId: string;
  dueAmount: number;
  advanceAmount: number;
  usualNote: string;
  lastOrderDate: string;
  lastItems: OrderItem[];
}

export interface ChatMessage {
  id: string;
  customerId: string;
  sender: "customer" | "system";
  text: string;
  timestamp: string;
  channel: "whatsapp" | "voice";
}

export interface OrderDraft {
  briefing: string;
  flaggedDue: number;
  items: OrderItem[];
  total: number;
  suggestedNote: string;
  detectedIntent: "order" | "payment";
  suggestedPaymentAmount?: number;
}

export interface DeliveryEntry {
  id: string;
  customerId: string;
  customerName: string;
  lane: string;
  itemsSummary: string;
  total: number;
  paidAmount: number;
  advanceApplied?: number;
  dueAdded: number;
  slot: string;
  status: "pending" | "out" | "delivered";
  date: string;
}

export interface MemoryItem {
  id: string;
  customerId: string;
  category: "order" | "payment" | "preference" | "promise";
  date: string;
  text: string;
}
