import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday, formatDate } from "@/lib/dates";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; branchId?: string }> }) {
  const query = await searchParams; let access;
  try { access = await requireAccess(await headers(), "appointments.read", query.branchId || undefined); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); if (error instanceof AccessError) return <main className="container"><h1>Access unavailable</h1><p>{error.message}</p></main>; throw error; }
  const parsed = z.iso.date().safeParse(query.date ?? nepalToday());
  const start = parsed.success ? parsed.data : nepalToday();
  const days = Array.from({ length: 7 }, (_, index) => new Date(new Date(`${start}T00:00:00Z`).getTime() + index * 86400000).toISOString().slice(0,10));
  const branches = await prisma.branch.findMany({ where: { active: true, ...(!access.isCentral ? { id: access.branchId! } : {}) }, select: { id: true, name: true }, orderBy: { code: "asc" } });
  const appointments = await prisma.appointment.findMany({ where: { ...(access.branchId ? { branchId: access.branchId } : {}), date: { gte: new Date(`${days[0]}T00:00:00Z`), lte: new Date(`${days[6]}T00:00:00Z`) } }, select: { id: true, branchId: true, date: true, startTime: true, endTime: true, status: true, doctor: { select: { user: { select: { name: true } } } }, registration: { select: { patient: { select: { name: true } } } }, branch: { select: { name: true } } }, orderBy: [{ date: "asc" }, { startTime: "asc" }], take: 500 });
  return <main className="live-patients-page"><SavedWorkspaceHeader permissions={[...access.permissions]} branchId={access.branchId ?? undefined} /><div className="foundation-content"><h1>Appointment calendar</h1><p>Seven-day view. Dates are English (AD); times use Nepal local time. Verified Bikram Sambat conversion and staff shift scheduling are pending.</p>
    {!parsed.success && <p role="alert">Invalid date. Showing the current week.</p>}
    <form className="foundation-form"><label>Start date (AD)<input type="date" name="date" defaultValue={start} required /></label><label>Branch<select name="branchId" defaultValue={access.branchId ?? ""}>{access.isCentral && <option value="">All branches</option>}{branches.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><button>Show calendar</button></form>
    <div className="calendar-week">{days.map(day => <section className="calendar-day" key={day}><h2>{formatDate(day)}</h2><ul>{appointments.filter(item => item.date.toISOString().slice(0,10) === day).map(item => <li key={item.id}><strong>{item.startTime.toISOString().slice(11,16)}–{item.endTime.toISOString().slice(11,16)}</strong><br />{item.registration.patient.name}<br />{item.doctor.user.name} · {item.branch.name}<br />{item.status}</li>)}</ul>{!appointments.some(item => item.date.toISOString().slice(0,10) === day) && <p>No appointments.</p>}<Link href={`/app/live-appointments?date=${day}${access.branchId ? `&branchId=${access.branchId}` : ""}`}>Open day schedule</Link></section>)}</div>{appointments.length === 500 && <p>Showing the first 500 appointments. Narrow the branch or use the day schedule.</p>}
  </div></main>;
}
