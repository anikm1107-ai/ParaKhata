"use client";

import { useState } from "react";
import {
  Check,
  Edit3,
  PackageCheck,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useKhata } from "@/context/KhataContext";
import { CatalogItem } from "@/types/khata";

const CATEGORIES = [
  "All",
  "Grains & Atta",
  "Oil & Ghee",
  "Dal & Pulses",
  "Dairy & Tea",
  "Essentials",
  "Snacks",
];

export default function RateCardPage() {
  const { catalog, addCatalogItem, updateCatalogItem, deleteCatalogItem } = useKhata();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Add new item form state
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<CatalogItem["unit"]>("kg");
  const [unitPrice, setUnitPrice] = useState("");
  const [category, setCategory] = useState("Grains & Atta");
  const [aliasesInput, setAliasesInput] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editUnit, setEditUnit] = useState<CatalogItem["unit"]>("kg");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = catalog.filter((item) => {
    const matchesCat = categoryFilter === "All" || item.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.aliases.some((a) => a.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(unitPrice);
    if (!name.trim() || !parsedPrice || parsedPrice <= 0) return;

    const aliases = aliasesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setErrorMsg(null);
    try {
      await addCatalogItem({
        name: name.trim(),
        unit,
        unitPrice: parsedPrice,
        category,
        aliases,
        inStock: true,
      });
      setName("");
      setUnitPrice("");
      setAliasesInput("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not add item.");
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Tag className="h-5 w-5 text-indigo-600" />
            Shopkeeper Rate Card
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Every customer order on the Order Desk is priced strictly from the rates you list here—never guessed.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-semibold">
          <span className="glass-subtle rounded-xl px-3 py-1.5 text-slate-800">
            {catalog.length} listed items
          </span>
          <span className="rounded-xl border border-emerald-300/60 bg-emerald-100/65 px-3 py-1.5 text-emerald-900">
            <PackageCheck className="mr-1 inline h-3.5 w-3.5" />
            {catalog.filter((i) => i.inStock).length} in stock
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-300/70 bg-red-100/70 px-4 py-2.5 text-xs font-semibold text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Add New Item Form */}
        <section className="glass-panel rounded-3xl p-5 lg:col-span-4 h-fit">
          <h3 className="mb-3.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-indigo-600" />
            Add Item to Rate Card
          </h3>
          <form onSubmit={handleAdd} className="space-y-3">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Item Name</span>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Basmati Rice"
                className="glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Rate (₹)</span>
                <input
                  required
                  type="number"
                  min="1"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="140"
                  className="glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Per Unit</span>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as CatalogItem["unit"])}
                  className="glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
                >
                  <option value="kg">per kg</option>
                  <option value="L">per L</option>
                  <option value="pack">per pack</option>
                  <option value="piece">per piece</option>
                </select>
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
              >
                {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">
                WhatsApp / Bengali Keywords (comma-separated)
              </span>
              <input
                type="text"
                value={aliasesInput}
                onChange={(e) => setAliasesInput(e.target.value)}
                placeholder="e.g. basmati, চাল, বাসমতী"
                className="glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
              />
            </label>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/25 hover:brightness-105 transition"
            >
              <Plus className="h-4 w-4" />
              Save to Rate Card
            </button>
          </form>
        </section>

        {/* Right: Rate Card Table */}
        <section className="glass-panel rounded-3xl p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item or Bengali keyword..."
                className="glass-input w-full rounded-xl py-2 pl-9 pr-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                    categoryFilter === cat
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "glass-subtle text-slate-700 hover:bg-white/75"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/70 text-xs uppercase text-slate-600">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3 text-right">Shop Rate</th>
                  <th className="py-2 pr-3 text-center">Stock</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50">
                {filtered.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <tr key={item.id} className="transition hover:bg-white/45">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        {item.aliases.length > 0 && (
                          <p className="text-[11px] text-slate-500">
                            Matches: {item.aliases.join(", ")}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="glass-subtle rounded-lg px-2 py-0.5 text-xs text-slate-700">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-bold text-slate-900">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min="1"
                              value={editPrice}
                              onChange={(e) => setEditPrice(Number(e.target.value))}
                              className="glass-input w-20 rounded-lg px-2 py-1 text-right text-xs font-bold"
                            />
                            <select
                              value={editUnit}
                              onChange={(e) =>
                                setEditUnit(e.target.value as CatalogItem["unit"])
                              }
                              className="glass-input rounded-lg px-1.5 py-1 text-xs"
                            >
                              <option value="kg">/kg</option>
                              <option value="L">/L</option>
                              <option value="pack">/pack</option>
                              <option value="piece">/piece</option>
                            </select>
                          </div>
                        ) : (
                          <span>
                            ₹{item.unitPrice}
                            <span className="text-xs font-normal text-slate-500">
                              /{item.unit}
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-center">
                        <button
                          type="button"
                          onClick={async () => {
                            setErrorMsg(null);
                            try {
                              await updateCatalogItem(item.id, { inStock: !item.inStock });
                            } catch (err) {
                              setErrorMsg(err instanceof Error ? err.message : "Could not update stock.");
                            }
                          }}
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                            item.inStock
                              ? "border-emerald-300/70 bg-emerald-100/70 text-emerald-900"
                              : "border-slate-300/70 bg-slate-200/70 text-slate-600"
                          }`}
                        >
                          {item.inStock ? "In Stock" : "Out"}
                        </button>
                      </td>
                      <td className="py-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!Number.isFinite(editPrice) || editPrice <= 0) {
                                  setErrorMsg("Rate must be greater than ₹0.");
                                  return;
                                }
                                setErrorMsg(null);
                                try {
                                  await updateCatalogItem(item.id, {
                                    unitPrice: editPrice,
                                    unit: editUnit,
                                  });
                                  setEditingId(null);
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : "Could not save rate.");
                                }
                              }}
                              className="rounded-lg bg-emerald-700 p-1.5 text-white hover:bg-emerald-800"
                              title="Save rate"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="glass-subtle rounded-lg p-1.5 text-slate-600"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditPrice(item.unitPrice);
                                setEditUnit(item.unit);
                              }}
                              className="glass-subtle rounded-lg p-1.5 text-slate-700 hover:text-indigo-600"
                              title="Edit rate"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setErrorMsg(null);
                                try {
                                  await deleteCatalogItem(item.id);
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : "Could not delete item.");
                                }
                              }}
                              className="glass-subtle rounded-lg p-1.5 text-slate-500 hover:text-red-600"
                              title="Delete item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
