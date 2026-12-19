"use client";

import { useState } from "react";
import { CheckCircle2, IndianRupee, Truck } from "lucide-react";
import { useKhata } from "@/context/KhataContext";

export default function DailyRunSheetPage() {
  const { customers, deliveries, updateDeliveryStatus, recordPayment } = useKhata();
  const [settlingId, setSettlingId] = useState<string | null>(null);

  const pendingDeliveries = deliveries.filter((d) => d.status !== "delivered");
  const dueCustomers = customers.filter((c) => c.dueAmount > 0);
  const totalToCollect = dueCustomers.reduce((sum, c) => sum + c.dueAmount, 0);
  const totalSalesToday = deliveries.reduce((sum, d) => sum + d.total, 0);

  return (
    <div className="space-y-5">
      {/* Frosted KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-panel rounded-3xl p-4">
          <p className="text-xs font-semibold text-slate-600">Orders Today</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{deliveries.length}</p>
        </div>
        <div className="glass-panel rounded-3xl p-4">
          <p className="text-xs font-semibold text-slate-600">Pending Deliveries</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">
            {pendingDeliveries.length}
          </p>
        </div>
        <div className="glass-panel rounded-3xl p-4">
          <p className="text-xs font-semibold text-slate-600">Today&apos;s Order Value</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            ₹{totalSalesToday.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-3xl border border-amber-300/70 bg-amber-100/55 p-4 backdrop-blur-xl shadow-[0_8px_28px_rgba(217,119,6,0.1)]">
          <p className="text-xs font-semibold text-amber-900">Payments to Collect</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">
            ₹{totalToCollect.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Deliveries List */}
        <section className="glass-panel rounded-3xl p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Truck className="h-4 w-4 text-indigo-600" />
              Today&apos;s Deliveries
            </h2>
            <span className="glass-subtle rounded-full px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {deliveries.length} stops
            </span>
          </div>

          <div className="space-y-3">
            {deliveries.map((d) => (
              <div key={d.id} className="glass-card rounded-2xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{d.customerName}</p>
                    <p className="text-xs text-slate-600">
                      {d.lane} · {d.slot}
                    </p>
                  </div>
                  <select
                    value={d.status}
                    onChange={(e) =>
                      updateDeliveryStatus(
                        d.id,
                        e.target.value as "pending" | "out" | "delivered"
                      )
                    }
                    className={`rounded-xl border px-2.5 py-1 text-xs font-semibold backdrop-blur-md ${
                      d.status === "delivered"
                        ? "border-emerald-300/70 bg-emerald-100/70 text-emerald-900"
                        : d.status === "out"
                        ? "border-blue-300/70 bg-blue-100/70 text-blue-900"
                        : "border-amber-300/70 bg-amber-100/70 text-amber-900"
                    }`}
                  >
                    <option value="pending">Pending</option>
                    <option value="out">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                  </select>
                </div>
                <p className="mt-2 text-xs text-slate-700">{d.itemsSummary}</p>
                <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
                  <span>Bill: ₹{d.total}</span>
                  <span>Paid: ₹{d.paidAmount}</span>
                  {d.dueAdded > 0 && (
                    <span className="font-semibold text-amber-900">
                      +₹{d.dueAdded} Khata
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Collections List */}
        <section className="glass-panel rounded-3xl p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <IndianRupee className="h-4 w-4 text-emerald-700" />
              Payments to Collect
            </h2>
            <span className="glass-subtle rounded-full px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {dueCustomers.length} customers
            </span>
          </div>

          {dueCustomers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300/70 bg-emerald-100/45 p-6 text-center text-sm font-medium text-emerald-900 backdrop-blur-md">
              All customer dues are settled for today!
            </div>
          ) : (
            <div className="space-y-3">
              {dueCustomers.map((c) => (
                <div
                  key={c.id}
                  className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-600">
                      {c.lane} · Last order {c.lastOrderDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-xl border border-amber-300/60 bg-amber-100/75 px-2.5 py-1 text-sm font-bold text-amber-950">
                      ₹{c.dueAmount}
                    </span>
                    <button
                      type="button"
                      disabled={settlingId === c.id}
                      onClick={async () => {
                        setSettlingId(c.id);
                        await recordPayment({
                          customerId: c.id,
                          amount: c.dueAmount,
                          method: "UPI / Cash",
                          note: "Cleared from Daily Run Sheet",
                        });
                        setSettlingId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Paid
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
