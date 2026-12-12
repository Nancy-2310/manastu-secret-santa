"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { api, StatusPill, ToastProvider, useToast } from "./ui";

type EventSummary = { id: string; name: string; event_date: string | null; status: string; participant_count: number; revealed_count: number; created_at: string };

export function EventsHome() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}

export function AdminHeader({ children }: { children?: React.ReactNode }) {
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin");
    router.refresh();
  };
  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-void/60 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <div className="flex items-center gap-4">
          <Link href="/admin" aria-label="Mission control home"><Logo /></Link>
          <span className="hidden rounded-full border border-plasma/30 px-2.5 py-0.5 font-display text-[0.65rem] tracking-[0.25em] text-plasma uppercase sm:inline">Mission control</span>
        </div>
        <div className="flex items-center gap-2">
          {children}
          <button type="button" onClick={logout} className="btn-ghost !py-2 text-[0.7rem]">Log out</button>
        </div>
      </div>
    </header>
  );
}

function Inner() {
  const toast = useToast();
  const router = useRouter();
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [name, setName] = useState(`Manastu Space Secret Santa ${new Date().getFullYear()}`);
  const [date, setDate] = useState(`${new Date().getFullYear()}-12-24`);
  const [budget, setBudget] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api<{ events: EventSummary[] }>("/api/admin/events").then((d) => setEvents(d.events)).catch((e) => toast("err", e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { event } = await api<{ event: { id: string } }>("/api/admin/events", { method: "POST", json: { name, event_date: date || null, gift_budget: budget || null } });
      router.push(`/admin/events/${event.id}`);
    } catch (err) {
      toast("err", (err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <AdminHeader />
      <main id="main" className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
        <h1 className="font-display text-3xl font-extrabold">Secret Santa events</h1>
        <p className="mt-1 text-silver">Create an event, add participants, run the draw, then send invitations.</p>
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <section className="glass rounded-3xl p-2 sm:p-4" aria-labelledby="ev-list">
            <h2 id="ev-list" className="sr-only">Events</h2>
            {events === null ? (
              <p className="p-6 text-silver">Loading events…</p>
            ) : events.length === 0 ? (
              <div className="p-10 text-center">
                <div className="text-5xl" aria-hidden="true">🛰️</div>
                <p className="mt-4 font-display text-lg font-bold">No missions yet</p>
                <p className="mt-1 text-sm text-silver">Create your first Secret Santa event with the form.</p>
              </div>
            ) : (
              <ul className="divide-y divide-white/5">
                {events.map((ev) => (
                  <li key={ev.id}>
                    <Link href={`/admin/events/${ev.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 transition hover:bg-white/5">
                      <div>
                        <p className="font-display font-bold">{ev.name}</p>
                        <p className="text-xs text-silver/70">{ev.participant_count} participants · {ev.revealed_count} revealed{ev.event_date ? ` · gift day ${ev.event_date}` : ""}</p>
                      </div>
                      <StatusPill status={ev.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <form onSubmit={create} className="glass h-fit rounded-3xl p-6">
            <h2 className="font-display text-lg font-bold">Create event</h2>
            <label className="label mt-4" htmlFor="ev-name">Event name</label>
            <input id="ev-name" className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
            <label className="label mt-4" htmlFor="ev-date">Gift exchange date (optional)</label>
            <input id="ev-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            <label className="label mt-4" htmlFor="ev-budget">Gift budget (optional)</label>
            <input id="ev-budget" className="input" placeholder="e.g. ₹1,000" maxLength={60} value={budget} onChange={(e) => setBudget(e.target.value)} />
            <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? "Creating…" : "Create event"}</button>
          </form>
        </div>
      </main>
    </>
  );
}
