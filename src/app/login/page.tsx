"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BookOpen } from "lucide-react";

type Mode = "login" | "register" | "forgot";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function getSafeNext() {
    const raw = new URLSearchParams(window.location.search).get("next");
    if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
    return raw;
  }

  function resetMessages() {
    setMessage("");
    setError("");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    window.location.href = getSafeNext();
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    const supabase = createClient();

    // First try signing up
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
            options: {
        data: { full_name: name },
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(
          getSafeNext()
        )}`,
      },
    });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    // If the user already exists (repeated signup), resend the OTP email
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });
      if (resendError) {
        setError(resendError.message);
        return;
      }
    }

    setAwaitingOtp(true);
    setMessage("We sent an 8-digit OTP to your email. Enter it below to verify.");
  }

  async function handleResendOtp() {
    resetMessages();
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setMessage("A new 8-digit OTP has been sent to your email.");
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otp.trim(),
      type: "signup",
    });

    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    window.location.href = getSafeNext();
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/confirm?next=/auth/reset`,
    });

    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setMessage("Password reset link sent. Check your email.");
  }

   return (
    <main className="relative flex min-h-screen flex-col overflow-hidden text-slate-900">
      {/* Ambient background orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-indigo-400/25 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute -bottom-28 left-1/3 h-80 w-80 rounded-full bg-cyan-300/20 blur-3xl" />
      </div>

      {/* Back button */}
      <div className="px-6 pt-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
        >
          ← Back to ParaKhata
        </Link>
      </div>

      {/* Two-column layout */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-10 px-6 py-8 lg:flex-row lg:gap-16">
        {/* LEFT: brand + hero image */}
        <section className="flex w-full max-w-md flex-col items-start lg:w-1/2">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-lg shadow-indigo-600/25 ring-1 ring-white/40">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                ParaKhata
              </h1>
              <p className="text-xs font-medium text-slate-500">
                PS-02 · Digital Khata
              </p>
            </div>
          </div>

          {/* Khata hero image */}
          <div className="relative mt-6 h-56 w-full overflow-hidden rounded-2xl border border-white/60 shadow-lg shadow-indigo-500/10 sm:h-64">
            <img
              src="/khata-hero.jpg"
              alt="Traditional khata with glowing rupee symbols"
              className="h-full w-full object-cover"
            />
          </div>

          <h2 className="mt-6 text-3xl font-bold leading-tight text-slate-900">
            The khata that <span className="text-indigo-600">remembers</span> your
            regulars.
          </h2>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Turn WhatsApp messages into orders, dues and daily collections. Every
            customer has their own memory space — so &quot;same as last time&quot; pulls
            their usual items and pending dues before the order is even drafted.
          </p>

          <ul className="mt-5 space-y-2 text-sm text-slate-600">
            <li>• Remembers usual items and dues per customer</li>
            <li>• Prices strictly from your Rate Card — never invented</li>
            <li>• Bengali &amp; English, voice and reminders</li>
          </ul>
        </section>

        {/* RIGHT: auth card */}
        <section className="w-full max-w-md">
          <div className="rounded-2xl border border-white/60 bg-white/85 p-8 shadow-xl shadow-indigo-500/10 backdrop-blur-xl">
            {awaitingOtp ? (
              <>
                <h1 className="mb-2 text-2xl font-bold text-slate-900">
                  Verify your email
                </h1>
                <p className="mb-6 text-sm text-slate-500">
                  Enter the 8-digit code sent to{" "}
                  <span className="font-medium text-slate-700">{email}</span>.
                </p>
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="12345678"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-lg tracking-widest focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loading ? "Verifying…" : "Verify OTP"}
                  </button>
                </form>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="mt-3 w-full text-xs text-blue-600 hover:underline disabled:opacity-50"
                >
                  Didn&apos;t receive it? Resend OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAwaitingOtp(false);
                    resetMessages();
                  }}
                  className="mt-3 w-full text-xs text-slate-500 hover:text-slate-700"
                >
                  ← Back
                </button>
              </>
            ) : (
              <>
                <div className="mb-6 flex rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      resetMessages();
                    }}
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                      mode === "login"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      resetMessages();
                    }}
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                      mode === "register"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    Register
                  </button>
                </div>

                {mode === "login" && (
                  <>
                    <h1 className="mb-6 text-2xl font-bold text-slate-900">
                      Welcome back
                    </h1>
                    <form onSubmit={handleLogin} className="space-y-4">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {loading ? "Signing in…" : "Sign in"}
                      </button>
                    </form>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        resetMessages();
                      }}
                      className="mt-4 w-full text-xs text-blue-600 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </>
                )}

                {mode === "register" && (
                  <>
                    <h1 className="mb-6 text-2xl font-bold text-slate-900">
                      Create your account
                    </h1>
                    <form onSubmit={handleRegister} className="space-y-4">
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password (min 6 characters)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {loading ? "Creating account…" : "Register"}
                      </button>
                    </form>
                  </>
                )}

                {mode === "forgot" && (
                  <>
                    <h1 className="mb-2 text-2xl font-bold text-slate-900">
                      Reset password
                    </h1>
                    <p className="mb-6 text-sm text-slate-500">
                      Enter your email and we&apos;ll send a reset link.
                    </p>
                    <form onSubmit={handleForgot} className="space-y-4">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {loading ? "Sending…" : "Send reset link"}
                      </button>
                    </form>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("login");
                        resetMessages();
                      }}
                      className="mt-4 w-full text-xs text-slate-500 hover:text-slate-700"
                    >
                      ← Back to sign in
                    </button>
                  </>
                )}
              </>
            )}

            {message && <p className="mt-4 text-sm text-green-700">{message}</p>}
            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          </div>
        </section>
      </div>
    </main>
  );
}