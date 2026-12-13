import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { exportRows, EXPORT_HEADERS } from "@/lib/export";
import { DomainError, getEvent, listAssignments } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Printable assignment record", robots: { index: false, follow: false } };

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  if (!adminConfigured() || !(await isAdmin())) redirect("/admin");
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  let event;
  try {
    event = await getEvent(id);
  } catch (e) {
    if (e instanceof DomainError) notFound();
    throw e;
  }
  const rows = exportRows(await listAssignments(id));
  return (
    <main className="min-h-dvh bg-white p-8 text-[#03083C] print:p-0">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-start justify-between border-b-4 border-[#03083C] pb-4">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/manastu-logo-navy.png" alt="Manastu Space" className="mb-3 h-auto w-40" />
            <p className="text-xs font-bold tracking-[0.3em] text-[#38B6FF] uppercase">Manastu Space · Confidential</p>
            <h1 className="mt-1 text-2xl font-extrabold">{event.name}</h1>
            <p className="text-sm text-[#183256]">Secret Santa assignment record · status {event.status} · printed {new Date().toLocaleString("en-GB")}</p>
          </div>
          <PrintButton />
        </div>
        {rows.length === 0 ? (
          <p className="mt-8">No assignments yet.</p>
        ) : (
          <table className="mt-6 w-full border-collapse text-sm">
            <thead>
              <tr>{EXPORT_HEADERS.map((h) => <th key={h} className="border border-[#183256]/30 bg-[#03083C] px-2 py-2 text-left text-white">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="odd:bg-[#f2f6fb]">
                  {r.map((c, j) => <td key={j} className="border border-[#183256]/20 px-2 py-1.5">{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-6 text-xs text-[#183256]/70">Keep this document private. It reveals every Secret Santa.</p>
      </div>
    </main>
  );
}
