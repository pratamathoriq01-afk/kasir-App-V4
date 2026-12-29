"use client";

import React, { useEffect, useState } from "react";
import { Lock, ArrowRight, Sparkles } from "lucide-react";
import { isDemoMode } from "@/lib/demo-mode";

export default function StaffPinGate() {
  const [status, setStatus] = useState<"checking" | "open" | "locked">(
    "checking"
  );
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (isDemoMode()) {
      const rafId = requestAnimationFrame(() => {
        if (active) setStatus("open");
      });
      return () => {
        active = false;
        cancelAnimationFrame(rafId);
      };
    }

    fetch("/api/staff-auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { required?: boolean; authenticated?: boolean }) => {
        if (!active) return;
        if (!data.required || data.authenticated) {
          setStatus("open");
        } else {
          setStatus("locked");
        }
      })
      .catch(() => {
        if (active) setStatus("open");
      });

    return () => {
      active = false;
    };
  }, []);

  if (status !== "locked") return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pin.trim() || submitting) return;
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/staff-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };
      if (res.ok && data.authenticated) {
        setStatus("open");
        setPin("");
      } else {
        setError(data.error || "PIN tidak sesuai.");
      }
    } catch {
      setError("Gagal memverifikasi PIN. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#181412]/90 p-4 backdrop-blur-md">
      <div className="w-full max-w-sm rounded-3xl border border-[#2E2723] bg-[#FAF8F5] p-6 text-[#181412] shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#181412] text-white">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Akses Kasir Produksi Terkunci
            </h2>
            <p className="text-xs text-[#6B625B]">
              Masukkan PIN staf untuk membuka data operasional asli.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Masukkan PIN Staf..."
            className="w-full rounded-xl border border-[#DDD5CE] bg-white px-4 py-3 text-center font-mono text-base tracking-[0.3em] text-[#181412] outline-none focus:border-[#181412]"
          />

          {error && (
            <p className="text-center text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!pin.trim() || submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#181412] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#2C2521] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Memverifikasi..." : "Buka Mode Produksi"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="mt-4 border-t border-[#E8E1DA] pt-4 text-center">
          <p className="text-[11px] text-[#6B625B]">
            Ingin mencoba demo portofolio Strata Labs?
          </p>
          <a
            href="/kasir?demo=true"
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Buka Mode Simulasi Aman (Tanpa PIN)
          </a>
        </div>
      </div>
    </div>
  );
}
