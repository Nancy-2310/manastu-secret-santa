"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminHeader } from "./EventsHome";
import { api, ConfirmDialog, fmt, StatusPill, ToastProvider, useToast } from "./ui";

type Participant = {
  id: string; name: string; email: string; has_link: boolean; token_issued_at: string | null;
  invite_status: string; invite_sent_at: string | null; invite_error: string | null; invite_attempts: number;
  first_viewed_at: string | null; last_viewed_at: string | null; view_count: number;
};
type Assignment = {
  giver_id: string; giver_name: string; giver_email: string; receiver_id: string; receiver_name: string;
  receiver_email: string; assigned_at: string; revealed_at: string | null; invite_status: string;
};
type EventRow = {
  id: string; name: string; event_date: string | null; gift_budget: string | null; welcome_message: string | null;
  reveal_message: string | null; revisit_message: string | null; links_expire_at: string | null;
  status: "draft" | "drawn" | "locked"; drawn_at: string | null; locked_at: string | null;
};
type Dashboard = {
  event: EventRow; participants: Participant[]; assignments: Assignment[];
  stats: { participants: number; invited: number; testInvited: number; failed: number; viewed: number; revealed: number; assigned: number };
};
type EmailInfo = { mode: "dry-run" | "test" | "live"; provider?: string; from: string; hasApiKey: boolean; missing?: string[]; testRecipient: string | null; liveConfirmation: string };
type Tab = "participants" | "assignments" | "invitations" | "settings";

export function EventDashboard({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Inner id={id} />
    </ToastProvider>
  );
}

function Inner({ id }: { id: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [emailInfo, setEmailInfo] = useState<EmailInfo | null>(null);
  const [tab, setTab] = useState<Tab>("participants");
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Dashboard>(`/api/admin/events/${id}`));
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    void load();
    api<EmailInfo>(`/api/admin/events/${id}/invitations`).then(setEmailInfo).catch(() => {});
    // Live updates: participants reveal while the organiser watches.
    const t = setInterval(() => { if (!document.hidden) void load(); }, 15000);
    return () => clearInterval(t);
  }, [id, load]);

  useEffect(() => {
    if (data && tab === "participants" && data.event.status !== "draft") setTab(data.event.status === "locked" ? "invitations" : "assignments");
    // only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.event.id]);

  if (loadError && !data) {
    return (
      <>
        <AdminHeader />
        <main className="mx-auto max-w-3xl px-4 py-20 text-center">
          <p className="text-lg">{loadError}</p>
          <Link href="/admin" className="btn-ghost mt-6">Back to events</Link>
        </main>
      </>
    );
  }
  if (!data) {
    return (
      <>
        <AdminHeader />
        <p className="p-10 text-center text-silver" role="status">Loading mission data…</p>
      </>
    );
  }

  const { event, stats } = data;
  const steps = [
    { label: "Add participants", done: stats.participants >= 3 },
    { label: "Generate & preview", done: event.status !== "draft" },
    { label: "Lock the draw", done: event.status === "locked" },
    { label: "Send invitations", done: stats.invited > 0 && stats.invited === stats.participants },
    { label: "Track reveals", done: stats.revealed > 0 && stats.revealed === stats.assigned },
  ];

  return (
    <>
      <AdminHeader>
        <Link href="/admin" className="btn-ghost !py-2 text-[0.7rem]">All events</Link>
      </AdminHeader>
      <main id="main" className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{event.name}</h1>
              <StatusPill status={event.status} />
            </div>
            <p className="mt-1 text-sm text-silver">
              {event.event_date ? `Gift exchange ${event.event_date}` : "No gift date set"}
              {event.gift_budget ? ` · Budget ${event.gift_budget}` : ""}
              {event.locked_at ? ` · Locked ${fmt(event.locked_at)}` : ""}
            </p>
          </div>
          {emailInfo && <EmailModeBadge info={emailInfo} />}
        </div>

        <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Progress">
          {steps.map((s, i) => (
            <li key={s.label} className={`rounded-xl border px-3 py-2 text-xs ${s.done ? "border-plasma/40 bg-plasma/10" : "border-white/10 bg-white/5"}`}>
              <span className="font-display font-bold text-plasma">{s.done ? "✓" : `0${i + 1}`}</span> <span className="text-silver">{s.label}</span>
            </li>
          ))}
        </ol>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Participants" value={stats.participants} />
          <Stat label="Invited (live)" value={stats.invited} sub={stats.testInvited ? `${stats.testInvited} test/dry-run` : undefined} />
          <Stat label="Link opened" value={stats.viewed} />
          <Stat label="Revealed" value={stats.revealed} accent />
          <Stat label="Pending reveal" value={Math.max(0, stats.assigned - stats.revealed)} />
        </div>

        <div role="tablist" aria-label="Dashboard sections" className="mt-8 flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-white/5 p-1">
          {(["participants", "assignments", "invitations", "settings"] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-xl px-4 py-2.5 font-display text-sm font-semibold capitalize whitespace-nowrap transition ${tab === t ? "bg-plasma/15 text-white shadow-[inset_0_0_0_1px_rgba(56,182,255,0.4)]" : "text-silver hover:text-white"}`}
            >
              {t === "assignments" ? "Assignment record" : t}
            </button>
          ))}
        </div>

        <div className="mt-6" role="tabpanel">
          {tab === "participants" && <ParticipantsTab data={data} reload={load} />}
          {tab === "assignments" && <AssignmentsTab data={data} reload={load} />}
          {tab === "invitations" && <InvitationsTab data={data} reload={load} info={emailInfo} />}
          {tab === "settings" && <SettingsTab event={event} reload={load} />}
        </div>
      </main>
    </>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: number; sub?: string; accent?: boolean }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-[0.65rem] tracking-[0.15em] text-silver/70 uppercase">{label}</p>
      <p className={`mt-1 font-display text-3xl font-extrabold ${accent ? "text-gold" : ""}`}>{value}</p>
      {sub && <p className="text-[0.7rem] text-silver/60">{sub}</p>}
    </div>
  );
}

function EmailModeBadge({ info }: { info: EmailInfo }) {
  const text =
    info.mode === "live" ? "LIVE email: real participants" : info.mode === "test" ? `TEST email → ${info.testRecipient ?? "?"}` : "DRY RUN: no emails are sent";
  const cls = info.mode === "live" ? "border-xmas/60 bg-xmas/15 text-[#ff8b98]" : info.mode === "test" ? "border-gold/50 bg-gold/10 text-gold" : "border-silver/30 bg-white/5 text-silver";
  return <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${cls}`}>✉️ {text}{info.mode !== "dry-run" && info.provider ? ` · via ${info.provider === "smtp" ? "SMTP" : "Resend"}` : ""}</span>;
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------
function ParticipantsTab({ data, reload }: { data: Dashboard; reload: () => Promise<void> }) {
  const toast = useToast();
  const editable = data.event.status === "draft";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string; email: string } | null>(null);
  const [csv, setCsv] = useState<{ text: string; preview: { name: string; email: string }[]; fileName: string } | null>(null);
  const [csvErrors, setCsvErrors] = useState<{ row: number; message: string }[] | null>(null);
  const [mode, setMode] = useState<"append" | "replace">("replace");
  const [removing, setRemoving] = useState<Participant | null>(null);
  const base = `/api/admin/events/${data.event.id}/participants`;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(base, { method: "POST", json: { name, email } });
      setName("");
      setEmail("");
      toast("ok", `${name} added`);
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    setCsvErrors(null);
    setCsv(null);
    if (!file) return;
    if (file.size > 200_000) return toast("err", "CSV is too large (max 200 KB).");
    const text = await file.text();
    try {
      const r = await api<{ preview: { name: string; email: string }[] }>(`${base}/import`, { method: "POST", json: { csv: text, dryRun: true } });
      setCsv({ text, preview: r.preview, fileName: file.name });
    } catch (err) {
      const d = (err as Error & { details?: { errors?: { row: number; message: string }[] } }).details;
      setCsvErrors(d?.errors ?? [{ row: 0, message: (err as Error).message }]);
    }
  };

  const doImport = async () => {
    if (!csv) return;
    setBusy(true);
    try {
      const r = await api<{ inserted: number; skipped: string[] }>(`${base}/import`, { method: "POST", json: { csv: csv.text, mode } });
      toast("ok", `Imported ${r.inserted} participant(s)${r.skipped.length ? `, skipped ${r.skipped.length} duplicate(s)` : ""}.`);
      setCsv(null);
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      await api(`${base}/${editing.id}`, { method: "PATCH", json: { name: editing.name, email: editing.email } });
      setEditing(null);
      toast("ok", "Participant updated");
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await api(`${base}/${removing.id}`, { method: "DELETE" });
      toast("ok", `${removing.name} removed`);
      setRemoving(null);
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="glass overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between p-5">
          <h2 className="font-display text-lg font-bold">Participants <span className="text-silver/60">({data.participants.length})</span></h2>
          {!editable && <span className="text-xs text-silver/70">🔒 Frozen: {data.event.status === "locked" ? "draw is locked" : "discard the draw to edit"}</span>}
        </div>
        {data.participants.length === 0 ? (
          <div className="px-6 pb-12 pt-4 text-center">
            <div className="text-5xl" aria-hidden="true">👩‍🚀</div>
            <p className="mt-3 font-display font-bold">No explorers on board yet</p>
            <p className="mt-1 text-sm text-silver">Add participants manually or upload a CSV.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-admin w-full">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Invitation</th><th>Opened link</th><th className="sr-only">Actions</th></tr>
              </thead>
              <tbody>
                {data.participants.map((p) =>
                  editing?.id === p.id ? (
                    <tr key={p.id}>
                      <td><input className="input" aria-label="Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></td>
                      <td><input className="input" aria-label="Email" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></td>
                      <td colSpan={3} className="text-right whitespace-nowrap">
                        <button className="btn-ghost !py-1.5 mr-2" onClick={saveEdit}>Save</button>
                        <button className="btn-ghost !py-1.5" onClick={() => setEditing(null)}>Cancel</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={p.id}>
                      <td className="font-semibold">{p.name}</td>
                      <td className="text-silver">{p.email}</td>
                      <td><StatusPill status={p.invite_status} /></td>
                      <td className="text-silver">{p.first_viewed_at ? `✓ ${fmt(p.first_viewed_at)}` : "—"}</td>
                      <td className="text-right whitespace-nowrap">
                        {editable && (
                          <>
                            <button className="mr-3 text-xs text-plasma hover:underline" onClick={() => setEditing({ id: p.id, name: p.name, email: p.email })} aria-label={`Edit ${p.name}`}>Edit</button>
                            <button className="text-xs text-[#ff8b98] hover:underline" onClick={() => setRemoving(p)} aria-label={`Remove ${p.name}`}>Remove</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="space-y-6">
        <form onSubmit={add} className="glass rounded-3xl p-6">
          <h3 className="font-display text-lg font-bold">Add participant</h3>
          <fieldset disabled={!editable || busy} className="disabled:opacity-50">
            <label className="label mt-4" htmlFor="p-name">Full name</label>
            <input id="p-name" className="input" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            <label className="label mt-4" htmlFor="p-email">Email address</label>
            <input id="p-email" type="email" className="input" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn-primary mt-5 w-full">Add explorer</button>
          </fieldset>
        </form>

        <div className="glass rounded-3xl p-6">
          <h3 className="font-display text-lg font-bold">Upload CSV</h3>
          <p className="mt-1 text-xs text-silver">Columns: <code>Full Name,Email Address</code>. <a href="/participants-template.csv" download className="text-plasma underline">Download template</a></p>
          <fieldset disabled={!editable || busy} className="disabled:opacity-50">
            <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="mt-4 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-plasma/20 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white" aria-label="Choose CSV file" />
            {csvErrors && (
              <div role="alert" className="mt-4 rounded-xl border border-xmas/50 bg-xmas/10 p-3 text-xs">
                <p className="font-semibold">The CSV has problems. Nothing was imported:</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {csvErrors.slice(0, 10).map((e, i) => <li key={i}>{e.row ? `Row ${e.row}: ` : ""}{e.message}</li>)}
                </ul>
              </div>
            )}
            {csv && (
              <div className="mt-4 rounded-xl border border-plasma/30 bg-plasma/5 p-3 text-sm">
                <p><strong>{csv.preview.length}</strong> valid participant(s) in {csv.fileName}</p>
                <ul className="mt-2 max-h-36 overflow-auto text-xs text-silver">
                  {csv.preview.map((p) => <li key={p.email}>{p.name} · {p.email}</li>)}
                </ul>
                <div className="mt-3 flex gap-4 text-xs">
                  <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "replace"} onChange={() => setMode("replace")} /> Replace current list</label>
                  <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "append"} onChange={() => setMode("append")} /> Add to list</label>
                </div>
                <button type="button" onClick={doImport} className="btn-primary mt-3 w-full">Import {csv.preview.length} participants</button>
              </div>
            )}
          </fieldset>
        </div>
      </div>

      <ConfirmDialog open={!!removing} title={`Remove ${removing?.name}?`} confirmLabel="Remove" danger onConfirm={remove} onClose={() => setRemoving(null)}>
        <p>They will be removed from this event&apos;s participant pool.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Assignment record (the complete mapping)
// ---------------------------------------------------------------------------
function AssignmentsTab({ data, reload }: { data: Dashboard; reload: () => Promise<void> }) {
  const toast = useToast();
  const { event, assignments } = data;
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | "regenerate" | "discard" | "lock">(null);
  const base = `/api/admin/events/${event.id}`;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast("ok", ok);
      setDialog(null);
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const revealed = assignments.filter((a) => a.revealed_at).length;

  return (
    <div className="space-y-6">
      <section className="glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">The draw</h2>
            <p className="mt-1 max-w-2xl text-sm text-silver">
              {event.status === "draft" && "Generate the complete set of assignments in one secure server-side draw. You can preview it before locking."}
              {event.status === "drawn" && "Preview below. Regenerate if you must, then lock it. Once locked, assignments can never change and invitations can be sent."}
              {event.status === "locked" && `Locked ${fmt(event.locked_at)}. These assignments are permanent. Refreshing or reopening links never regenerates them.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {event.status === "draft" && (
              <button className="btn-primary" disabled={busy || data.participants.length < 3} onClick={() => run(() => api(`${base}/draw`, { method: "POST", json: {} }), "Assignments generated. Preview them, then lock.")}>
                🎲 Generate assignments
              </button>
            )}
            {event.status === "drawn" && (
              <>
                <button className="btn-ghost" disabled={busy} onClick={() => setDialog("discard")}>Discard draw</button>
                <button className="btn-ghost" disabled={busy} onClick={() => setDialog("regenerate")}>Regenerate</button>
                <button className="btn-primary" disabled={busy} onClick={() => setDialog("lock")}>🔒 Finalise &amp; lock</button>
              </>
            )}
          </div>
        </div>
        {event.status === "draft" && data.participants.length < 3 && <p className="mt-3 text-xs text-gold">Add at least 3 participants to run the draw.</p>}
      </section>

      <section className="glass overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-display text-lg font-bold">Secret Santa assignment record</h2>
            <p className="text-xs text-silver/70">{assignments.length ? `${revealed} of ${assignments.length} revealed · updates automatically` : "No assignments yet"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost !py-2 text-xs" onClick={() => setShow((s) => !s)} aria-pressed={show} disabled={!assignments.length}>
              {show ? "🙈 Hide recipients" : "👁 Show recipients"}
            </button>
            <a className={`btn-ghost !py-2 text-xs ${!assignments.length ? "pointer-events-none opacity-40" : ""}`} href={`${base}/export?format=xlsx`}>⬇ Excel</a>
            <a className={`btn-ghost !py-2 text-xs ${!assignments.length ? "pointer-events-none opacity-40" : ""}`} href={`${base}/export?format=csv`}>⬇ CSV</a>
            <a className={`btn-ghost !py-2 text-xs ${!assignments.length ? "pointer-events-none opacity-40" : ""}`} href={`/admin/events/${event.id}/print`} target="_blank" rel="noopener">🖨 Print / PDF</a>
          </div>
        </div>
        {!assignments.length ? (
          <div className="px-6 pb-12 pt-2 text-center">
            <div className="text-5xl" aria-hidden="true">🎁</div>
            <p className="mt-3 font-display font-bold">The gift boxes are still sealed</p>
            <p className="mt-1 text-sm text-silver">Generate assignments to see the complete mapping here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-admin w-full">
              <thead>
                <tr><th>Secret Santa</th><th>Email</th><th>Assigned recipient</th><th>Assignment status</th><th>Revealed at</th></tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.giver_id}>
                    <td className="font-semibold">{a.giver_name}</td>
                    <td className="text-silver">{a.giver_email}</td>
                    <td>
                      <span className={`font-semibold transition ${show ? "" : "select-none blur-sm"}`} aria-hidden={!show}>{a.receiver_name}</span>
                      {!show && <span className="sr-only">Hidden</span>}
                    </td>
                    <td><StatusPill status={a.revealed_at ? "revealed" : "pending"} /></td>
                    <td className="text-silver">{fmt(a.revealed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog open={dialog === "regenerate"} title="Regenerate all assignments?" confirmLabel="Regenerate" danger busy={busy}
        onConfirm={() => run(() => api(`${base}/draw`, { method: "POST", json: { regenerate: true } }), "Assignments regenerated.")} onClose={() => setDialog(null)}>
        <p>The current preview will be replaced by a brand-new random draw. This is only possible because the draw is not locked yet.</p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "discard"} title="Discard this draw?" confirmLabel="Discard" danger busy={busy}
        onConfirm={() => run(() => api(`${base}/draw`, { method: "DELETE" }), "Draw discarded. Participants can be edited again.")} onClose={() => setDialog(null)}>
        <p>All preview assignments are deleted and the event returns to draft so you can edit participants.</p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "lock"} title="Finalise and lock the draw?" confirmLabel="Lock forever" danger busy={busy} requireText="LOCK"
        onConfirm={() => run(() => api(`${base}/lock`, { method: "POST" }), "Draw locked. You can now send invitations.")} onClose={() => setDialog(null)}>
        <p>After locking, assignments can <strong>never</strong> be regenerated, edited or discarded, and participants can&apos;t be changed.</p>
        <p>Double-check the participant list first.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------
type InviteResult = { participantId: string; name: string; deliveredTo: string | null; status: string; error?: string; note?: string; link?: string };

function InvitationsTab({ data, reload, info }: { data: Dashboard; reload: () => Promise<void>; info: EmailInfo | null }) {
  const toast = useToast();
  const { event, participants } = data;
  const locked = event.status === "locked";
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | { ids?: string[]; onlyUnsent?: boolean; label: string }>(null);
  const [results, setResults] = useState<InviteResult[] | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [links, setLinks] = useState<Record<string, string>>({});
  const base = `/api/admin/events/${event.id}`;
  const unsent = useMemo(() => participants.filter((p) => p.invite_status !== "sent").length, [participants]);

  const send = async (opts: { ids?: string[]; onlyUnsent?: boolean }) => {
    setBusy(true);
    setSendError(null);
    setSendNotice(null);
    try {
      const r = await api<{ mode: string; results: InviteResult[]; remaining?: number }>(`${base}/invitations`, {
        method: "POST",
        json: { participantIds: opts.ids, onlyUnsent: opts.onlyUnsent, confirm: info?.mode === "live" ? info.liveConfirmation : undefined },
      });
      setResults(r.results);
      const failed = r.results.filter((x) => x.status === "failed").length;
      toast(failed ? "err" : "ok", `${r.results.length - failed} invitation(s) processed in ${r.mode} mode${failed ? `, ${failed} failed` : ""}.`);
      if (r.remaining) setSendNotice(`${r.results.length} sent in this batch. ${r.remaining} still to go: click "Send invitations" again to continue. Nobody already sent will get a second email.`);
      setConfirm(null);
      await reload();
    } catch (err) {
      setSendError((err as Error).message);
      toast("err", (err as Error).message);
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const issueLink = async (p: Participant) => {
    try {
      const r = await api<{ link: string }>(`${base}/participants/${p.id}/link`, { method: "POST" });
      setLinks((l) => ({ ...l, [p.id]: r.link }));
      await navigator.clipboard?.writeText(r.link).catch(() => {});
      toast("info", `New link for ${p.name} copied. Any previous link for them no longer works.`);
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass rounded-3xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-lg font-bold">Invitations</h2>
            {info?.mode === "dry-run" && <p className="mt-1 text-sm text-silver">Dry-run mode: nothing is emailed. Each &ldquo;send&rdquo; issues fresh personal links and shows them here so you can test the full experience yourself.</p>}
            {info?.mode === "test" && <p className="mt-1 text-sm text-silver">Test mode: every invitation is redirected to <strong>{info.testRecipient}</strong> with the participant&apos;s name in the subject. No participant receives anything.</p>}
            {info?.mode === "live" && <p className="mt-1 text-sm text-[#ff8b98]">LIVE mode: invitations go to the real participant email addresses from <strong>{info.from}</strong>.</p>}
            {!locked && <p className="mt-2 text-sm text-gold">Lock the draw before sending invitations.</p>}
            {!!info?.missing?.length && (
              <p className="mt-2 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-gold">
                Email isn&apos;t set up on the server yet. Missing in Vercel → Settings → Environment Variables: <strong>{info.missing.join(", ")}</strong>. Add them and redeploy.
              </p>
            )}
            <p className="mt-2 text-xs text-silver/60">Sending (or resending) always issues a new link and invalidates the old one. Assignments never change.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => setPreview((p) => !p)}>{preview ? "Hide" : "Preview"} email</button>
            <button className="btn-primary" disabled={!locked || busy || unsent === 0} onClick={() => setConfirm({ onlyUnsent: true, label: `Send to ${unsent} participant(s) not yet invited` })}>
              ✉️ Send invitations ({unsent})
            </button>
          </div>
        </div>
        {preview && (
          <iframe title="Invitation email preview" src={`${base}/email-preview`} sandbox="" className="mt-6 h-[720px] w-full rounded-2xl border border-white/10 bg-white" />
        )}
      </section>

      {sendNotice && (
        <section role="status" className="flex items-start justify-between gap-4 rounded-3xl border border-gold/50 bg-gold/10 p-5 text-sm text-gold">
          <div><strong className="font-display">Batch paused.</strong> <span>{sendNotice}</span></div>
          <button className="text-xs text-silver hover:text-white" onClick={() => setSendNotice(null)}>Dismiss</button>
        </section>
      )}

      {sendError && (
        <section role="alert" className="flex items-start justify-between gap-4 rounded-3xl border border-xmas/50 bg-xmas/15 p-5 text-sm">
          <div><strong className="font-display">Sending failed.</strong> <span>{sendError}</span></div>
          <button className="text-xs text-silver hover:text-white" onClick={() => setSendError(null)}>Dismiss</button>
        </section>
      )}

      {results && (
        <section className="glass rounded-3xl p-6" aria-live="polite">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold">Last send results</h3>
            <button className="text-xs text-silver hover:text-white" onClick={() => setResults(null)}>Dismiss</button>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {results.map((r) => (
              <li key={r.participantId} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
                <StatusPill status={r.status} /> <strong>{r.name}</strong>
                {r.deliveredTo && <span className="text-silver">→ {r.deliveredTo}</span>}
                {r.error && <span className="text-[#ff8b98]">{r.error}</span>}
                {r.note && <span className="w-full text-xs text-gold">{r.note}</span>}
                {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className="break-all text-xs text-plasma underline">{r.link}</a>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="glass overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="table-admin w-full">
            <thead>
              <tr><th>Participant</th><th>Delivery</th><th>Sent at</th><th>Opened</th><th>Views</th><th className="text-right">Actions</th></tr>
            </thead>
            <tbody>
              {participants.map((p) => (
                <tr key={p.id}>
                  <td><div className="font-semibold">{p.name}</div><div className="text-xs text-silver/70">{p.email}</div></td>
                  <td>
                    <StatusPill status={p.invite_status} />
                    {p.invite_error && <div className="mt-1 max-w-xs text-xs text-[#ff8b98]">{p.invite_error}</div>}
                  </td>
                  <td className="text-silver">{fmt(p.invite_sent_at)}</td>
                  <td className="text-silver">{fmt(p.first_viewed_at)}</td>
                  <td className="text-silver">{p.view_count}</td>
                  <td className="text-right whitespace-nowrap">
                    <button className="mr-3 text-xs text-plasma hover:underline disabled:opacity-40" disabled={!locked || busy} onClick={() => setConfirm({ ids: [p.id], label: `Send invitation to ${p.name}` })}>
                      {p.invite_status === "not_sent" ? "Send" : "Resend"}
                    </button>
                    <button className="text-xs text-gold hover:underline disabled:opacity-40" disabled={!locked} onClick={() => issueLink(p)} title="Issue a new personal link and copy it (invalidates the old one)">
                      Copy new link
                    </button>
                    {links[p.id] && <div className="mt-1 max-w-[16rem] truncate text-[0.65rem] text-silver/60">{links[p.id]}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={!!confirm}
        title={info?.mode === "live" ? "Send LIVE invitations?" : "Send invitations?"}
        confirmLabel={info?.mode === "live" ? "Send to real inboxes" : "Send"}
        danger={info?.mode === "live"}
        busy={busy}
        requireText={info?.mode === "live" ? info.liveConfirmation : undefined}
        onConfirm={() => confirm && send({ ids: confirm.ids, onlyUnsent: confirm.onlyUnsent })}
        onClose={() => setConfirm(null)}
      >
        <p>{confirm?.label}.</p>
        {info?.mode === "live" && <p className="text-[#ff8b98]">Real employees will receive these emails. This cannot be undone.</p>}
        {info?.mode === "test" && <p>All emails go to {info.testRecipient}.</p>}
        {info?.mode === "dry-run" && <p>No email will be sent. You&apos;ll get the links on screen.</p>}
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
function SettingsTab({ event, reload }: { event: EventRow; reload: () => Promise<void> }) {
  const toast = useToast();
  const router = useRouter();
  const [form, setForm] = useState({
    name: event.name,
    event_date: event.event_date ?? "",
    gift_budget: event.gift_budget ?? "",
    welcome_message: event.welcome_message ?? "",
    reveal_message: event.reveal_message ?? "",
    revisit_message: event.revisit_message ?? "",
    links_expire_at: event.links_expire_at ? new Date(event.links_expire_at).toISOString().slice(0, 16) : "",
  });
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/admin/events/${event.id}`, {
        method: "PATCH",
        json: { ...form, links_expire_at: form.links_expire_at ? new Date(form.links_expire_at).toISOString() : null },
      });
      toast("ok", "Event settings saved");
      await reload();
    } catch (err) {
      toast("err", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await api(`/api/admin/events/${event.id}`, { method: "DELETE", json: { confirmName: event.name } });
      router.push("/admin");
    } catch (err) {
      toast("err", (err as Error).message);
    }
  };

  const field = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <form onSubmit={save} className="glass rounded-3xl p-6">
        <h2 className="font-display text-lg font-bold">Event configuration</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="s-name">Event name</label><input id="s-name" className="input" required maxLength={120} {...field("name")} /></div>
          <div><label className="label" htmlFor="s-date">Gift exchange date (enables countdown)</label><input id="s-date" type="date" className="input" {...field("event_date")} /></div>
          <div><label className="label" htmlFor="s-budget">Gift budget</label><input id="s-budget" className="input" maxLength={60} placeholder="e.g. ₹1,000" {...field("gift_budget")} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="s-exp">Links expire at (optional)</label><input id="s-exp" type="datetime-local" className="input" {...field("links_expire_at")} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="s-wel">Welcome message (leave blank for default)</label><textarea id="s-wel" rows={3} className="input" maxLength={2000} {...field("welcome_message")} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="s-rev">Reveal message, shown after the name on first reveal</label><textarea id="s-rev" rows={4} className="input" maxLength={2000} {...field("reveal_message")} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="s-rv2">Revisit message, shown when the link is opened again</label><textarea id="s-rv2" rows={4} className="input" maxLength={2000} {...field("revisit_message")} /></div>
        </div>
        <button className="btn-primary mt-6" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      </form>
      <div className="glass h-fit rounded-3xl border-xmas/40 p-6">
        <h3 className="font-display text-lg font-bold text-[#ff8b98]">Danger zone</h3>
        <p className="mt-2 text-sm text-silver">Deleting an event permanently removes its participants, links and assignment record. Export first!</p>
        <button className="btn-ghost mt-4 !border-xmas/50" onClick={() => setDel(true)}>Delete event</button>
      </div>
      <ConfirmDialog open={del} title="Delete this event?" confirmLabel="Delete forever" danger requireText="DELETE" onConfirm={remove} onClose={() => setDel(false)}>
        <p>All participants, invitation links and the assignment record for <strong>{event.name}</strong> will be permanently deleted.</p>
      </ConfirmDialog>
    </div>
  );
}
