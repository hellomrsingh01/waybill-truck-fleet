"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isAccountant } from "@/lib/roles";

async function requireOpsWriter() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
  const { data: me } = await supabase.from("profiles").select("role, tenant_id").eq("id", user.id).maybeSingle();
  if (!me) return { error: "Not signed in" as const };
  if (isAccountant(me.role)) return { error: "You can view timesheets, but you cannot change them" as const };
  return { supabase, me };
}

const KINDS = ["full", "off", "absent", "vacation"] as const;
type Kind = (typeof KINDS)[number];

function num(value: number) {
  if (!Number.isFinite(value) || value < 0 || value >= 1e7) return null;
  return Math.round(value * 100) / 100;
}

export async function saveTimesheetDay(input: {
  driverId: string;
  workedOn: string;
  kind: string;
  hours: number;
  otHours: number;
  offdayOtHours: number;
  holidayOtHours: number;
  incentive: number;
}): Promise<ActionResult> {
  if (!input.driverId) return fail("Choose a worker");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.workedOn)) return fail("Enter the date");
  if (!KINDS.includes(input.kind as Kind)) return fail("Choose a mark");
  const hours = num(input.hours);
  const ot = num(input.otHours);
  const off = num(input.offdayOtHours);
  const holiday = num(input.holidayOtHours);
  const incentive = num(input.incentive);
  if (hours == null || ot == null || off == null || holiday == null || incentive == null) {
    return fail("Enter hours and amounts as positive numbers");
  }

  try {
    const actor = await requireOpsWriter();
    if ("error" in actor) return fail(actor.error);
    const { supabase, me } = actor;

    const row = {
      kind: input.kind,
      hours,
      ot_hours: ot,
      offday_ot_hours: off,
      holiday_ot_hours: holiday,
      incentive,
      deleted_at: null,
      void_reason: null,
    };

    const { data: existing } = await supabase
      .from("timesheet_days")
      .select("id")
      .eq("driver_id", input.driverId)
      .eq("worked_on", input.workedOn)
      .is("deleted_at", null)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase.from("timesheet_days").update(row).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("timesheet_days").insert({
        ...row,
        tenant_id: me.tenant_id,
        driver_id: input.driverId,
        worked_on: input.workedOn,
      });
      if (error) throw error;
    }

    revalidatePath("/timesheets");
    return ok(undefined, "Day saved");
  } catch (error) {
    return fail(error);
  }
}

export async function saveTimesheet(input: {
  driverId: string;
  year: number;
  month: number;
  projectId: string;
  vehicleId: string;
  area: string;
  days: { workedOn: string; hours: number; otHours: number; offdayOtHours: number; holidayOtHours: number; incentive: number }[];
}): Promise<ActionResult> {
  if (!input.driverId) return fail("Choose a worker");
  if (!input.projectId) return fail("Choose a project");
  if (input.month < 1 || input.month > 12 || input.year < 2000 || input.year > 2100) return fail("Choose a month");
  if (input.days.length < 28 || input.days.length > 31) return fail("The month is incomplete");

  const parsed = input.days.map((day) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.workedOn)) return null;
    const hours = num(day.hours);
    const ot = num(day.otHours);
    const off = num(day.offdayOtHours);
    const holiday = num(day.holidayOtHours);
    const incentive = num(day.incentive);
    if (hours == null || ot == null || off == null || holiday == null || incentive == null) return null;
    return { ...day, hours, ot, off, holiday, incentive };
  });
  if (parsed.some((day) => day == null)) return fail("Enter hours and amounts as positive numbers");
  const days = parsed as NonNullable<(typeof parsed)[number]>[];

  try {
    const actor = await requireOpsWriter();
    if ("error" in actor) return fail(actor.error);
    const { supabase, me } = actor;

    const start = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
    const end = `${input.year}-${String(input.month).padStart(2, "0")}-${String(new Date(Date.UTC(input.year, input.month, 0)).getUTCDate()).padStart(2, "0")}`;
    const [{ data: offday }, { data: driver }, { data: existing }] = await Promise.all([
      supabase.from("timesheet_offdays").select("weekday").eq("driver_id", input.driverId).is("deleted_at", null).maybeSingle(),
      supabase.from("drivers").select("status").eq("id", input.driverId).is("deleted_at", null).maybeSingle(),
      supabase.from("timesheet_days").select("id, worked_on").eq("driver_id", input.driverId).gte("worked_on", start).lte("worked_on", end).is("deleted_at", null),
    ]);
    if (!driver) return fail("Choose a worker");

    const live = new Map((existing ?? []).map((row) => [row.worked_on, row.id]));
    const onLeave = driver.status === "on_leave";
    const weekdayOf = offday?.weekday ?? null;

    for (const day of days) {
      const empty = day.hours === 0 && day.ot === 0 && day.off === 0 && day.holiday === 0 && day.incentive === 0;
      const weekday = new Date(`${day.workedOn}T00:00:00Z`).getUTCDay();
      const weekly = weekdayOf != null && weekday === weekdayOf;
      const kind = empty && onLeave ? "vacation" : empty && weekly ? "off" : empty ? "absent" : "full";
      const row = {
        kind,
        hours: day.hours,
        ot_hours: day.ot,
        offday_ot_hours: day.off,
        holiday_ot_hours: day.holiday,
        incentive: day.incentive,
        deleted_at: null,
        void_reason: null,
      };
      const id = live.get(day.workedOn);
      if (id) {
        const { error } = await supabase.from("timesheet_days").update(row).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("timesheet_days").insert({
          ...row,
          tenant_id: me.tenant_id,
          driver_id: input.driverId,
          worked_on: day.workedOn,
        });
        if (error) throw error;
      }
    }

    const { data: sheet } = await supabase
      .from("timesheet_sheets")
      .select("id")
      .eq("driver_id", input.driverId)
      .eq("year", input.year)
      .eq("month", input.month)
      .is("deleted_at", null)
      .maybeSingle();

    const head = {
      project_id: input.projectId,
      vehicle_id: input.vehicleId || null,
      area: input.area.trim() || null,
      deleted_at: null,
      void_reason: null,
    };
    if (sheet) {
      const { error } = await supabase.from("timesheet_sheets").update(head).eq("id", sheet.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("timesheet_sheets").insert({
        ...head,
        tenant_id: me.tenant_id,
        driver_id: input.driverId,
        year: input.year,
        month: input.month,
      });
      if (error) throw error;
    }

    revalidatePath("/timesheets");
    return ok(undefined, "Timesheet saved");
  } catch (error) {
    return fail(error);
  }
}

export async function clearTimesheet(driverId: string, year: number, month: number): Promise<ActionResult> {
  if (!driverId) return fail("Choose a worker");
  if (month < 1 || month > 12) return fail("Choose a month");
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;

  try {
    const actor = await requireOpsWriter();
    if ("error" in actor) return fail(actor.error);
    const { supabase } = actor;

    const stamp = { deleted_at: new Date().toISOString(), void_reason: "Cleared" };
    const { error: daysError } = await supabase.from("timesheet_days").update(stamp).eq("driver_id", driverId).gte("worked_on", start).lte("worked_on", end).is("deleted_at", null);
    if (daysError) throw daysError;
    const { error: sheetError } = await supabase.from("timesheet_sheets").update(stamp).eq("driver_id", driverId).eq("year", year).eq("month", month).is("deleted_at", null);
    if (sheetError) throw sheetError;

    revalidatePath("/timesheets");
    return ok(undefined, "Timesheet cleared");
  } catch (error) {
    return fail(error);
  }
}

export async function saveOffday(driverId: string, weekday: number | null): Promise<ActionResult> {
  if (!driverId) return fail("Choose a worker");
  if (weekday != null && (weekday < 0 || weekday > 6)) return fail("Choose a weekday");

  try {
    const actor = await requireOpsWriter();
    if ("error" in actor) return fail(actor.error);
    const { supabase, me } = actor;

    const { data: existing } = await supabase
      .from("timesheet_offdays")
      .select("id")
      .eq("driver_id", driverId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase.from("timesheet_offdays").update({ weekday }).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("timesheet_offdays").insert({
        tenant_id: me.tenant_id,
        driver_id: driverId,
        weekday,
      });
      if (error) throw error;
    }

    revalidatePath("/timesheets");
    return ok(undefined, "Off day saved");
  } catch (error) {
    return fail(error);
  }
}
