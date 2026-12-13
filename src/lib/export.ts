import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { toCsv } from "./csv";
import type { AssignmentRecord, EventRow } from "./service";

export const EXPORT_HEADERS = [
  "Secret Santa Name",
  "Secret Santa Email",
  "Recipient Name",
  "Recipient Email",
  "Assignment Date",
  "Reveal Status",
] as const;

function iso(d: string | Date | null) {
  if (!d) return "";
  return new Date(d).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function exportRows(records: AssignmentRecord[]): string[][] {
  return records.map((r) => [
    r.giver_name,
    r.giver_email,
    r.receiver_name,
    r.receiver_email,
    iso(r.assigned_at),
    r.revealed_at ? `Revealed (${iso(r.revealed_at)})` : "Pending",
  ]);
}

export function assignmentsCsv(records: AssignmentRecord[]): string {
  return "﻿" + toCsv([[...EXPORT_HEADERS], ...exportRows(records)]);
}

export async function assignmentsXlsx(event: EventRow, records: AssignmentRecord[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Manastu Space Secret Santa";
  wb.created = new Date();
  const ws = wb.addWorksheet("Secret Santa Mapping", { views: [{ state: "frozen", ySplit: 3 }] });
  ws.mergeCells("A1:F1");
  ws.getCell("A1").value = `${event.name} — Secret Santa assignment record (CONFIDENTIAL)`;
  ws.getCell("A1").font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF03083C" } };
  ws.mergeCells("A2:F2");
  ws.getCell("A2").value = `Status: ${event.status.toUpperCase()} · Exported ${iso(new Date())}`;
  ws.getCell("A2").font = { italic: true, color: { argb: "FF183256" } };
  // Official logo in the top-right corner (navy version on the white sheet).
  try {
    const logo = await readFile(join(process.cwd(), "public", "brand", "manastu-logo-navy.png"));
    const id = wb.addImage({ buffer: logo as unknown as ExcelJS.Buffer, extension: "png" });
    ws.addImage(id, { tl: { col: 6.2, row: 0.1 }, ext: { width: 150, height: 75 } });
  } catch {
    /* logo is optional */
  }
  const header = ws.getRow(3);
  header.values = [...EXPORT_HEADERS];
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF183256" } };
  });
  exportRows(records).forEach((r) => {
    // Neutralise formula injection: ExcelJS writes strings as text, but guard leading '=' anyway.
    ws.addRow(r.map((v) => (/^[=+\-@]/.test(v) ? `'${v}` : v)));
  });
  ws.columns.forEach((col, i) => {
    col.width = [24, 32, 24, 32, 24, 34][i];
  });
  ws.autoFilter = { from: "A3", to: `F${3 + records.length}` };
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export function exportFilename(event: EventRow, ext: string) {
  const slug = event.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
  return `secret-santa-${slug}-${new Date().toISOString().slice(0, 10)}.${ext}`;
}
