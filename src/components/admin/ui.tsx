"use client";
import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    cache: "no-store",
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.reload();
    throw new Error("Session expired. Please log in again.");
  }
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`) as Error & { details?: unknown };
    err.details = data;
    throw err;
  }
  return data as T;
}

type Toast = { id: number; kind: "ok" | "err" | "info"; text: string };
const ToastCtx = createContext<(kind: Toast["kind"], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "err" ? 8000 : 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              role={t.kind === "err" ? "alert" : "status"}
              className={`glass pointer-events-auto rounded-xl border-l-4 px-4 py-3 text-sm ${t.kind === "err" ? "border-l-xmas" : t.kind === "ok" ? "border-l-plasma" : "border-l-gold"}`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function ConfirmDialog({
  open, title, children, confirmLabel, danger, requireText, onConfirm, onClose, busy,
}: {
  open: boolean; title: string; children: React.ReactNode; confirmLabel: string; danger?: boolean;
  requireText?: string; onConfirm: () => void; onClose: () => void; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setTyped("");
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);
  const ok = !requireText || typed.trim().toUpperCase() === requireText.toUpperCase();
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(92vw,520px)] rounded-2xl border border-white/15 bg-deep p-0 text-snow shadow-2xl backdrop:bg-void/80 backdrop:backdrop-blur-sm"
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok && !busy) onConfirm();
        }}
        className="p-6"
      >
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <div className="mt-3 space-y-2 text-sm text-silver">{children}</div>
        {requireText && (
          <label className="mt-4 block text-sm">
            <span className="text-silver">Type <code className="rounded bg-white/10 px-1.5 py-0.5 font-bold text-gold">{requireText}</code> to confirm</span>
            <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className="input mt-2" aria-label={`Type ${requireText} to confirm`} />
          </label>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={!ok || busy} className={danger ? "btn-primary" : "btn-primary !bg-[linear-gradient(135deg,#38B6FF,#1d7fc4)]"}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-silver/15 text-silver border-silver/30",
    drawn: "bg-gold/15 text-gold border-gold/40",
    locked: "bg-plasma/15 text-plasma border-plasma/40",
    not_sent: "bg-silver/10 text-silver/80 border-silver/20",
    dry_run: "bg-gold/10 text-gold border-gold/30",
    test_sent: "bg-gold/15 text-gold border-gold/40",
    sent: "bg-plasma/15 text-plasma border-plasma/40",
    failed: "bg-xmas/20 text-[#ff8b98] border-xmas/50",
    revealed: "bg-[#1f9d6b]/20 text-[#5fe0a8] border-[#1f9d6b]/50",
    pending: "bg-silver/10 text-silver/80 border-silver/20",
  };
  const label: Record<string, string> = {
    draft: "Draft", drawn: "Drawn · preview", locked: "Locked", not_sent: "Not sent", dry_run: "Dry run",
    test_sent: "Test sent", sent: "Sent", failed: "Failed", revealed: "Revealed", pending: "Pending",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap ${map[status] ?? map.draft}`}>
      {label[status] ?? status}
    </span>
  );
}

export function fmt(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
