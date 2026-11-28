import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { applyOutcome, due, enqueue, load, outcomeOf, retryAll, summary, type MeterType, type QueuedReading, type SendOutcome } from "@core/sync";
import { API_URL, authHeaders, ApiFailure } from "./api";
import { dropPhoto, keepPhoto, photoExists } from "./photos";

/**
 * The meter round's offline queue (rules and tests in src/core/sync.ts). Readings are saved on the phone first,
 * then sent whenever there is a connection: on reconnect, when the app comes back to the foreground, and every
 * 20 seconds while anything is waiting. The queue is stored in AsyncStorage, so closing the app loses nothing.
 */
const KEY = "rentife.meterQueue.v1";
type Ctx = { queue: QueuedReading[]; online: boolean; syncing: boolean; signedOut: boolean; counts: ReturnType<typeof summary>;
  add: (r: { unit_id: string; unit_code: string; meter_type: MeterType; period: string; reading: string | null; photo_uri: string | null }) => Promise<void>;
  remove: (key: string) => Promise<void>; syncNow: (force?: boolean) => Promise<void> };
const QueueContext = createContext<Ctx | null>(null);

async function send(e: QueuedReading): Promise<SendOutcome> {
  // A photo that vanished from the phone: send the typed reading without it, or ask for a new photo.
  const photo = e.photo_uri && photoExists(e.photo_uri) ? e.photo_uri : null;
  if (e.photo_uri && !photo && !e.reading) return { kind: "http", status: 410, message: "The photo was lost. Take it again or type the reading." };
  const f = new FormData();
  f.append("unit_id", e.unit_id); f.append("meter_type", e.meter_type); f.append("period", e.period);
  if (e.reading) f.append("reading", e.reading);
  if (photo) {
    if (Platform.OS === "web") f.append("photo", await (await fetch(photo)).blob(), "meter.jpg");
    else f.append("photo", { uri: photo, name: "meter.jpg", type: "image/jpeg" } as unknown as Blob);
  }
  const res = await fetch(`${API_URL}/api/app/readings`, { method: "POST", headers: await authHeaders(), body: f, signal: AbortSignal.timeout(45_000) });
  return outcomeOf(res.status, await res.json().catch(() => null));
}

export function MeterQueueProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<QueuedReading[]>([]);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const ref = useRef<QueuedReading[]>([]);
  const busy = useRef(false);

  const persist = useCallback(async (q: QueuedReading[]) => { ref.current = q; setQueue(q); await AsyncStorage.setItem(KEY, JSON.stringify(q)).catch(() => {}); }, []);

  const syncNow = useCallback(async (force = false) => {
    if (busy.current) return;
    busy.current = true; setSyncing(true);
    try {
      // Reconnecting, reopening the app or tapping "Send now" skips the backoff wait; the timer respects it.
      let q = force ? retryAll(ref.current, Date.now()) : ref.current;
      let out = false;
      for (const e of due(q, Date.now(), false, 50)) {
        let o: SendOutcome;
        try { o = await send(e); }
        catch (err) { o = err instanceof ApiFailure && err.status === 401 ? { kind: "http" as const, status: 401, message: err.message } : { kind: "network" as const, message: "No connection" }; }
        const r = applyOutcome(q, e.key, o, Date.now());
        if (o.kind === "ok") dropPhoto(e.photo_uri); // on the server now: free the phone's copy
        q = r.queue; await persist(q);
        if (r.signedOut) { out = true; break; }
        if (o.kind === "network") break; // still offline: stop and wait for the connection
      }
      setSignedOut(out);
    } finally { busy.current = false; setSyncing(false); }
  }, [persist]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((j) => { ref.current = load(j); setQueue(ref.current); if (ref.current.length) syncNow(true); }).catch(() => {});
    const unNet = NetInfo.addEventListener((s) => { const on = s.isConnected !== false && s.isInternetReachable !== false; setOnline(on); if (on && ref.current.length) syncNow(true); });
    // Browsers (the web preview) report connectivity with online/offline events.
    const onWeb = (on: boolean) => () => { setOnline(on); if (on && ref.current.length) syncNow(true); };
    const up = onWeb(true), down = onWeb(false);
    if (Platform.OS === "web" && typeof window !== "undefined") { window.addEventListener("online", up); window.addEventListener("offline", down); }
    const app = AppState.addEventListener("change", (s) => { if (s === "active" && ref.current.length) syncNow(true); });
    const t = setInterval(() => { if (ref.current.some((x) => x.state === "queued")) syncNow(); }, 20_000);
    return () => { unNet(); app.remove(); clearInterval(t); if (Platform.OS === "web" && typeof window !== "undefined") { window.removeEventListener("online", up); window.removeEventListener("offline", down); } };
  }, [syncNow]);

  const value = useMemo<Ctx>(() => ({
    queue, online, syncing, signedOut, counts: summary(queue),
    add: async (r) => {
      const prev = ref.current.find((x) => x.unit_id === r.unit_id && x.meter_type === r.meter_type && x.period === r.period);
      const photo = r.photo_uri ? await keepPhoto(r.photo_uri) : null;
      if (photo && prev?.photo_uri) dropPhoto(prev.photo_uri); // a retaken photo replaces the old copy
      await persist(enqueue(ref.current, { ...r, photo_uri: photo }, Date.now()));
      syncNow();
    },
    remove: async (key) => { dropPhoto(ref.current.find((x) => x.key === key)?.photo_uri); await persist(ref.current.filter((x) => x.key !== key)); },
    syncNow,
  }), [queue, online, syncing, signedOut, persist, syncNow]);
  return <QueueContext.Provider value={value}>{children}</QueueContext.Provider>;
}

export const useMeterQueue = () => {
  const v = useContext(QueueContext);
  if (!v) throw new Error("useMeterQueue outside MeterQueueProvider");
  return v;
};
