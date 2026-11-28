import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError, must, pick } from "./http";
import { reflow } from "./schedule";
import type { Session, Slot, TemplateSlot } from "./types";

export const BLOCK_FIELDS = [
  "name", "color", "weekly_target_minutes", "target_sessions", "is_floor", "deep_only", "prioritize", "sort_order",
] as const;
export const TASK_FIELDS = ["block_id", "title", "energy", "status", "sort_order"] as const;
export const SLOT_FIELDS = ["date", "start_min", "end_min", "block_id", "task_id", "label", "energy", "status", "is_open"] as const;
export const SESSION_FIELDS = ["slot_id", "block_id", "task_id", "started_at", "ended_at", "place", "source"] as const;
const TEMPLATE_FIELDS = ["name", "description", "place_default", "slots", "sort_order"] as const;

export function cleanTemplate(b: Record<string, unknown>) {
  const out = pick(b, TEMPLATE_FIELDS);
  if ("slots" in out) {
    if (!Array.isArray(out.slots)) throw new HttpError(400, "slots must be an array");
    out.slots = (out.slots as TemplateSlot[])
      .map((s) => ({
        start: Number(s.start),
        end: Number(s.end),
        block_id: String(s.block_id),
        energy: s.energy === "shallow" ? "shallow" : "deep",
      }))
      .filter((s) => s.end > s.start)
      .sort((a, b) => a.start - b.start);
  }
  return out;
}

/** Push later slots of the same day forward so nothing overlaps the changed slot. */
export async function reflowDay(supabase: SupabaseClient, slot: Slot) {
  const day = must(await supabase.from("slots").select("id,start_min,end_min").eq("date", slot.date)) as Slot[];
  const changed = reflow(day, slot.id);
  await Promise.all(
    changed.map((c) => supabase.from("slots").update({ start_min: c.start_min, end_min: c.end_min }).eq("id", c.id)),
  );
  return changed;
}

const secondsBetween = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));

/** Fields that end a session at `at`, folding an in-progress pause into paused_seconds. */
function endFields(s: Session, at: string) {
  return {
    ended_at: at,
    paused_at: null,
    paused_seconds: s.paused_seconds + (s.paused_at ? secondsBetween(s.paused_at, at) : 0),
  };
}

/**
 * A "doing rn" slot ends when its session does: its end becomes the stop time
 * (wall clock, pauses included), it counts as honoured, and later slots get pushed.
 */
async function closeOpenSlot(supabase: SupabaseClient, s: Session, at: string) {
  if (!s.slot_id) return;
  const slot = must(await supabase.from("slots").select("*").eq("id", s.slot_id).maybeSingle()) as Slot | null;
  if (!slot?.is_open) return;
  const wall = Math.round(secondsBetween(s.started_at, at) / 60);
  const end_min = Math.min(1440, Math.max(slot.start_min + 1, slot.start_min + wall));
  const closed = must(
    await supabase.from("slots").update({ end_min, is_open: false, status: "honoured" }).eq("id", slot.id).select().single(),
  ) as Slot;
  await reflowDay(supabase, closed);
}

/** Stop one session (running or paused) and close its open slot, if any. */
export async function stopSession(supabase: SupabaseClient, s: Session, at = new Date().toISOString()) {
  if (s.ended_at) return s;
  const stopped = must(await supabase.from("sessions").update(endFields(s, at)).eq("id", s.id).select().single()) as Session;
  await closeOpenSlot(supabase, stopped, at);
  return stopped;
}

/** Stop whatever timer is running or paused. There is at most one. */
export async function stopRunning(supabase: SupabaseClient, at = new Date().toISOString()) {
  const running = must(await supabase.from("sessions").select("*").is("ended_at", null)) as Session[];
  return Promise.all(running.map((s) => stopSession(supabase, s, at)));
}

export async function pauseSession(supabase: SupabaseClient, s: Session, at = new Date().toISOString()) {
  if (s.ended_at) throw new HttpError(409, "This session has already stopped");
  if (s.paused_at) return s;
  return must(await supabase.from("sessions").update({ paused_at: at }).eq("id", s.id).select().single()) as Session;
}

export async function resumeSession(supabase: SupabaseClient, s: Session, at = new Date().toISOString()) {
  if (s.ended_at) throw new HttpError(409, "This session has already stopped");
  if (!s.paused_at) return s;
  return must(
    await supabase.from("sessions")
      .update({ paused_at: null, paused_seconds: s.paused_seconds + secondsBetween(s.paused_at, at) })
      .eq("id", s.id).select().single(),
  ) as Session;
}
