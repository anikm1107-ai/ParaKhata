import {
  CatalogItem,
  Customer,
  MemoryItem,
  OrderDraft,
  OrderItem,
} from "@/types/khata";
import { SHOP_ID, SHOP_NAME } from "./mockData";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");

export function hasConfiguredBackend(): boolean {
  return API_BASE_URL.length > 0;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Backend error (${res.status}): ${body || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

const BN_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => BN_DIGITS[d] || d);
}

/**
 * Converts a quantity string (e.g., "500 g", "2 kg", "250 ml", "2 packs")
 * into a multiplier relative to the catalog item's base unit.
 */
export function parseQtyMultiplier(qtyStr: string, baseUnit: CatalogItem["unit"]): number {
  const normalized = normalizeDigits(qtyStr).toLowerCase().trim();
  const numMatch = normalized.match(/(\d+(?:\.\d+)?)/);
  const value = numMatch ? Number(numMatch[1]) : 1;

  if (baseUnit === "kg" && (/\bg\b|\bgm\b|\bgram/.test(normalized) || normalized.includes("গ্রাম"))) {
    return value / 1000;
  }
  if (baseUnit === "L" && (/\bml\b/.test(normalized) || normalized.includes("মিলি"))) {
    return value / 1000;
  }
  return value;
}

export function findCatalogItem(
  nameOrId: string,
  catalog: CatalogItem[],
  catalogItemId?: string
): CatalogItem | undefined {
  if (catalogItemId) {
    const byId = catalog.find((c) => c.id === catalogItemId);
    if (byId) return byId;
  }
  const needle = nameOrId.toLowerCase().trim();
  if (!needle) return undefined;

  // 1. Exact name match
  const exactName = catalog.find((c) => c.name.toLowerCase() === needle);
  if (exactName) return exactName;

  // 2. Exact alias match
  const exactAlias = catalog.find((c) =>
    c.aliases.some((a) => a.toLowerCase().trim() === needle)
  );
  if (exactAlias) return exactAlias;

  // 3. Longest partial name/alias match (avoids "dal" overriding "Sona Mug Dal")
  let bestMatch: CatalogItem | undefined;
  let bestLen = 0;
  for (const c of catalog) {
    const candidates = [c.name.toLowerCase(), ...c.aliases.map((a) => a.toLowerCase().trim())];
    for (const cand of candidates) {
      if (cand.length < 2) continue;
      if ((needle.includes(cand) || cand.includes(needle)) && cand.length > bestLen) {
        bestMatch = c;
        bestLen = cand.length;
      }
    }
  }
  return bestMatch;
}

/**
 * Computes an OrderItem's price strictly from the shopkeeper's Rate Card.
 * If the item is not listed in the Rate Card, marks priceSource: "unlisted" with ₹0.
 */
export function applyShopkeeperRate(
  item: { name: string; qty: string; catalogItemId?: string },
  catalog: CatalogItem[]
): OrderItem {
  const match = findCatalogItem(item.name, catalog, item.catalogItemId);
  if (!match) {
    return {
      name: item.name,
      qty: item.qty,
      price: 0,
      priceSource: "unlisted",
    };
  }
  const mult = parseQtyMultiplier(item.qty, match.unit);
  const computedPrice = Math.round(match.unitPrice * mult);
  return {
    name: match.name,
    qty: item.qty,
    price: computedPrice,
    catalogItemId: match.id,
    unitRateLabel: `₹${match.unitPrice}/${match.unit}`,
    priceSource: "catalog",
  };
}

/**
 * Draft an order by calling backend POST /api/orders/draft (passes shopkeeper catalog)
 * or using the local Demo Mode parser strictly priced from the shopkeeper's Rate Card.
 */
export async function draftOrderFromMessage(
  customer: Customer,
  message: string,
  memories: MemoryItem[],
  catalog: CatalogItem[],
  useLiveApi: boolean
): Promise<OrderDraft> {
  if (useLiveApi && hasConfiguredBackend()) {
    const remoteDraft = await apiFetch<OrderDraft>("/api/orders/draft", {
      method: "POST",
      body: JSON.stringify({
        shopId: SHOP_ID,
        customerId: customer.id,
        message,
        catalog,
      }),
    });
    const pricedItems = (remoteDraft.items || []).map((it) =>
      applyShopkeeperRate(it, catalog)
    );
    return {
      ...remoteDraft,
      detectedIntent: remoteDraft.detectedIntent === "payment" ? "payment" : "order",
      items: pricedItems,
      total: pricedItems.reduce((sum, it) => sum + it.price, 0),
    };
  }

  await new Promise((r) => setTimeout(r, 380));
  const normalizedMsg = normalizeDigits(message);
  const lower = normalizedMsg.toLowerCase();
  const customerMems = memories.filter((m) => m.customerId === customer.id);
  const briefingLines =
    customerMems.length > 0
      ? customerMems.map((m) => `[${m.date}] (${m.category}) ${m.text}`).join(" • ")
      : "Nothing is known about this customer yet.";

  const isRepeat =
    lower.includes("same") ||
    lower.includes("usual") ||
    lower.includes("last") ||
    normalizedMsg.includes("আগের");

  // Match any mentioned catalog items in the message text
  const mentionedItems: Array<{ cat: CatalogItem; qtyLabel: string; hasExplicitQty: boolean }> = [];
  for (const cat of catalog) {
    if (!cat.inStock) continue;
    const keywords = [cat.name.toLowerCase(), ...cat.aliases.map((a) => a.toLowerCase())]
      .filter((kw) => kw.length >= 2)
      .sort((a, b) => b.length - a.length);
    const matchedKeyword = keywords.find((kw) => lower.includes(kw));
    if (!matchedKeyword) continue;

    const escapedKw = matchedKeyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const qtyRegex = new RegExp(
      `(\\d+(?:\\.\\d+)?)\\s*(kg|g|gm|l|ml|pack|packs|piece|pieces|কেজি|গ্রাম|লিটার)?\\s*(?:of\\s+)?${escapedKw}`,
      "i"
    );
    const m = normalizedMsg.match(qtyRegex);
    let qtyLabel = `1 ${cat.unit}`;
    if (m) {
      const num = m[1];
      const rawUnit = (m[2] || cat.unit).toLowerCase();
      const mappedUnit =
        rawUnit === "কেজি"
          ? "kg"
          : rawUnit === "গ্রাম"
          ? "g"
          : rawUnit === "লিটার"
          ? "L"
          : rawUnit;
      qtyLabel = `${num} ${mappedUnit}`;
    }
    mentionedItems.push({ cat, qtyLabel, hasExplicitQty: Boolean(m) });
  }

  // Detect pure payment intent only when no repeat order or catalog items were mentioned
  const paymentMatch = normalizedMsg.match(
    /(?:paid|পেমেন্ট|দিয়েছি|upi|cash)[^0-9₹]*₹?\s*(\d+)/i
  );
  if (paymentMatch && !isRepeat && mentionedItems.length === 0) {
    const amt = Number(paymentMatch[1]);
    return {
      briefing: briefingLines,
      flaggedDue: customer.dueAmount,
      items: [],
      total: 0,
      suggestedNote: `Detected payment of ₹${amt}. Confirming will call Geniffy correct() and reduce due.`,
      detectedIntent: "payment",
      suggestedPaymentAmount: amt,
    };
  }

  // Re-price repeat items live against the shopkeeper's current Rate Card
  const items: OrderItem[] = isRepeat
    ? customer.lastItems.map((it) => applyShopkeeperRate(it, catalog))
    : [];

  const explicitAdd =
    lower.includes("plus") ||
    lower.includes("extra") ||
    lower.includes("add") ||
    normalizedMsg.includes("সাথে") ||
    normalizedMsg.includes("আরও");

  for (const { cat, qtyLabel, hasExplicitQty } of mentionedItems) {
    const alreadyPresent = items.some((i) => i.catalogItemId === cat.id);
    if (alreadyPresent && !(explicitAdd && hasExplicitQty)) continue;

    items.push(
      applyShopkeeperRate(
        { name: cat.name, qty: qtyLabel, catalogItemId: cat.id },
        catalog
      )
    );
  }

  if (items.length === 0) {
    items.push({
      name: message.slice(0, 42),
      qty: "1 unit",
      price: 0,
      priceSource: "unlisted",
    });
  }

  const total = items.reduce((sum, it) => sum + it.price, 0);
  const dueMsg =
    customer.dueAmount > 0
      ? `Previous due of ₹${customer.dueAmount} flagged from memory.`
      : (customer.advanceAmount ?? 0) > 0
      ? `Advance credit of ₹${customer.advanceAmount} available to adjust.`
      : "No pending dues.";

  return {
    briefing: briefingLines,
    flaggedDue: customer.dueAmount,
    items,
    total,
    suggestedNote: isRepeat
      ? `Filled from ${customer.lastOrderDate} via Geniffy briefing() and priced from your Rate Card. ${dueMsg}`
      : `Priced strictly from your Shop Rate Card. ${dueMsg}`,
    detectedIntent: "order",
  };
}

export async function confirmOrderRemote(payload: {
  customerId: string;
  rawMessage: string;
  items: OrderItem[];
  catalog?: CatalogItem[];
  total: number;
  paidAmount: number;
  advanceApplied?: number;
  newDue?: number;
  newAdvance?: number;
  promisedDate?: string;
}): Promise<void> {
  if (!hasConfiguredBackend()) return;
  await apiFetch("/api/orders/confirm", {
    method: "POST",
    body: JSON.stringify({ shopId: SHOP_ID, ...payload }),
  });
}

export async function recordPaymentRemote(payload: {
  customerId: string;
  amount: number;
  method: string;
  note: string;
  newDue?: number;
  newAdvance?: number;
}): Promise<void> {
  if (!hasConfiguredBackend()) return;
  await apiFetch("/api/payments", {
    method: "POST",
    body: JSON.stringify({ shopId: SHOP_ID, ...payload }),
  });
}

export async function syncCatalogItemRemote(
  method: "POST" | "PATCH" | "DELETE",
  item?: Partial<CatalogItem>,
  itemId?: string
): Promise<void> {
  if (!hasConfiguredBackend()) return;
  const basePath = itemId ? `/api/catalog/${itemId}` : "/api/catalog";
  const path =
    method === "DELETE"
      ? `${basePath}?shopId=${encodeURIComponent(SHOP_ID)}`
      : basePath;
  await apiFetch(path, {
    method,
    body: method === "DELETE" ? undefined : JSON.stringify({ shopId: SHOP_ID, ...item }),
  });
}

export async function correctMemoryRemote(
  customerId: string,
  memoryId: string,
  text: string
): Promise<void> {
  if (!hasConfiguredBackend()) return;
  await apiFetch(`/api/memory/${customerId}/${memoryId}`, {
    method: "PATCH",
    body: JSON.stringify({ shopId: SHOP_ID, text }),
  });
}

export async function forgetCustomerRemote(customerId: string): Promise<void> {
  if (!hasConfiguredBackend()) return;
  await apiFetch(`/api/memory/${customerId}?shopId=${encodeURIComponent(SHOP_ID)}`, {
    method: "DELETE",
  });
}

export function buildReminderDraft(
  customer: Customer,
  lang: "en" | "bn" | "banglish",
  shopName?: string
): string {
  const amt = customer.dueAmount;
  const displayShop = shopName?.trim() || SHOP_NAME;
  if (lang === "bn") {
    return `নমস্কার ${customer.name}, ${displayShop} থেকে বলছি। আপনার ${customer.lastOrderDate}-এর অর্ডারের ₹${amt} বাকি আছে। সুবিধা মতো UPI বা ক্যাশে পরিশোধ করে দিলে খুব উপকার হয়। ধন্যবাদ!`;
  }
  if (lang === "banglish") {
    return `Nomoshkar ${customer.name}, ${displayShop} theke bolchi. Apnar ${customer.lastOrderDate} er order er ₹${amt} baki ache. Subidha moto UPI ba cash e diye dile khub bhalo hoy. Dhonyobad!`;
  }
  return `Hello ${customer.name}, greetings from ${displayShop}. Just a gentle reminder that ₹${amt} is pending on your khata from your ${customer.lastOrderDate} order. You can clear it via UPI or cash on your next delivery. Thank you!`;
}
