"use client";
export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return <button type="button" onClick={() => window.print()} className="btn btn-outline h-10 print:hidden">{label}</button>;
}
