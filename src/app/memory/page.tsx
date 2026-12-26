"use client";

import { useState } from "react";
import { Brain, Edit3, Save, ShieldAlert, Trash2, X } from "lucide-react";
import { useKhata } from "@/context/KhataContext";

export default function MemoryInspectorPage() {
  const { customers, memories, correctMemory, forgetCustomer } = useKhata();
  const [selectedId, setSelectedId] = useState(customers[0]?.id || "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [confirmForget, setConfirmForget] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCustomer =
    customers.find((c) => c.id === selectedId) || customers[0];
  const customerMemories = memories.filter(
    (m) => m.customerId === activeCustomer?.id
  );

  return (
    <div className="space-y-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Brain className="h-5 w-5 text-indigo-600" />
            What do you remember? (Geniffy <code>context()</code>)
          </h2>
          <p className="text-xs text-slate-600">
            Inspect each customer&apos;s isolated Geniffy space, fix mistakes with{" "}
            <code>correct()</code>, or erase with <code>forget_space()</code>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setEditingId(null);
              setConfirmForget(false);
            }}
            className="glass-input rounded-xl px-3 py-2 text-sm font-semibold text-slate-800"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.spaceId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setConfirmForget(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-300/70 bg-red-100/65 px-3 py-2 text-xs font-bold text-red-800 backdrop-blur-md hover:bg-red-100/90 transition"
          >
            <Trash2 className="h-4 w-4" />
            Forget Me
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-300/70 bg-red-100/70 px-4 py-2.5 text-xs font-semibold text-red-800">
          {errorMsg}
        </div>
      )}

      {confirmForget && activeCustomer && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-red-300/70 bg-red-100/65 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-sm text-red-950">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" />
            <span>
              Erase all Geniffy memories for <strong>{activeCustomer.name}</strong> (
              <code>{activeCustomer.spaceId}</code>)? This calls{" "}
              <code>forget_space()</code>.
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmForget(false)}
              className="glass-card rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                setErrorMsg(null);
                try {
                  await forgetCustomer(activeCustomer.id);
                  setConfirmForget(false);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : "Could not forget space.");
                }
              }}
              className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-red-700"
            >
              Yes, Forget Space
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {customerMemories.length === 0 ? (
          <div className="glass-panel rounded-3xl border-dashed p-8 text-center text-sm text-slate-600">
            Nothing is stored in <code>{activeCustomer?.spaceId}</code> yet.
          </div>
        ) : (
          customerMemories.map((m) => (
            <div key={m.id} className="glass-panel rounded-3xl p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="glass-subtle rounded-lg px-2 py-0.5 text-[11px] font-bold uppercase text-slate-800">
                    {m.category}
                  </span>
                  <span className="text-xs text-slate-500">{m.date}</span>
                </div>
                {editingId !== m.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(m.id);
                      setEditValue(m.text);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Correct
                  </button>
                )}
              </div>

              {editingId === m.id ? (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="glass-input w-full rounded-xl p-2.5 text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="glass-card inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        try {
                          await correctMemory(m.customerId, m.id, editValue);
                          setEditingId(null);
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : "Could not update memory.");
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
                    >
                      <Save className="h-3.5 w-3.5" /> Save via correct()
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-800">{m.text}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
