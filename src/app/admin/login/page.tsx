"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Lock } from "lucide-react";
import { adminSignInAction } from "@/app/admin/actions";

export default function AdminLoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const res = await adminSignInAction(formData);

    if (res.ok) {
      router.push("/admin");
      router.refresh();
      return;
    }

    setError(res.error || "Sign-in failed.");
    setLoading(false);
  };

  return (
    <main className="ny-section flex min-h-screen w-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px] border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 p-7 sm:p-9">
        <div className="flex flex-col items-center border-b border-[var(--ny-line)] pb-6 text-center">
          <Image
            src="/logo.svg"
            alt="Nairobi Yetu"
            width={116}
            height={44}
            priority
            unoptimized
            className="ny-brand-mark h-9 w-auto object-contain"
          />
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
            047 Operations Command
          </p>
          <h1 className="ny-display mt-1.5 text-xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)]">
            Admin Sign In
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
            >
              Studio Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="admin@nairobiyetu.com"
              className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
            >
              Password
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••••••"
              className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 border border-[#c93b32]/40 bg-[#c93b32]/10 p-3 text-xs text-[#e55c54]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="ny-pill h-12 w-full disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verifying Clearance...</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Enter Command Center</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--ny-line)] pt-4 text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
          <span>Zero-Trust RBAC</span>
          <Link href="/" className="ny-ulink hover:text-[var(--fg-strong)]">
            Return to Storefront
          </Link>
        </div>
      </div>
    </main>
  );
}