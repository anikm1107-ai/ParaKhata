"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Brain,
  ClipboardList,
  MessageSquareText,
  RotateCcw,
  Tag,
  Wallet,
} from "lucide-react";
import { useKhata } from "@/context/KhataContext";
import { SHOP_SUBTITLE } from "@/lib/mockData";
import { AuthButton } from "@/components/AuthButton";

const NAV_ITEMS = [
  { href: "/", label: "Order Desk", icon: MessageSquareText },
  { href: "/catalog", label: "Rate Card", icon: Tag },
  { href: "/daily", label: "Daily Run Sheet", icon: ClipboardList },
  { href: "/dues", label: "Khata & Dues", icon: Wallet },
  { href: "/memory", label: "Memory (Geniffy)", icon: Brain },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    shopName,
    customers,
    useLiveApi,
    setUseLiveApi,
    backendConfigured,
    resetDemoData,
  } = useKhata();

  if (pathname.startsWith("/login") || pathname.startsWith("/auth")) {
    return <>{children}</>;
  }

  const totalDue = customers.reduce((sum, c) => sum + c.dueAmount, 0);

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900">
      {/* Ambient Decorative Orbs for Glass Depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-indigo-400/25 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute -bottom-28 left-1/3 h-80 w-80 rounded-full bg-cyan-300/20 blur-3xl" />
      </div>

      {/* Floating Frosted Glass Header */}
      <header className="sticky top-0 z-30 border-b border-white/65 bg-white/55 backdrop-blur-2xl shadow-[0_6px_28px_rgba(31,24,20,0.06)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-lg shadow-indigo-600/25 ring-1 ring-white/40">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  ParaKhata
                </h1>
                <span className="rounded-full border border-sky-300/70 bg-sky-100/75 px-2 py-0.5 text-[11px] font-semibold text-sky-900 backdrop-blur-md">
                  PS-02
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {shopName} · {SHOP_SUBTITLE}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-100/55 px-3 py-1.5 text-xs font-semibold text-amber-950 backdrop-blur-md">
              <span>Total Khata Due:</span>
              <span>₹{totalDue.toLocaleString("en-IN")}</span>
            </div>

            <button
              type="button"
              onClick={() => backendConfigured && setUseLiveApi(!useLiveApi)}
              title={
                backendConfigured
                  ? "Toggle between Demo Mode and Partner Backend"
                  : "Set NEXT_PUBLIC_API_BASE_URL in .env.local to enable Live Backend"
              }
              className={`rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                useLiveApi && backendConfigured
                  ? "border border-emerald-400/60 bg-emerald-100/65 text-emerald-900"
                  : "border border-white/75 bg-white/55 text-slate-700 hover:bg-white/75"
              }`}
            >
              {useLiveApi && backendConfigured ? "● Live Backend" : "● Demo Mode"}
            </button>

            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1 rounded-xl border border-white/75 bg-white/55 px-2.5 py-1.5 text-xs font-medium text-slate-700 backdrop-blur-md hover:bg-white/80 transition"
              title="Reset test data"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Reset</span>
            </button>

            <AuthButton />
          </div>
        </div>

        {/* Frosted Pill Navigation */}
        <nav className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-indigo-600 to-sky-600 text-white shadow-md shadow-indigo-600/20 ring-1 ring-white/30"
                    : "text-slate-700 hover:bg-white/60 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}