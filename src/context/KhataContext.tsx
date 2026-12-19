"use client";

import React, { createContext, useContext, useState } from "react";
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
  return new Date().toISOString().slice(0, 10);
}

export function KhataProvider({ children }: { children: React.ReactNode }) {
  const backendConfigured = hasConfiguredBackend();
  const [useLiveApi, setUseLiveApi] = useState<boolean>(backendConfigured);
  const [catalog, setCatalog] = useState<CatalogItem[]>(INITIAL_CATALOG);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [memories, setMemories] = useState<MemoryItem[]>(INITIAL_MEMORIES);
  const [deliveries, setDeliveries] = useState<DeliveryEntry[]>(INITIAL_DELIVERIES);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    INITIAL_CUSTOMERS[0].id
  );

  const addCatalogItem: KhataContextValue["addCatalogItem"] = async (item) => {
    const newItem: CatalogItem = {
      ...item,
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    if (useLiveApi && backendConfigured) {
      await syncCatalogItemRemote("POST", newItem);
    }
    setCatalog((prev) => [newItem, ...prev]);
  };

  const updateCatalogItem: KhataContextValue["updateCatalogItem"] = async (
    id,
    patch
  ) => {
    if (useLiveApi && backendConfigured) {
      await syncCatalogItemRemote("PATCH", patch, id);
    }
    setCatalog((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const deleteCatalogItem: KhataContextValue["deleteCatalogItem"] = async (id) => {
    if (useLiveApi && backendConfigured) {
      await syncCatalogItemRemote("DELETE", undefined, id);
    }
    setCatalog((prev) => prev.filter((item) => item.id !== id));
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
    if (useLiveApi && backendConfigured) {
      await confirmOrderRemote({ customerId, rawMessage, items, total, paidAmount });
    }
    const dueAdded = Math.max(0, total - paidAmount);
    const summary = items.map((i) => `${i.qty} ${i.name}`).join(", ");
    const date = todayISO();

    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return;

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? {
              ...c,
              dueAmount: c.dueAmount + dueAdded,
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
        total,
        paidAmount,
        dueAdded,
        slot,
        status: "pending",
        date,
      },
      ...prev,
    ]);

    setMemories((prev) => [
      {
        id: `mem-${Date.now()}`,
        customerId,
        category: "order",
        date,
        text: `Ordered ${summary} (Total ₹${total}). Paid ₹${paidAmount}, ₹${dueAdded} added to khata.`,
      },
      ...prev,
    ]);

    addMessage({
      customerId,
      sender: "system",
      channel: "whatsapp",
      text: `Order confirmed (₹${total} at shop rates). Paid ₹${paidAmount}${
        dueAdded > 0 ? ` · ₹${dueAdded} added to Khata` : " · Paid in full"
      }. Saved to Geniffy space ${customer.spaceId}.`,
    });
  };

  const recordPayment: KhataContextValue["recordPayment"] = async ({
    customerId,
    amount,
    method,
    note,
  }) => {
    if (useLiveApi && backendConfigured) {
      await recordPaymentRemote({ customerId, amount, method, note });
    }
    const date = todayISO();
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return;
    const newDue = Math.max(0, customer.dueAmount - amount);

    setCustomers((prev) =>
      prev.map((c) => (c.id === customerId ? { ...c, dueAmount: newDue } : c))
    );

    setMemories((prev) => [
      {
        id: `mem-pay-${Date.now()}`,
        customerId,
        category: "payment",
        date,
        text: `Payment received: ₹${amount} via ${method}. ${note || "Khata updated via correct()"}. Remaining due: ₹${newDue}.`,
      },
      ...prev,
    ]);

    addMessage({
      customerId,
      sender: "system",
      channel: "whatsapp",
      text: `Payment of ₹${amount} (${method}) recorded via Geniffy correct(). Remaining due: ₹${newDue}.`,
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
          ? { ...c, dueAmount: 0, usualNote: "Memory cleared", lastItems: [] }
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
