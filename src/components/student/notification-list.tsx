"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { StudentMessages } from "@/lib/i18n";

type NotificationItem = { id: string; title: string; body: string; status: string; createdAt: string };

export function NotificationList({ notifications, messages }: { notifications: NotificationItem[]; messages: StudentMessages }) {
  const router = useRouter(); const [busyId, setBusyId] = useState<string | null>(null);
  async function markRead(id: string) { setBusyId(id); await fetch(`/api/student/notifications/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ read: true }) }); setBusyId(null); router.refresh(); }
  if (!notifications.length) return <p className="mt-7 rounded-2xl bg-white p-6 text-stone-600">{messages.notifications.none}</p>;
  return <ul className="mt-7 space-y-3">{notifications.map((notification) => <li className={`rounded-2xl border p-5 ${notification.status === "READ" ? "border-stone-200 bg-white" : "border-emerald-200 bg-emerald-50"}`} key={notification.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-black text-emerald-950">{notification.title}</h2><p className="mt-2 text-stone-700">{notification.body}</p></div>{notification.status !== "READ" ? <button disabled={busyId === notification.id} onClick={() => markRead(notification.id)} className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-bold text-emerald-900">{messages.notifications.markRead}</button> : null}</div></li>)}</ul>;
}
