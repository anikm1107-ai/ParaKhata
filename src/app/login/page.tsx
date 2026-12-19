"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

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
    router.push("/");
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
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=/`,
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
    router.push("/");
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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <div className="mb-6">
        <Link href="/" className="text-sm text-blue-600 hover:underline">
          ← Back to ParaKhata
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        {awaitingOtp ? (
          <>
            <h1 className="mb-2 text-2xl font-bold text-slate-900">Verify your email</h1>
            <p className="mb-6 text-sm text-slate-500">
              Enter the 8-digit code sent to <span className="font-medium text-slate-700">{email}</span>.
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
              onClick={() => { setAwaitingOtp(false); resetMessages(); }}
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
                onClick={() => { setMode("login"); resetMessages(); }}
                className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                  mode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => { setMode("register"); resetMessages(); }}
                className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                  mode === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                Register
              </button>
            </div>

            {mode === "login" && (
              <>
                <h1 className="mb-6 text-2xl font-bold text-slate-900">Welcome back</h1>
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
                  onClick={() => { setMode("forgot"); resetMessages(); }}
                  className="mt-4 w-full text-xs text-blue-600 hover:underline"
                >
                  Forgot password?
                </button>
              </>
            )}

            {mode === "register" && (
              <>
                <h1 className="mb-6 text-2xl font-bold text-slate-900">Create your account</h1>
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
                <h1 className="mb-2 text-2xl font-bold text-slate-900">Reset password</h1>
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
                  onClick={() => { setMode("login"); resetMessages(); }}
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
    </main>
  );
}