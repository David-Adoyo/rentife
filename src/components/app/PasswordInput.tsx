"use client";

import { useState, type InputHTMLAttributes } from "react";

/** Password box with a show/hide eye button. The field keeps its name, so forms submit it as usual. */
export function PasswordInput({ className = "", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  // The top margin goes on the wrapper, so the eye button stays centred on any input height.
  const margin = className.match(/(^|\s)(mt-\S+)/)?.[2] ?? "";
  const rest = className.replace(margin, "");
  return (
    <div className={`relative ${margin}`}>
      <input {...props} type={shown ? "text" : "password"} className={`${rest} pr-12`} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        aria-controls={props.id}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[6px] text-ink-600 hover:text-plum-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/40"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  );
}
