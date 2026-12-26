"use client";

import { useState, useEffect } from "react";
import { StoreSettings, DaySchedule, WeeklySchedule } from "@/types";
import {
  saveStoreSettingsOptimistic,
  fetchStoreSettingsFromDB,
  getStoredStoreSettings,
  subscribePOSSync,
  DEFAULT_STORE_SETTINGS,
} from "@/lib/data-service";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Clock,
  Store,
  CheckCircle2,
  XCircle,
  Save,
  Calendar,
  X,
} from "lucide-react";
import { toast } from "sonner";

interface StoreOperationalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (updated: StoreSettings) => void;
}

const DEFAULT_DAYS: WeeklySchedule = [
  { dayName: "Senin", isOpen: true, openTime: "08:00", closeTime: "22:00" },
  { dayName: "Selasa", isOpen: true, openTime: "08:00", closeTime: "22:00" },
  { dayName: "Rabu", isOpen: true, openTime: "08:00", closeTime: "22:00" },
  { dayName: "Kamis", isOpen: true, openTime: "08:00", closeTime: "22:00" },
  { dayName: "Jumat", isOpen: true, openTime: "08:00", closeTime: "23:00" },
  { dayName: "Sabtu", isOpen: true, openTime: "08:00", closeTime: "23:00" },
  { dayName: "Minggu", isOpen: true, openTime: "08:00", closeTime: "22:00" },
];

export default function StoreOperationalModal({
  isOpen,
  onClose,
  onSaved,
}: StoreOperationalModalProps) {
  const [settings, setSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );
  const [isOpenState, setIsOpenState] = useState<boolean>(true);
  const [openTime, setOpenTime] = useState<string>("08:00");
  const [closeTime, setCloseTime] = useState<string>("22:00");
  const [isAutoSchedule, setIsAutoSchedule] = useState<boolean>(true);
  const [closedReason, setClosedReason] = useState<string>(
    "Kedai sedang istirahat / tutup sementara."
  );
  const [storeName, setStoreName] = useState<string>("Kedai Nyamleng");
  const [whatsapp, setWhatsapp] = useState<string>("085113661387");
  const [address, setAddress] = useState<string>(
    "Jl. Laksada Adi Sucipto Gg.14 No 42, Kelurahan Blimbing, Kota Malang"
  );
  const [weeklySchedule, setWeeklySchedule] =
    useState<WeeklySchedule>(DEFAULT_DAYS);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"general" | "weekly">("weekly");
  const [currentTimeWIB, setCurrentTimeWIB] = useState<string>("");
  const [currentDayName, setCurrentDayName] = useState<string>("Senin");

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setSettings(getStoredStoreSettings());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const updateClockAndDay = () => {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    setCurrentTimeWIB(`${hours}:${minutes}`);
    const daysMap = [
      "Minggu",
      "Senin",
      "Selasa",
      "Rabu",
      "Kamis",
      "Jumat",
      "Sabtu",
    ];
    setCurrentDayName(daysMap[now.getDay()]);
  };

  useEffect(() => {
    const id = requestAnimationFrame(updateClockAndDay);
    const timer = setInterval(updateClockAndDay, 5000);
    return () => {
      cancelAnimationFrame(id);
      clearInterval(timer);
    };
  }, []);

  const loadSettings = () => {
    fetchStoreSettingsFromDB().then((data) => {
      setSettings(data);
      setIsOpenState(data.isOpen ?? true);
      setOpenTime(data.openTime || "08:00");
      setCloseTime(data.closeTime || "22:00");
      setIsAutoSchedule(data.isAutoSchedule ?? true);
      setClosedReason(
        data.closedReason || "Kedai sedang istirahat / tutup sementara."
      );
      setStoreName(data.storeName || "Kedai Nyamleng");
      setWhatsapp(data.whatsapp || "085113661387");
      setAddress(
        data.address ||
          "Jl. Laksada Adi Sucipto Gg.14 No 42, Kelurahan Blimbing, Kota Malang"
      );

      if (data.weeklySchedule) {
        try {
          const parsed =
            typeof data.weeklySchedule === "string"
              ? JSON.parse(data.weeklySchedule)
              : data.weeklySchedule;
          if (Array.isArray(parsed) && parsed.length > 0) {
            setWeeklySchedule(parsed);
          }
        } catch {
          setWeeklySchedule(DEFAULT_DAYS);
        }
      }
    });
  };

  useEffect(() => {
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  useEffect(() => {
    const unsubscribe = subscribePOSSync((type, payload) => {
      if (type === "STORE_SETTINGS_UPDATED" && payload) {
        const data = payload as StoreSettings;
        setSettings(data);
        setIsOpenState(data.isOpen ?? true);
        setOpenTime(data.openTime || "08:00");
        setCloseTime(data.closeTime || "22:00");
        setIsAutoSchedule(data.isAutoSchedule ?? true);
        setClosedReason(
          data.closedReason || "Kedai sedang istirahat / tutup sementara."
        );
        if (data.weeklySchedule) {
          try {
            const parsed =
              typeof data.weeklySchedule === "string"
                ? JSON.parse(data.weeklySchedule)
                : data.weeklySchedule;
            if (Array.isArray(parsed)) setWeeklySchedule(parsed);
          } catch {
            // ignore
          }
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const todaySchedule = weeklySchedule.find(
    (d) => d.dayName === currentDayName
  ) || {
    dayName: currentDayName,
    isOpen: true,
    openTime: "08:00",
    closeTime: "22:00",
  };

  const isCurrentlyWithinHours = () => {
    if (!currentTimeWIB || !todaySchedule) return true;
    return (
      todaySchedule.isOpen &&
      currentTimeWIB >= todaySchedule.openTime &&
      currentTimeWIB <= todaySchedule.closeTime
    );
  };

  const effectiveStatus = isAutoSchedule
    ? isCurrentlyWithinHours() && isOpenState
    : isOpenState;

  const handleUpdateDay = (
    index: number,
    field: "isOpen" | "openTime" | "closeTime",
    val: boolean | string
  ) => {
    const updated = [...weeklySchedule];
    updated[index] = { ...updated[index], [field]: val };
    setWeeklySchedule(updated);
  };

  const handleApplyToAllDays = (sourceDay: DaySchedule) => {
    const updated = weeklySchedule.map((d) => ({
      ...d,
      openTime: sourceDay.openTime,
      closeTime: sourceDay.closeTime,
    }));
    setWeeklySchedule(updated);
    toast.success(
      `Jam ${sourceDay.openTime}–${sourceDay.closeTime} diterapkan ke 7 hari`
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Partial<StoreSettings> = {
        isOpen: isOpenState,
        openTime: todaySchedule.openTime || openTime,
        closeTime: todaySchedule.closeTime || closeTime,
        isAutoSchedule,
        closedReason,
        storeName,
        whatsapp,
        address,
        weeklySchedule: JSON.stringify(weeklySchedule),
      };

      await saveStoreSettingsOptimistic(payload, settings);
      if (onSaved) {
        onSaved({ ...settings, ...payload });
      }
      toast.success("Jadwal operasional & profil kedai tersimpan");
      onClose();
    } catch (err) {
      console.error("Failed to save operational settings:", err);
      toast.error("Gagal menyimpan pengaturan operasional kedai.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[96vw] sm:w-[94vw] md:max-w-3xl max-h-[90vh] p-0 overflow-hidden bg-surface-card border border-border-warm shadow-ambient-lg rounded-3xl flex flex-col"
      >
        {/* Header */}
        <div className="bg-[#181412] px-5 py-4 text-white flex items-center justify-between shrink-0 border-b border-[#2A2420]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div>
              <DialogTitle className="font-heading text-base font-bold text-white">
                Jam Operasional &amp; Profil Kedai
              </DialogTitle>
              <p className="text-xs text-[#B6ADA5]">
                Jadwal 7 hari tersinkronisasi realtime ke Menu Digital
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        {/* Status Banner + Tabs */}
        <div className="px-5 pt-4 space-y-3 shrink-0 bg-surface-card border-b border-border-warm pb-3">
          <div
            className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 ${
              effectiveStatus
                ? "bg-forest-50 border-forest-200 dark:bg-forest-700/20 dark:border-forest-600/40"
                : "bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800/50"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  effectiveStatus
                    ? "bg-forest-600 text-white"
                    : "bg-rose-600 text-white"
                }`}
              >
                {effectiveStatus ? (
                  <CheckCircle2 className="w-5 h-5" strokeWidth={2} />
                ) : (
                  <XCircle className="w-5 h-5" strokeWidth={2} />
                )}
              </div>
              <div>
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-secondary block tabular-nums">
                  Status Live — {currentDayName}, {currentTimeWIB} WIB
                </span>
                <span
                  className={`font-heading text-sm font-bold ${
                    effectiveStatus
                      ? "text-forest-600 dark:text-forest-200"
                      : "text-rose-600 dark:text-rose-300"
                  }`}
                >
                  {effectiveStatus
                    ? "Sedang Buka — Menerima Pesanan"
                    : "Sedang Tutup — Tidak Menerima Pesanan"}
                </span>
              </div>
            </div>

            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-surface-card border border-border-warm text-ink-primary tabular-nums">
              {todaySchedule.openTime} – {todaySchedule.closeTime} WIB
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-muted border border-border-warm">
            <button
              type="button"
              onClick={() => setActiveTab("weekly")}
              className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "weekly"
                  ? "bg-[#181412] text-white dark:bg-brand-500 shadow-xs"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>Jadwal 7 Hari</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "general"
                  ? "bg-[#181412] text-white dark:bg-brand-500 shadow-xs"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Store className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>Saklar Manual &amp; Profil</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSave}
          className="p-5 space-y-4 overflow-y-auto flex-1 bg-surface-canvas/40"
        >
          {activeTab === "weekly" && (
            <div className="space-y-2.5">
              {weeklySchedule.map((day, idx) => {
                const isToday = day.dayName === currentDayName;
                return (
                  <div
                    key={day.dayName}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
                      isToday
                        ? "bg-brand-50/70 dark:bg-brand-500/10 border-brand-300"
                        : day.isOpen
                        ? "bg-surface-card border-border-warm"
                        : "bg-surface-muted/50 border-border-warm/60 opacity-65"
                    }`}
                  >
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateDay(idx, "isOpen", !day.isOpen)
                        }
                        className={`w-10 h-8 rounded-xl font-bold text-[11px] flex items-center justify-center transition-colors cursor-pointer ${
                          day.isOpen
                            ? "bg-forest-600 text-white"
                            : "bg-surface-muted border border-border-warm text-ink-muted"
                        }`}
                      >
                        {day.isOpen ? "ON" : "OFF"}
                      </button>

                      <div>
                        <span className="font-heading font-bold text-sm text-ink-primary flex items-center gap-1.5">
                          {day.dayName}
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-brand-500 text-white">
                              Hari Ini
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-ink-muted">
                          {day.isOpen ? "Buka menerima pesanan" : "Libur / Tutup"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 bg-surface-card px-2.5 py-1 rounded-xl border border-border-warm tabular-nums">
                        <Clock
                          className="w-3.5 h-3.5 text-ink-muted"
                          strokeWidth={1.85}
                        />
                        <Input
                          type="time"
                          disabled={!day.isOpen}
                          value={day.openTime}
                          onChange={(e) =>
                            handleUpdateDay(idx, "openTime", e.target.value)
                          }
                          className="h-8 w-22 text-xs font-semibold border-0 bg-transparent p-0 focus-visible:ring-0 text-center"
                        />
                        <span className="text-xs text-ink-muted">–</span>
                        <Input
                          type="time"
                          disabled={!day.isOpen}
                          value={day.closeTime}
                          onChange={(e) =>
                            handleUpdateDay(idx, "closeTime", e.target.value)
                          }
                          className="h-8 w-22 text-xs font-semibold border-0 bg-transparent p-0 focus-visible:ring-0 text-center"
                        />
                        <span className="text-[11px] font-medium text-ink-muted">
                          WIB
                        </span>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleApplyToAllDays(day)}
                        className="h-8 px-2.5 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary hover:bg-surface-muted cursor-pointer rounded-xl shrink-0"
                      >
                        Samakan
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === "general" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink-primary">
                  Saklar Manual Override
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsOpenState(true)}
                    className={`p-3 rounded-2xl border text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      isOpenState
                        ? "bg-forest-600 text-white border-forest-600 shadow-xs"
                        : "bg-surface-card hover:bg-surface-muted text-ink-secondary border-border-warm"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                    <span>Buka Kedai</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsOpenState(false)}
                    className={`p-3 rounded-2xl border text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      !isOpenState
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "bg-surface-card hover:bg-surface-muted text-ink-secondary border-border-warm"
                    }`}
                  >
                    <XCircle className="w-4 h-4" strokeWidth={2} />
                    <span>Tutup Sementara</span>
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-surface-card border border-border-warm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAutoSchedule}
                  onChange={(e) => setIsAutoSchedule(e.target.checked)}
                  className="w-4.5 h-4.5 rounded accent-brand-500 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-semibold text-ink-primary block">
                    Mode Jadwal Otomatis 7 Hari
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    Status Menu Digital mengikuti jam buka/tutup setiap hari secara otomatis.
                  </span>
                </div>
              </label>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink-primary">
                  Pesan Saat Kedai Tutup
                </label>
                <Input
                  type="text"
                  value={closedReason}
                  onChange={(e) => setClosedReason(e.target.value)}
                  className="h-10 text-xs bg-surface-card border-border-warm rounded-xl w-full"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink-primary">
                    Nama Kedai
                  </label>
                  <Input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="h-10 font-semibold text-xs bg-surface-card border-border-warm rounded-xl w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink-primary">
                    WhatsApp Layanan
                  </label>
                  <Input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="h-10 font-mono font-semibold text-xs bg-surface-card border-border-warm rounded-xl w-full"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-ink-primary">
                    Alamat Usaha
                  </label>
                  <Input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="h-10 text-xs bg-surface-card border-border-warm rounded-xl w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="pt-3 border-t border-border-warm flex items-center justify-between gap-3 shrink-0">
            <span className="text-[11px] text-ink-muted hidden sm:inline">
              Sinkronisasi langsung ke Supabase &amp; Menu Digital
            </span>

            <div className="flex items-center gap-2 ml-auto">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="h-10 px-5 text-xs font-semibold rounded-xl border-border-warm cursor-pointer"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 px-6 text-xs font-bold gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white cursor-pointer"
              >
                <Save className="w-4 h-4" strokeWidth={2} />
                <span>{saving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
