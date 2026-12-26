"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Table, AlertCircle } from "lucide-react";

export default function OAuth2CallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("Memproses otorisasi Google API...");

  useEffect(() => {
    if (typeof window === "undefined") return;

    let navTimer: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      const urlParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.replace("#", "?")
      );

      const code = urlParams.get("code");
      const accessToken =
        hashParams.get("access_token") || urlParams.get("access_token");
      const error = urlParams.get("error") || hashParams.get("error");

      if (error) {
        setStatus("error");
        setMessage(`Gagal otorisasi Google API: ${error}`);
        navTimer = setTimeout(() => router.push("/laporan"), 3000);
        return;
      }

      if (code || accessToken) {
        if (accessToken) {
          localStorage.setItem("google_sheets_access_token", accessToken);
        }
        localStorage.setItem("google_sheets_connected", "true");
        localStorage.setItem(
          "google_sheets_connected_at",
          new Date().toISOString()
        );

        setStatus("success");
        setMessage(
          "Berhasil terhubung dengan Google Sheets API. Mengalihkan ke Laporan..."
        );

        navTimer = setTimeout(() => {
          router.push("/laporan?google_sheets_sync=success");
        }, 1500);
      } else {
        setStatus("success");
        setMessage("Endpoint Callback Google OAuth 2.0 siap digunakan.");
        navTimer = setTimeout(() => {
          router.push("/laporan");
        }, 2000);
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (navTimer) clearTimeout(navTimer);
    };
  }, [router]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="bg-surface-card rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-ambient border border-border-warm text-center space-y-4">
        <div className="w-14 h-14 bg-forest-50 text-forest-600 rounded-2xl mx-auto flex items-center justify-center border border-forest-200">
          <Table className="w-7 h-7" strokeWidth={1.85} />
        </div>

        <div>
          <h1 className="font-heading text-lg font-bold text-ink-primary">
            Google Sheets API OAuth 2.0
          </h1>
          <p className="text-xs text-ink-secondary mt-1">{message}</p>
        </div>

        <div className="py-2">
          {status === "loading" && (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-gold-600 bg-gold-50 px-3.5 py-1.5 rounded-full border border-gold-200">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memverifikasi Token Google...</span>
            </div>
          )}

          {status === "success" && (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-forest-600 bg-forest-50 px-3.5 py-1.5 rounded-full border border-forest-200">
              <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
              <span>Otorisasi Terverifikasi</span>
            </div>
          )}

          {status === "error" && (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 bg-rose-50 px-3.5 py-1.5 rounded-full border border-rose-200">
              <AlertCircle className="w-4 h-4" strokeWidth={2} />
              <span>Gagal Otorisasi Google</span>
            </div>
          )}
        </div>

        <p className="text-[10.5px] text-ink-muted font-mono">
          Kedai Nyamleng POS — OAuth 2.0 Callback
        </p>
      </div>
    </div>
  );
}
