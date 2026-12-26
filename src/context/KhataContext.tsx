"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  CatalogItem,
  ChatMessage,
  Customer,
  DeliveryEntry,
  MemoryItem,
  OrderItem,
} from "@/types/khata";
import {
  INITIAL_CATALOG,
  INITIAL_CUSTOMERS,
  INITIAL_DELIVERIES,
  INITIAL_MEMORIES,
  INITIAL_MESSAGES,
  SHOP_NAME,
} from "@/lib/mockData";
import {
  confirmOrderRemote,
  correctMemoryRemote,
  forgetCustomerRemote,
  hasConfiguredBackend,
  recordPaymentRemote,
  syncCatalogItemRemote,
} from "@/lib/api";

interface KhataContextValue {
  shopName: string;
  catalog: CatalogItem[];
  customers: Customer[];
  messages: ChatMessage[];
  memories: MemoryItem[];
  deliveries: DeliveryEntry[];
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  useLiveApi: boolean;
  setUseLiveApi: (v: boolean) => void;
  backendConfigured: boolean;
  addCatalogItem: (item: Omit<CatalogItem, "id">) => Promise<void>;
  updateCatalogItem: (id: string, patch: Partial<CatalogItem>) => Promise<void>;
  deleteCatalogItem: (id: string) => Promise<void>;
  addMessage: (msg: Omit<ChatMessage, "id" | "timestamp">) => void;
  confirmOrder: (args: {
    customerId: string;
    rawMessage: string;
    items: OrderItem[];
    total: number;
    paidAmount: number;
    slot: string;
  }) => Promise<void>;
  recordPayment: (args: {
    customerId: string;
    amount: number;
    method: string;
    note: string;
  }) => Promise<void>;
  updateDeliveryStatus: (id: string, status: DeliveryEntry["status"]) => void;
  correctMemory: (customerId: string, memoryId: string, newText: string) => Promise<void>;
  forgetCustomer: (customerId: string) => Promise<void>;
  resetDemoData: () => void;
}

const KhataContext = createContext<KhataContextValue | null>(null);

function nowLabel(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveShopName(user: User | null): string {
  const meta = user?.user_metadata as Record<string, unknown> | undefined;
  const fromShop =
    typeof meta?.shop_name === "string" ? meta.shop_name.trim() : "";
  if (fromShop) return fromShop;

  const fromFullName =
    typeof meta?.full_name === "string" ? meta.full_name.trim() : "";
  if (fromFullName) return fromFullName;

  const fromEmail =
    typeof user?.email === "string" ? user.email.split("@")[0].trim() : "";
  if (fromEmail) return fromEmail;

  return SHOP_NAME;
}

export function KhataProvider({ children }: { children: React.ReactNode }) {
  const backendConfigured = hasConfiguredBackend();
  const [shopName, setShopName] = useState<string>(SHOP_NAME);
  const [useLiveApi, setUseLiveApi] = useState<boolean>(backendConfigured);
  const [catalog, setCatalog] = useState<CatalogItem[]>(INITIAL_CATALOG);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [memories, setMemories] = useState<MemoryItem[]>(INITIAL_MEMORIES);
  const [deliveries, setDeliveries] = useState<DeliveryEntry[]>(INITIAL_DELIVERIES);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    INITIAL_CUSTOMERS[0].id
  );

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = createClient();

      supabase.auth
        .getUser()
        .then(({ data }: { data: { user: User | null } }) => {
          if (active) setShopName(resolveShopName(data.user));
        })
        .catch(() => {
          if (active) setShopName(SHOP_NAME);
        });

      const { data: listener } = supabase.auth.onAuthStateChange(
        (_event: AuthChangeEvent, session: Session | null) => {
          if (active) setShopName(resolveShopName(session?.user ?? null));
        }
      );
      unsubscribe = () => listener.subscription.unsubscribe();
    } catch {
      setShopName(SHOP_NAME);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const addCatalogItem: KhataContextValue["addCatalogItem"] = async (item) => {
    const newItem: CatalogItem = {
      ...item,
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setCatalog((prev) => [newItem, ...prev]);
    if (useLiveApi && backendConfigured) {
      syncCatalogItemRemote("POST", newItem).catch((err) =>
        console.warn("Catalog POST sync failed:", err)
      );
    }
  };

  const updateCatalogItem: KhataContextValue["updateCatalogItem"] = async (
    id,
    patch
  ) => {
    setCatalog((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    if (useLiveApi && backendConfigured) {
      syncCatalogItemRemote("PATCH", patch, id).catch((err) =>
        console.warn("Catalog PATCH sync failed:", err)
      );
    }
  };

  const deleteCatalogItem: KhataContextValue["deleteCatalogItem"] = async (id) => {
    setCatalog((prev) => prev.filter((item) => item.id !== id));
    if (useLiveApi && backendConfigured) {
      syncCatalogItemRemote("DELETE", undefined, id).catch((err) =>
        console.warn("Catalog DELETE sync failed:", err)
      );
    }
  };

  const addMessage: KhataContextValue["addMessage"] = (msg) => {
    setMessages((prev) => [
      ...prev,
      {
        ...msg,
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: `Today, ${nowLabel()}`,
      },
    ]);
  };

  const confirmOrder: KhataContextValue["confirmOrder"] = async ({
    customerId,
    rawMessage,
    items,
    total,
    paidAmount,
    slot,
  }) => {
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return;

    const safeTotal = Math.max(0, Number.isFinite(total) ? Math.round(total) : 0);
    const safePaid = Math.max(0, Number.isFinite(paidAmount) ? Math.round(paidAmount) : 0);
    const currentAdvance = customer.advanceAmount ?? 0;
    const advanceApplied = Math.min(currentAdvance, safeTotal);
    const netBill = safeTotal - advanceApplied;
    const dueAdded = Math.max(0, netBill - safePaid);
    const excessPayment = Math.max(0, safePaid - netBill);
    const appliedToOldDue = Math.min(customer.dueAmount, excessPayment);
    const extraAdvance = excessPayment - appliedToOldDue;
    const newDue = customer.dueAmount - appliedToOldDue + dueAdded;
    const newAdvance = currentAdvance - advanceApplied + extraAdvance;

    if (useLiveApi && backendConfigured) {
      await confirmOrderRemote({
        customerId,
        rawMessage,
        items,
        catalog,
        total: safeTotal,
        paidAmount: safePaid,
        advanceApplied,
        newDue,
        newAdvance,
      });
    }

    const summary = items.map((i) => `${i.qty} ${i.name}`).join(", ");
    const date = todayISO();

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? {
              ...c,
              dueAmount: newDue,
              advanceAmount: newAdvance,
              lastOrderDate: date,
              lastItems: items,
              usualNote: summary,
            }
          : c
      )
    );

    setDeliveries((prev) => [
      {
        id: `del-${Date.now()}`,
        customerId,
        customerName: customer.name,
        lane: customer.lane,
        itemsSummary: summary,
        total: safeTotal,
        paidAmount: safePaid,
        advanceApplied,
        dueAdded,
        slot,
        status: "pending",
        date,
      },
      ...prev,
    ]);

    const advanceNote =
      advanceApplied > 0 ? ` Advance adjusted: ₹${advanceApplied}.` : "";
    const oldDueNote =
      appliedToOldDue > 0 ? ` ₹${appliedToOldDue} applied to previous due.` : "";
    const outcomeNote =
      dueAdded > 0
        ? ` ₹${dueAdded} added to khata.`
        : extraAdvance > 0
        ? ` ₹${extraAdvance} saved as advance (total advance: ₹${newAdvance}).`
        : " Paid in full.";

    setMemories((prev) => [
      {
        id: `mem-${Date.now()}`,
        customerId,
        category: "order",
        date,
        text: `Ordered ${summary} (Total ₹${safeTotal}).${advanceNote} Paid ₹${safePaid}.${oldDueNote}${outcomeNote}`,
      },
      ...prev,
    ]);

    addMessage({
      customerId,
      sender: "system",
      channel: "whatsapp",
      text: `Order confirmed (₹${safeTotal} at shop rates).${
        advanceApplied > 0 ? ` Advance adjusted: ₹${advanceApplied} ·` : ""
      } Paid ₹${safePaid}${
        appliedToOldDue > 0 ? ` · ₹${appliedToOldDue} applied to old due` : ""
      }${
        dueAdded > 0
          ? ` · ₹${dueAdded} added to Khata`
          : extraAdvance > 0
          ? ` · ₹${extraAdvance} saved as advance`
          : " · Paid in full"
      }. Saved to Geniffy space ${customer.spaceId}.`,
    });
  };

  const recordPayment: KhataContextValue["recordPayment"] = async ({
    customerId,
    amount,
    method,
    note,
  }) => {
    const cleanAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
    if (cleanAmount <= 0) {
      throw new Error("Payment amount must be greater than ₹0.");
    }

    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return;

    const currentAdvance = customer.advanceAmount ?? 0;
    const appliedToDue = Math.min(customer.dueAmount, cleanAmount);
    const newDue = customer.dueAmount - appliedToDue;
    const extraAdvance = cleanAmount - appliedToDue;
    const newAdvance = currentAdvance + extraAdvance;

    if (useLiveApi && backendConfigured) {
      await recordPaymentRemote({
        customerId,
        amount: cleanAmount,
        method,
        note,
        newDue,
        newAdvance,
      });
    }

    const date = todayISO();

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, dueAmount: newDue, advanceAmount: newAdvance }
          : c
      )
    );

    const paymentType =
      customer.dueAmount === 0
        ? "Advance payment"
        : newDue > 0
        ? "Partial payment"
        : extraAdvance > 0
        ? "Payment + advance"
        : "Full payment";

    const balanceDetail =
      extraAdvance > 0
        ? `Remaining due: ₹0. ₹${extraAdvance} saved as advance (total advance: ₹${newAdvance}).`
        : `Remaining due: ₹${newDue}.`;

    setMemories((prev) => [
      {
        id: `mem-pay-${Date.now()}`,
        customerId,
        category: "payment",
        date,
        text: `${paymentType} received: ₹${cleanAmount} via ${method}. ${note || "Khata updated via correct()"}. ${balanceDetail}`,
      },
      ...prev,
    ]);

    addMessage({
      customerId,
      sender: "system",
      channel: "whatsapp",
      text: `${paymentType} of ₹${cleanAmount} (${method}) recorded via Geniffy correct(). ${balanceDetail}`,
    });
  };

  const updateDeliveryStatus = (id: string, status: DeliveryEntry["status"]) => {
    setDeliveries((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
  };

  const correctMemory = async (customerId: string, memoryId: string, newText: string) => {
    if (useLiveApi && backendConfigured) {
      await correctMemoryRemote(customerId, memoryId, newText);
    }
    setMemories((prev) =>
      prev.map((m) => (m.id === memoryId ? { ...m, text: newText } : m))
    );
  };

  const forgetCustomer = async (customerId: string) => {
    if (useLiveApi && backendConfigured) {
      await forgetCustomerRemote(customerId);
    }
    setMemories((prev) => prev.filter((m) => m.customerId !== customerId));
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, dueAmount: 0, advanceAmount: 0, usualNote: "Memory cleared", lastItems: [] }
          : c
      )
    );
  };

  const resetDemoData = () => {
    setCatalog(INITIAL_CATALOG);
    setCustomers(INITIAL_CUSTOMERS);
    setMessages(INITIAL_MESSAGES);
    setMemories(INITIAL_MEMORIES);
    setDeliveries(INITIAL_DELIVERIES);
    setSelectedCustomerId(INITIAL_CUSTOMERS[0].id);
  };

  return (
    <KhataContext.Provider
      value={{
        shopName,
        catalog,
        customers,
        messages,
        memories,
        deliveries,
        selectedCustomerId,
        setSelectedCustomerId,
        useLiveApi,
        setUseLiveApi,
        backendConfigured,
        addCatalogItem,
        updateCatalogItem,
        deleteCatalogItem,
        addMessage,
        confirmOrder,
        recordPayment,
        updateDeliveryStatus,
        correctMemory,
        forgetCustomer,
        resetDemoData,
      }}
    >
      {children}
    </KhataContext.Provider>
  );
}

export function useKhata() {
  const ctx = useContext(KhataContext);
  if (!ctx) throw new Error("useKhata must be used inside KhataProvider");
  return ctx;
}
