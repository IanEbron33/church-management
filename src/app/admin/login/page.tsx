"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FormField, inputClassName } from "@/components/shared/form-field";
import { useToast } from "@/components/shared/toast";

function resolveLoginEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (trimmed.includes("@")) return trimmed;
  if (trimmed.toLowerCase() === "admin") {
    return (
      process.env.NEXT_PUBLIC_ADMIN_LOGIN_EMAIL ?? "admin@fcf.church"
    );
  }
  return `${trimmed.toLowerCase()}@fcf.church`;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const trimmed = username.trim();
      let email = resolveLoginEmail(trimmed);

      // Look up custom username if the admin changed it in Settings
      if (!trimmed.includes("@")) {
        const { data: resolvedEmail, error: rpcError } = await supabase.rpc(
          "resolve_admin_login_email",
          { p_username: trimmed }
        );
        if (!rpcError && resolvedEmail) {
          email = resolvedEmail;
        }
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        if (signInError.message.toLowerCase().includes("email not confirmed")) {
          setError("Email is not confirmed yet. Enable Auto Confirm or confirm the user in Supabase Auth.");
        } else if (signInError.message.toLowerCase().includes("invalid login credentials")) {
          setError(`Invalid credentials for ${email}. Make sure this user exists in Supabase Auth.`);
        } else {
          setError(signInError.message);
        }
        setLoading(false);
        return;
      }

      setRedirecting(true);
      showToast("Welcome back, Admin!", "success");
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Please try again.");
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-church-ice/60 px-4 py-10">
      {/* Smooth full-screen loading overlay while verifying / redirecting */}
      {(loading || redirecting) && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-in fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-white/85 px-6 backdrop-blur-sm"
        >
          <div className="relative flex h-20 w-20 items-center justify-center">
            <span className="absolute inset-0 rounded-full border-4 border-church-ice-border" />
            <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-church-sky border-r-church-navy" />
            <div className="relative h-12 w-12 overflow-hidden rounded-full bg-white shadow-xs">
              <Image
                src="/images/church-logo.jpg"
                alt="Family Christian Fellowship logo"
                fill
                sizes="48px"
                className="object-cover"
              />
            </div>
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-church-navy">
              {redirecting ? "Entering Admin Portal..." : "Signing you in..."}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Please wait a moment
            </p>
          </div>
        </div>
      )}

      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4 h-16 w-16 overflow-hidden rounded-full border border-church-ice-border bg-white shadow-xs">
            <Image
              src="/images/church-logo.jpg"
              alt="Family Christian Fellowship logo"
              fill
              sizes="64px"
              className="object-cover"
              priority
            />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-church-ice px-3 py-1 text-xs font-medium text-church-navy">
            <Lock className="h-3.5 w-3.5 text-church-sky" aria-hidden="true" />
            <span>Admin Portal</span>
          </div>
          <h1 className="mt-3 text-xl font-bold tracking-tight text-church-navy">
            Sign in to continue
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Family Christian Fellowship
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <FormField label="Username" htmlFor="admin-username" required>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Admin"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Password" htmlFor="admin-password" required>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={`${inputClassName} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-church-navy"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </FormField>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-church-navy-dark disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? "Signing in..." : "Sign In"}</span>
          </button>
        </form>

        <Link
          href="/"
          className="mt-5 inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-church-navy"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Homepage</span>
        </Link>
      </div>
    </main>
  );
}
