import { body, HttpError, must, requireDate, route } from "@/lib/http";
import { stopRunning } from "@/lib/server-shared";
import type { Energy, Place, Task } from "@/lib/types";

type DoingBody = {
  date: string; // the user's local date
  start_min: number; // the user's local time, minutes from midnight
  block_id: string;
  task_id?: string | null;
  label?: string | null;
  place?: Place;
};

/**
 * "Doing rn": start something now with no planned end.
 * Stops whatever is running or paused, creates an open slot at `start_min`
 * and starts its timer. Stopping the timer sets the slot's end and pushes
 * later slots forward. Planned slots are not touched until then.
 */
export const POST = route(async ({ supabase, req }) => {
  const b = await body<DoingBody>(req);
  const date = requireDate(b.date);
  if (!b.block_id) throw new HttpError(400, "block_id is required");
  const start = Math.round(Number(b.start_min));
  if (!Number.isFinite(start) || start < 0 || start >= 1440) throw new HttpError(400, "start_min must be 0–1439");

  let energy: Energy = "deep";
  if (b.task_id) {
    const task = must(await supabase.from("tasks").select("energy").eq("id", b.task_id).single()) as Pick<Task, "energy">;
    energy = task.energy;
  }

  const now = new Date().toISOString();
  await stopRunning(supabase, now);

  const slot = must(
    await supabase.from("slots").insert({
      date,
      start_min: start,
      end_min: start + 1, // placeholder: open slots render up to "now" and get their real end on stop
      block_id: b.block_id,
      task_id: b.task_id || null,
      label: b.label?.trim() || null,
      energy,
      is_open: true,
    }).select().single(),
  );
  const session = must(
    await supabase.from("sessions").insert({
      block_id: b.block_id,
      task_id: b.task_id || null,
      slot_id: slot.id,
      started_at: now,
      place: b.place === "outside" ? "outside" : "home",
      source: "timer",
    }).select().single(),
  );
  return { slot, session };
});
