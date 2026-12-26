"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { useKhata } from "@/context/KhataContext";
import { applyShopkeeperRate, draftOrderFromMessage } from "@/lib/api";
import { QUICK_PROMPTS } from "@/lib/mockData";
import { OrderDraft, OrderItem } from "@/types/khata";

export default function OrderDeskPage() {
  const {
    catalog,
    customers,
    messages,
    memories,
    selectedCustomerId,
    setSelectedCustomerId,
    useLiveApi,
    addMessage,
    confirmOrder,
    recordPayment,
  } = useKhata();

  const [inputText, setInputText] = useState("");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [draft, setDraft] = useState<OrderDraft | null>(null);
  const [draftItems, setDraftItems] = useState<OrderItem[]>([]);
  const [selectedAddCatalogId, setSelectedAddCatalogId] = useState(
    catalog[0]?.id || ""
  );
  const [paidNow, setPaidNow] = useState<number>(0);
  const [deliverySlot, setDeliverySlot] = useState("Today, 6:30 PM");
  const [lastSentMessage, setLastSentMessage] = useState("");
  const [listening, setListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // WhatsApp customer-confirmed bubbles
  const [confirmedMemories, setConfirmedMemories] = useState<string[]>([]);

  const API_BASE =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
  const SHOP_ID = process.env.NEXT_PUBLIC_SHOP_ID || "shop_matara_kirana";

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0];
  const customerMessages = messages.filter(
    (m) => m.customerId === activeCustomer.id
  );

  // Load "Customer confirmed the bill..." memories from Geniffy for this customer
  const loadConfirmedMemories = async (customerId: string) => {
    if (!useLiveApi) return;
    try {
      const res = await fetch(
        `${API_BASE}/api/memory/${customerId}?shopId=${SHOP_ID}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const texts = (data.memories || [])
        .filter(
          (m: any) =>
            m.labels?.type === "customer_confirmed" ||
            m.category === "customer_confirmed" ||
            (typeof m.text === "string" &&
              m.text.includes("Customer confirmed"))
        )
        .map((m: any) =>
          typeof m.text === "string" ? m.text : String(m.text)
        );
      setConfirmedMemories(texts);
    } catch {
      // ignore polling errors
    }
  };

  useEffect(() => {
    if (!activeCustomer) return;
    loadConfirmedMemories(activeCustomer.id);
    const id = setInterval(
      () => loadConfirmedMemories(activeCustomer.id),
      10000
    );
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCustomer?.id, useLiveApi]);

  const handleAnalyzeMessage = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text) return;
    setErrorMsg(null);
    setInputText("");
    setLastSentMessage(text);

    addMessage({
      customerId: activeCustomer.id,
      sender: "customer",
      text,
      channel: "whatsapp",
    });

    setLoadingDraft(true);
    try {
      const result = await draftOrderFromMessage(
        activeCustomer,
        text,
        memories,
        catalog,
        useLiveApi
      );
      setDraft(result);
      setDraftItems(result.items);
      const availableAdvance = activeCustomer.advanceAmount ?? 0;
      const netAfterAdvance = Math.max(0, result.total - availableAdvance);
      setPaidNow(
        result.detectedIntent === "payment"
          ? result.suggestedPaymentAmount || activeCustomer.dueAmount
          : Math.round(netAfterAdvance / 2)
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not draft order.");
    } finally {
      setLoadingDraft(false);
    }
  };

  const handleVoiceNote = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setErrorMsg(
        "Voice notes require Chrome/Edge Web Speech API. Type or use a quick prompt."
      );
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRecognition as any)();
    recognition.lang = activeCustomer.language === "bn" ? "bn-IN" : "en-IN";
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event: {
      results: { [k: number]: { [k: number]: { transcript: string } } };
    }) => {
      const transcript = event.results[0][0].transcript;
      setInputText(transcript);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleQtyChange = (idx: number, newQty: string) => {
    setDraftItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? applyShopkeeperRate(
              { name: it.name, qty: newQty, catalogItemId: it.catalogItemId },
              catalog
            )
          : it
      )
    );
  };

  const handleAddFromCatalog = () => {
    const cat = catalog.find((c) => c.id === selectedAddCatalogId) || catalog[0];
    if (!cat) return;
    setDraftItems((prev) => [
      ...prev,
      applyShopkeeperRate(
        { name: cat.name, qty: `1 ${cat.unit}`, catalogItemId: cat.id },
        catalog
      ),
    ]);
  };

  const draftTotal = draftItems.reduce(
    (sum, it) => sum + Number(it.price || 0),
    0
  );
  const hasUnlisted = draftItems.some((it) => it.priceSource === "unlisted");
  const availableAdvance = activeCustomer.advanceAmount ?? 0;
  const advanceApplied = Math.min(availableAdvance, draftTotal);
  const netPayable = draftTotal - advanceApplied;
  const safePaidNow = Math.max(0, Number.isFinite(paidNow) ? paidNow : 0);
  const excessOrderPay = Math.max(0, safePaidNow - netPayable);
  const appliedToOldDue = Math.min(activeCustomer.dueAmount, excessOrderPay);
  const projectedDue =
    activeCustomer.dueAmount - appliedToOldDue + Math.max(0, netPayable - safePaidNow);
  const projectedAdvance =
    availableAdvance - advanceApplied + (excessOrderPay - appliedToOldDue);

  const handleConfirm = async () => {
    if (!draft) return;
    setErrorMsg(null);
    try {
      if (draft.detectedIntent === "payment") {
        if (!Number.isFinite(paidNow) || paidNow <= 0) {
          setErrorMsg("Enter a valid payment amount greater than ₹0.");
          return;
        }
        await recordPayment({
          customerId: activeCustomer.id,
          amount: Math.round(paidNow),
          method: "UPI",
          note: lastSentMessage,
        });
      } else {
        if (!Number.isFinite(paidNow) || paidNow < 0) {
          setErrorMsg("Paid Now cannot be negative.");
          return;
        }
        await confirmOrder({
          customerId: activeCustomer.id,
          rawMessage: lastSentMessage,
          items: draftItems,
          total: draftTotal,
          paidAmount: Math.round(paidNow),
          slot: deliverySlot,
        });
      }
      setDraft(null);
      setDraftItems([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save changes.");
    }
<<<<<<< HEAD
    setDraft(null);
    setDraftItems([]);

    // Refresh confirmed memories after confirming (WhatsApp reply may arrive soon)
    loadConfirmedMemories(activeCustomer.id);
=======
>>>>>>> aaf5c33639ecd6fe5692870039864a8acae4bd25
  };

  return (
    <div className="space-y-4">
      {/* Glass 4-Step Buildathon Demo Flow Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-slate-800">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <span>Geniffy Demo Flow:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-slate-700">
          <span className="glass-subtle rounded-lg px-2.5 py-1 font-medium">
            1. Set rates in Rate Card
          </span>
          <span className="text-slate-400">→</span>
          <span className="glass-subtle rounded-lg px-2.5 py-1 font-medium">
            2. Customer orders
          </span>
          <span className="text-slate-400">→</span>
          <span className="rounded-lg border border-amber-300/60 bg-amber-100/65 px-2.5 py-1 font-semibold text-amber-950 backdrop-blur-md">
            3. briefing() recalls items & ₹450 due
          </span>
          <span className="text-slate-400">→</span>
          <span className="rounded-lg border border-emerald-300/60 bg-emerald-100/65 px-2.5 py-1 font-semibold text-emerald-950 backdrop-blur-md">
            4. Priced strictly from Rate Card
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Rail: Customers (Isolated Memory Spaces) */}
        <aside className="glass-panel rounded-3xl p-3.5 lg:col-span-3">
          <div className="mb-2.5 flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Shop Customers ({customers.length})
            </h2>
            <span className="text-[11px] text-slate-500">1 space / customer</span>
          </div>
          <div className="space-y-2">
            {customers.map((c) => {
              const selected = c.id === activeCustomer.id;
              const advance = c.advanceAmount ?? 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCustomerId(c.id);
                    setDraft(null);
                  }}
                  className={`w-full rounded-2xl border p-3 text-left transition ${
                    selected
                      ? "border-indigo-500/50 bg-indigo-500/10 shadow-sm backdrop-blur-md"
                      : "border-white/60 bg-white/35 hover:bg-white/60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      {c.name}
                    </span>
                    {c.dueAmount > 0 ? (
                      <span className="rounded-full border border-amber-300/60 bg-amber-100/80 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                        ₹{c.dueAmount} due
                      </span>
                    ) : advance > 0 ? (
                      <span className="rounded-full border border-indigo-300/60 bg-indigo-100/80 px-2 py-0.5 text-[11px] font-bold text-indigo-950">
                        ₹{advance} adv
                      </span>
                    ) : (
                      <span className="rounded-full border border-emerald-300/60 bg-emerald-100/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        Clear
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{c.lane}</p>
                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    Space: {c.spaceId}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Pane: WhatsApp Order Stream */}
        <section className="glass-panel flex flex-col overflow-hidden rounded-3xl lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/60 bg-white/35 px-4 py-3 backdrop-blur-md">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {activeCustomer.name}
              </h2>
              <p className="text-xs text-slate-600">
                {activeCustomer.phone} · {activeCustomer.lane}
              </p>
            </div>
            <span className="glass-subtle rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-700">
              Lang: {activeCustomer.language.toUpperCase()}
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-white/20 p-4 max-h-[420px]">
            {customerMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.sender === "customer" ? "justify-start" : "justify-end"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 text-sm shadow-xs backdrop-blur-md ${
                    m.sender === "customer"
                      ? "rounded-tl-xs border-white/75 bg-white/75 text-slate-800"
                      : "rounded-tr-xs border-emerald-300/60 bg-emerald-100/70 text-emerald-950"
                  }`}
                >
                  <p>{m.text}</p>
                  <p className="mt-1 text-right text-[10px] text-slate-500">
                    {m.timestamp}
                  </p>
                </div>
              </div>
            ))}

            {/* WhatsApp YES confirmation bubbles (from Geniffy customer_confirmed memories) */}
            {confirmedMemories.map((text, idx) => (
              <div key={`confirmed-${idx}`} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-xs border border-emerald-300/70 bg-emerald-50/85 px-3.5 py-2.5 text-sm text-emerald-950 shadow-xs backdrop-blur-md">
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Test Prompts */}
          <div className="border-t border-white/60 bg-white/30 px-3.5 py-2.5 backdrop-blur-md">
            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
              Quick WhatsApp test messages:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => handleAnalyzeMessage(qp.text)}
                  className="rounded-full border border-white/75 bg-white/60 px-2.5 py-1 text-xs font-medium text-slate-800 backdrop-blur-md hover:border-indigo-500/50 hover:bg-white/90 hover:text-indigo-600 transition"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Message Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAnalyzeMessage();
            }}
            className="flex items-center gap-2 border-t border-white/60 bg-white/40 p-3 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={handleVoiceNote}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border backdrop-blur-md transition ${
                listening
                  ? "border-red-400 bg-red-100/80 text-red-700 animate-pulse"
                  : "border-white/75 bg-white/65 text-slate-700 hover:bg-white/90"
              }`}
              title="Dictate Bengali or English voice note"
            >
              {listening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='Paste WhatsApp message (e.g. "Same as last week, plus 2 kg atta")'
              className="glass-input flex-1 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={loadingDraft}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-4 text-sm font-semibold text-white shadow-md shadow-indigo-600/25 hover:brightness-105 disabled:opacity-50 transition"
            >
              <Send className="h-4 w-4" />
              <span>Draft</span>
            </button>
          </form>
          {errorMsg && (
            <p className="px-4 pb-3 text-xs font-medium text-red-700">
              {errorMsg}
            </p>
          )}
        </section>

        {/* Right Pane: Geniffy Recall + Shop-Rate Drafted Order Card */}
        <section className="glass-panel rounded-3xl p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <BrainCircuit className="h-4 w-4 text-indigo-600" />
              Geniffy Briefing & Draft
            </h2>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline"
            >
              <Tag className="h-3 w-3" /> Edit Rates
            </Link>
          </div>

          {!draft && !loadingDraft && (
            <div className="glass-subtle rounded-2xl border-dashed p-6 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Waiting for a customer message
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Click <strong>&quot;Demo: Same as last time&quot;</strong> to see{" "}
                <code>briefing()</code> auto-fill {activeCustomer.name}&apos;s
                usual items using your <strong>Rate Card</strong> prices and
                flag pending dues.
              </p>
            </div>
          )}

          {loadingDraft && (
            <div className="glass-subtle rounded-2xl p-6 text-center text-xs font-semibold text-indigo-600">
              Calling Geniffy briefing() &amp; pricing from Rate Card...
            </div>
          )}

          {draft && !loadingDraft && (
            <div className="space-y-3">
              {/* Recalled Memory Banner */}
              <div className="rounded-2xl border border-sky-300/70 bg-sky-100/55 p-3 backdrop-blur-md">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-900">
                  Recalled via Geniffy briefing()
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-900">
                  {draft.briefing}
                </p>
              </div>

              {/* Flagged Due Warning */}
              {draft.flaggedDue > 0 && (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-300/70 bg-amber-100/65 p-3 text-amber-950 backdrop-blur-md">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="text-xs">
                    <p className="font-bold">
                      Pending Khata Due Flagged: ₹{draft.flaggedDue}
                    </p>
                    <p className="text-amber-900">{draft.suggestedNote}</p>
                  </div>
                </div>
              )}

              {/* Available Advance Banner */}
              {availableAdvance > 0 && draft.detectedIntent === "order" && (
                <div className="rounded-2xl border border-indigo-300/70 bg-indigo-100/65 p-3 text-xs text-indigo-950 backdrop-blur-md">
                  <p className="font-bold">
                    Advance Balance Available: ₹{availableAdvance}
                  </p>
                  <p className="text-indigo-900">
                    ₹{advanceApplied} will be auto-adjusted against this order.
                  </p>
                </div>
              )}

              {/* Drafted Items (Locked to Shopkeeper Rates) */}
              {draft.detectedIntent === "order" ? (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        Drafted Items (Shop Rate Locked)
                      </span>
                    </div>

                    {draftItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="glass-card rounded-xl p-2.5 space-y-1.5"
                      >
                        <div className="grid grid-cols-12 items-center gap-1.5">
                          <div className="col-span-5">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {item.name}
                            </p>
                            {item.priceSource === "catalog" ? (
                              <span className="text-[10px] font-semibold text-emerald-800">
                                Shop rate {item.unitRateLabel}
                              </span>
                            ) : (
                              <Link
                                href="/catalog"
                                className="text-[10px] font-semibold text-amber-800 underline"
                              >
                                Unlisted — add to Rate Card
                              </Link>
                            )}
                          </div>
                          <input
                            value={item.qty}
                            onChange={(e) =>
                              handleQtyChange(idx, e.target.value)
                            }
                            className="glass-input col-span-3 rounded-lg px-2 py-1 text-xs font-medium"
                            title="Change quantity (auto-recalculates from Rate Card)"
                          />
                          <div className="col-span-3 text-right text-xs font-bold text-slate-900">
                            ₹{item.price}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="col-span-1 flex justify-center text-slate-500 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Add another item strictly from shopkeeper's Rate Card */}
                    <div className="flex items-center gap-1.5 pt-1">
                      <select
                        value={selectedAddCatalogId}
                        onChange={(e) =>
                          setSelectedAddCatalogId(e.target.value)
                        }
                        className="glass-input flex-1 rounded-xl px-2.5 py-1.5 text-xs font-medium"
                      >
                        {catalog
                          .filter((c) => c.inStock)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} (₹{c.unitPrice}/{c.unit})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddFromCatalog}
                        className="glass-card inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-white/80"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  {hasUnlisted && (
                    <p className="text-[11px] font-medium text-amber-900">
                      Note: Unlisted items show ₹0 until added to your{" "}
                      <Link href="/catalog" className="underline font-bold">
                        Rate Card
                      </Link>
                      .
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="text-xs">
                      <span className="font-semibold text-slate-700">
                        Paid Now (₹)
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={paidNow}
                        onChange={(e) => setPaidNow(Number(e.target.value))}
                        className="glass-input mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm font-semibold"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="font-semibold text-slate-700">
                        Delivery Slot
                      </span>
                      <input
                        type="text"
                        value={deliverySlot}
                        onChange={(e) => setDeliverySlot(e.target.value)}
                        className="glass-input mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm"
                      />
                    </label>
                  </div>

<<<<<<< HEAD
                  <div className="glass-subtle flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                    <span>
                      Order Total: <strong>₹{draftTotal}</strong>
                    </span>
                    <span>
                      New Khata Due:{" "}
                      <strong className="text-amber-900">
                        ₹
                        {activeCustomer.dueAmount +
                          Math.max(0, draftTotal - paidNow)}
                      </strong>
                    </span>
=======
                  <div className="glass-subtle space-y-1 rounded-xl px-3 py-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span>
                        Order Total: <strong>₹{draftTotal}</strong>
                      </span>
                      {advanceApplied > 0 && (
                        <span className="text-indigo-800">
                          Advance Applied: <strong>-₹{advanceApplied}</strong>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span>
                        Net Payable: <strong>₹{netPayable}</strong>
                      </span>
                      {projectedAdvance > 0 ? (
                        <span>
                          Advance Left:{" "}
                          <strong className="text-indigo-800">
                            ₹{projectedAdvance}
                          </strong>
                        </span>
                      ) : (
                        <span>
                          New Khata Due:{" "}
                          <strong className="text-amber-900">
                            ₹{projectedDue}
                          </strong>
                        </span>
                      )}
                    </div>
>>>>>>> aaf5c33639ecd6fe5692870039864a8acae4bd25
                  </div>
                </>
              ) : (
                <div className="space-y-2 rounded-2xl border border-emerald-300/60 bg-emerald-100/55 p-3 backdrop-blur-md">
                  <p className="text-xs font-bold text-emerald-950">
                    Payment Detected (will call Geniffy correct())
                  </p>
                  <label className="block text-xs">
                    <span className="text-emerald-900">
                      Amount Received (₹)
                    </span>
                    <input
                      type="number"
                      min="1"
                      value={paidNow}
                      onChange={(e) => setPaidNow(Number(e.target.value))}
                      className="glass-input mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm font-bold"
                    />
                  </label>
                  {safePaidNow > activeCustomer.dueAmount && (
                    <p className="text-[11px] font-medium text-indigo-900">
                      ₹{safePaidNow - activeCustomer.dueAmount} over due will be saved as advance.
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirm}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-700/20 hover:brightness-105 transition"
              >
                <CheckCircle2 className="h-4 w-4" />
                {draft.detectedIntent === "payment"
                  ? "Confirm Payment & Update Memory"
                  : "Confirm Order & Save to Geniffy"}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}