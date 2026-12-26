"use client";

import { Fragment, useState } from "react";
import { Check, Copy, IndianRupee, MessageCircle, X } from "lucide-react";
import { useKhata } from "@/context/KhataContext";
import { buildReminderDraft } from "@/lib/api";
import { Customer, LanguageCode } from "@/types/khata";

export default function KhataDuesPage() {
  const { shopName, customers, recordPayment } = useKhata();
  const [selectedId, setSelectedId] = useState(customers[0]?.id || "");
  const [lang, setLang] = useState<LanguageCode>("bn");
  const [copied, setCopied] = useState(false);

  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"UPI" | "Cash">("UPI");
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);

  const selectedCustomer =
    customers.find((c) => c.id === selectedId) || customers[0];
  const draftText = selectedCustomer
    ? buildReminderDraft(selectedCustomer, lang, shopName)
    : "";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(draftText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const openPaymentForm = (customer: Customer) => {
    if (payingId === customer.id) {
      setPayingId(null);
      setPayError(null);
      return;
    }
    setPayingId(customer.id);
    setPayAmount(customer.dueAmount > 0 ? String(customer.dueAmount) : "");
    setPayMethod("UPI");
    setPayNote("");
    setPayError(null);
  };

  const handleSavePayment = async (customer: Customer) => {
    const parsed = Number(payAmount);
    if (!payAmount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setPayError("Enter a valid amount greater than ₹0.");
      return;
    }

    setSavingPayment(true);
    setPayError(null);
    try {
      await recordPayment({
        customerId: customer.id,
        amount: Math.round(parsed),
        method: payMethod,
        note: payNote.trim() || "Recorded from Khata Ledger",
      });
      setPayingId(null);
      setPayAmount("");
      setPayNote("");
    } catch (err) {
      setPayError(
        err instanceof Error ? err.message : "Could not record payment."
      );
    } finally {
      setSavingPayment(false);
    }
  };

  const renderPaymentPreview = (customer: Customer) => {
    const parsed = Number(payAmount);
    if (!payAmount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      return null;
    }
    const amt = Math.round(parsed);
    const currentAdv = customer.advanceAmount ?? 0;

    if (customer.dueAmount === 0) {
      return `Records ₹${amt} as advance (total advance: ₹${currentAdv + amt}).`;
    }
    if (amt < customer.dueAmount) {
      return `Partial payment · Remaining due: ₹${customer.dueAmount - amt}.`;
    }
    if (amt === customer.dueAmount) {
      return "Clears full due (₹0 remaining).";
    }
    const extra = amt - customer.dueAmount;
    return `Clears full due + ₹${extra} saved as advance (total advance: ₹${currentAdv + extra}).`;
  };

  const whatsappHref = selectedCustomer
    ? `https://wa.me/${selectedCustomer.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
        draftText
      )}`
    : "#";

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Frosted Ledger Table */}
      <section className="glass-panel rounded-3xl p-5 lg:col-span-7">
        <h2 className="mb-3.5 text-base font-bold text-slate-900">
          Customer Khata Ledger
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/70 text-xs uppercase text-slate-600">
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Usual Order</th>
                <th className="py-2 pr-3 text-right">Balance (₹)</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/50">
              {customers.map((c) => {
                const advance = c.advanceAmount ?? 0;
                const isPaying = payingId === c.id;
                const preview = isPaying ? renderPaymentPreview(c) : null;

                return (
                  <Fragment key={c.id}>
                    <tr className="transition hover:bg-white/45">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-600">{c.lane}</p>
                      </td>
                      <td className="max-w-[200px] truncate py-3 pr-3 text-xs text-slate-700">
                        {c.usualNote}
                      </td>
                      <td className="py-3 pr-3 text-right font-bold">
                        {c.dueAmount > 0 ? (
                          <span className="text-amber-900">₹{c.dueAmount} due</span>
                        ) : advance > 0 ? (
                          <span className="rounded-full border border-indigo-300/70 bg-indigo-100/75 px-2 py-0.5 text-xs font-bold text-indigo-900">
                            ₹{advance} adv
                          </span>
                        ) : (
                          <span className="text-emerald-800">₹0</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPaymentForm(c)}
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                              isPaying
                                ? "bg-emerald-600 text-white"
                                : "border border-emerald-300/70 bg-emerald-100/70 text-emerald-900 hover:bg-emerald-100"
                            }`}
                          >
                            <IndianRupee className="h-3 w-3" />
                            Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(c.id);
                              setLang(c.language);
                            }}
                            className="glass-subtle rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-indigo-500/50 hover:bg-white/75 hover:text-indigo-600 transition"
                          >
                            Remind
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isPaying && (
                      <tr className="bg-white/40">
                        <td colSpan={4} className="px-3 py-3">
                          <div className="glass-card space-y-2.5 rounded-2xl p-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-800">
                                Record Payment for {c.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayingId(null);
                                  setPayError(null);
                                }}
                                className="text-slate-500 hover:text-slate-800"
                                aria-label="Close payment form"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                              <div className="sm:col-span-4">
                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={payAmount}
                                  onChange={(e) => {
                                    setPayAmount(e.target.value);
                                    setPayError(null);
                                  }}
                                  placeholder="Amount (₹)"
                                  className="glass-input w-full rounded-xl px-2.5 py-1.5 text-sm font-semibold text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <select
                                  value={payMethod}
                                  onChange={(e) =>
                                    setPayMethod(e.target.value as "UPI" | "Cash")
                                  }
                                  className="glass-input w-full rounded-xl px-2.5 py-1.5 text-sm font-medium text-slate-800"
                                >
                                  <option value="UPI">UPI</option>
                                  <option value="Cash">Cash</option>
                                </select>
                              </div>
                              <div className="sm:col-span-5">
                                <input
                                  type="text"
                                  value={payNote}
                                  onChange={(e) => setPayNote(e.target.value)}
                                  placeholder="Note (optional)"
                                  className="glass-input w-full rounded-xl px-2.5 py-1.5 text-sm text-slate-900"
                                />
                              </div>
                            </div>

                            {preview && (
                              <p className="text-xs font-medium text-indigo-800">
                                {preview}
                              </p>
                            )}
                            {payError && (
                              <p className="text-xs font-medium text-red-700">
                                {payError}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex gap-1.5">
                                {c.dueAmount > 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPayAmount(String(Math.round(c.dueAmount / 2)))
                                      }
                                      className="glass-subtle rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white/80"
                                    >
                                      Half (₹{Math.round(c.dueAmount / 2)})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPayAmount(String(c.dueAmount))}
                                      className="glass-subtle rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white/80"
                                    >
                                      Full (₹{c.dueAmount})
                                    </button>
                                  </>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={savingPayment}
                                onClick={() => handleSavePayment(c)}
                                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {savingPayment ? "Saving..." : "Save Payment"}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Frosted Reminder Drafter */}
      <section className="glass-panel rounded-3xl p-5 lg:col-span-5">
        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              WhatsApp Reminder Draft
            </h2>
            <p className="text-xs text-slate-600">
              For {selectedCustomer?.name} · Due ₹{selectedCustomer?.dueAmount}
              {(selectedCustomer?.advanceAmount ?? 0) > 0 &&
                ` · Advance ₹${selectedCustomer?.advanceAmount}`}
            </p>
          </div>
          <div className="glass-subtle flex rounded-xl p-0.5 text-xs">
            {(["bn", "banglish", "en"] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  lang === code
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-700 hover:text-slate-900"
                }`}
              >
                {code === "bn" ? "বাংলা" : code === "banglish" ? "Banglish" : "EN"}
              </button>
            ))}
          </div>
        </div>

        <textarea
          readOnly
          rows={5}
          value={draftText}
          className="glass-input w-full rounded-2xl p-3.5 text-sm leading-relaxed text-slate-900"
        />

        <div className="mt-3.5 flex gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="glass-card flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold text-slate-800 hover:bg-white/75 transition"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-700" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copied ? "Copied!" : "Copy Draft"}
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-700/20 hover:brightness-105 transition"
          >
            <MessageCircle className="h-4 w-4" />
            Open WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}
