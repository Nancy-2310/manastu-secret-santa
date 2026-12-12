"use client";
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-full bg-[#03083C] px-4 py-2 text-sm font-bold text-white print:hidden">
      Print / Save as PDF
    </button>
  );
}
