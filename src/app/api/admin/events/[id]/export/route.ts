import { assignmentsCsv, assignmentsXlsx, exportFilename } from "@/lib/export";
import { adminRoute, errorJson, noStore } from "@/lib/http";
import { getEvent, listAssignments } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  const format = req.nextUrl.searchParams.get("format") ?? "csv";
  const event = await getEvent(id);
  const records = await listAssignments(id);
  if (!records.length) return errorJson("No assignments to export yet.", 404);
  if (format === "xlsx") {
    const buf = await assignmentsXlsx(event, records);
    return new Response(new Uint8Array(buf), {
      headers: {
        ...noStore,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${exportFilename(event, "xlsx")}"`,
      },
    });
  }
  if (format !== "csv") return errorJson("format must be csv or xlsx", 400);
  return new Response(assignmentsCsv(records), {
    headers: {
      ...noStore,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFilename(event, "csv")}"`,
    },
  });
});
