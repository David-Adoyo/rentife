"use client";
import { useActionState, type ReactNode } from "react";
import type { ConsoleState } from "@/app/admin/console-actions";
export function ConsoleForm({ action, children, submit, className = "flex flex-wrap items-end gap-2", button = "btn btn-outline h-9 min-h-9" }: {
  action: (s: ConsoleState, f: FormData) => Promise<ConsoleState>; children?: ReactNode; submit: string; className?: string; button?: string;
}) {
  const [state, act, pending] = useActionState(action, undefined);
  return (
    <form action={act} className={className}>
      {children}
      <button disabled={pending} className={button}>{pending ? "…" : submit}</button>
      {state?.error && <span role="alert" className="text-sm text-overdue">{state.error}</span>}
      {state?.ok && <span role="status" className="text-sm text-paid">{state.ok}</span>}
    </form>
  );
}
