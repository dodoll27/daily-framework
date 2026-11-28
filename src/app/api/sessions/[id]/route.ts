import { body, must, pick, route } from "@/lib/http";
import { pauseSession, resumeSession, SESSION_FIELDS, stopSession } from "@/lib/server-shared";
import type { Session } from "@/lib/types";

type P = { id: string };

/**
 * { stop: true }    stop the timer (also closes its "doing rn" slot)
 * { pause: true }   pause it; the clock freezes until resumed
 * { resume: true }  resume a paused timer
 * otherwise         correct the session's fields
 */
export const PATCH = route<P>(async ({ supabase, req }, { id }) => {
  const b = await body(req);
  if (b.stop || b.pause || b.resume) {
    const s = must(await supabase.from("sessions").select("*").eq("id", id).single()) as Session;
    if (b.stop) return stopSession(supabase, s);
    if (b.pause) return pauseSession(supabase, s);
    return resumeSession(supabase, s);
  }
  return must(await supabase.from("sessions").update(pick(b, SESSION_FIELDS)).eq("id", id).select().single());
});

export const DELETE = route<P>(async ({ supabase }, { id }) => {
  must(await supabase.from("sessions").delete().eq("id", id));
  return { ok: true };
});
