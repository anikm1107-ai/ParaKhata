"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { useKhata } from "@/context/KhataContext";
import { buildReminderDraft } from "@/lib/api";
import { LanguageCode } from "@/types/khata";

export default function KhataDuesPage() {
  const { customers } = useKhata();
  const [selectedId, setSelectedId] = useState(customers[0]?.id || "");
  const [lang, setLang] = useState<LanguageCode>("bn");
  const [copied, setCopied] = useState(false);

  const selectedCustomer =
    customers.find((c) => c.id === selectedId) || customers[0];
  const draftText = selectedCustomer
    ? buildReminderDraft(selectedCustomer, lang)
    : "";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(draftText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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
                <th className="py-2 pr-3 text-right">Due (₹)</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/50">
              {customers.map((c) => (
                <tr key={c.id} className="transition hover:bg-white/45">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-600">{c.lane}</p>
                  </td>
                  <td className="max-w-[220px] truncate py-3 pr-3 text-xs text-slate-700">
                    {c.usualNote}
                  </td>
                  <td className="py-3 pr-3 text-right font-bold">
                    {c.dueAmount > 0 ? (
                      <span className="text-amber-900">₹{c.dueAmount}</span>
                    ) : (
                      <span className="text-emerald-800">₹0</span>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setLang(c.language);
                      }}
                      className="glass-subtle rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-indigo-500/50 hover:bg-white/75 hover:text-indigo-600 transition"
                    >
                      Draft Reminder
                    </button>
                  </td>
                </tr>
              ))}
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
