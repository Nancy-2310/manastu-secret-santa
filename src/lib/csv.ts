import Papa from "papaparse";
import { participantInput, type ParticipantInput } from "./validation";

export type CsvRowError = { row: number; message: string };
export type CsvParseResult = { participants: ParticipantInput[]; errors: CsvRowError[] };

const NAME_HEADERS = ["full name", "name", "fullname", "participant", "participant name"];
const EMAIL_HEADERS = ["email address", "email", "e-mail", "mail", "email id"];

/**
 * Parse an organiser CSV with columns "Full Name" and "Email Address"
 * (common variants accepted). Returns valid rows plus per-row errors.
 */
export function parseParticipantsCsv(text: string, maxRows = 500): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const errors: CsvRowError[] = [];
  const fields = parsed.meta.fields ?? [];
  const nameKey = fields.find((f) => NAME_HEADERS.includes(f));
  const emailKey = fields.find((f) => EMAIL_HEADERS.includes(f));
  if (!nameKey || !emailKey) {
    return {
      participants: [],
      errors: [{ row: 1, message: 'CSV must have the header row: "Full Name,Email Address"' }],
    };
  }
  if (parsed.data.length > maxRows) {
    return { participants: [], errors: [{ row: 1, message: `Too many rows (max ${maxRows})` }] };
  }
  const seen = new Set<string>();
  const participants: ParticipantInput[] = [];
  parsed.data.forEach((rec, i) => {
    const row = i + 2; // header is row 1
    const result = participantInput.safeParse({ name: rec[nameKey] ?? "", email: rec[emailKey] ?? "" });
    if (!result.success) {
      errors.push({ row, message: result.error.issues.map((x) => x.message).join("; ") });
      return;
    }
    if (seen.has(result.data.email)) {
      errors.push({ row, message: `Duplicate email ${result.data.email}` });
      return;
    }
    seen.add(result.data.email);
    participants.push(result.data);
  });
  return { participants, errors };
}

/** Escape a value for CSV, neutralising spreadsheet formula injection. */
export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
