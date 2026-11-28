import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Me } from "@core/mobile-api";
import { api, ApiFailure, setOrg } from "./api";
import { supabase } from "./supabase";

/**
 * Who is signed in and what they may do. `stage` drives navigation:
 *  loading → signed_out → (mfa) → ready, or `error` with a message (e.g. no organisation yet).
 */
type Stage = "loading" | "signed_out" | "mfa" | "ready" | "error";
type Ctx = { stage: Stage; session: Session | null; me: Me | null; error: string | null; reload: () => Promise<void>; switchOrg: (id: string) => Promise<void>; signOut: () => Promise<void> };
const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [stage, setStage] = useState<Stage>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setMe(null); setStage("signed_out"); return; }
    try {
      const m = await api<Me>("me");
      setMe(m); setError(null); setStage("ready");
      await setOrg(m.org.id);
    } catch (e) {
      if (e instanceof ApiFailure && e.code === "mfa") { setStage("mfa"); return; }
      if (e instanceof ApiFailure && e.code === "signin") { await supabase.auth.signOut(); setStage("signed_out"); return; }
      setError(e instanceof Error ? e.message : "Something went wrong."); setStage("error");
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Token refreshes don't change who is signed in: keep the screen as it is.
      if (event === "TOKEN_REFRESHED") { setSession(s); return; }
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "MFA_CHALLENGE_VERIFIED") load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = useMemo<Ctx>(() => ({
    stage, session, me, error,
    reload: async () => load((await supabase.auth.getSession()).data.session),
    switchOrg: async (id) => { await setOrg(id); await load((await supabase.auth.getSession()).data.session); },
    signOut: async () => { await supabase.auth.signOut(); },
  }), [stage, session, me, error, load]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => {
  const v = useContext(SessionContext);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
};
