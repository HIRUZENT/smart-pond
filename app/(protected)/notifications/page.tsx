import Link from "next/link";
import { getCurrentUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { markAllNotificationsReadAction, markNotificationReadAction, markNotificationUnreadAction } from "./actions";

type Props = { searchParams: Promise<{ filter?: string }> };
function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}

export default async function NotificationsPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) return null;
  if (user.role !== "PENGELOLA") return null;
  const params = await searchParams;
  const filter = params.filter === "unread" ? "unread" : "all";
  const [notifications, unreadCount, totalCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id, ...(filter === "unread" ? { isRead: false } : {}) },
      include: { alert: { include: { pond: { select: { id: true, code: true, name: true } }, schedule: { select: { id: true, title: true } }, reading: { select: { parameter: true, value: true, unit: true } } } } },
      orderBy: { createdAt: "desc" }, take: 100,
    }),
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    prisma.notification.count({ where: { userId: user.id } }),
  ]);
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-6">
        <div><p className="text-sm font-semibold text-blue-600">FR-2 · Pusat notifikasi</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Notifikasi & Pengingat</h1><p className="mt-1 text-sm text-slate-500">{unreadCount} notifikasi belum dibaca dari {totalCount} notifikasi.</p></div>
        {unreadCount > 0 && <form action={markAllNotificationsReadAction}><button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Tandai semua dibaca</button></form>}
      </header>
      <nav className="flex gap-2"><Link href="/notifications" className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === "all" ? "bg-blue-700 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>Semua ({totalCount})</Link><Link href="/notifications?filter=unread" className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === "unread" ? "bg-blue-700 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>Belum dibaca ({unreadCount})</Link></nav>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {notifications.length === 0 ? <div className="px-6 py-16 text-center"><h2 className="font-semibold text-slate-800">{filter === "unread" ? "Semua notifikasi sudah dibaca" : "Belum ada notifikasi"}</h2><p className="mt-1 text-sm text-slate-500">Pengingat pemeliharaan dan peringatan kondisi kolam akan muncul di sini.</p></div> :
          <div className="divide-y divide-slate-100">{notifications.map((notification) => {
            const alert = notification.alert;
            const isSchedule = alert.trigger === "SCHEDULE";
            const target = `/notifications/${notification.id}`;
            return <article key={notification.id} className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between ${notification.isRead ? "bg-white" : "bg-blue-50/50"}`}>
              <div className="flex min-w-0 gap-3"><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${notification.isRead ? "bg-slate-300" : "bg-blue-600"}`} /><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{isSchedule ? "Pengingat pemeliharaan" : "Peringatan kualitas air"}</p>{!notification.isRead && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">BARU</span>}</div><p className="mt-1 text-sm text-slate-700">{alert.message}</p><p className="mt-1 text-xs text-slate-500">{alert.pond.code} · {alert.pond.name} · {formatDate(alert.occurredAt)} WIB</p>{alert.schedule?.title && <p className="mt-1 text-xs text-slate-500">Jadwal: {alert.schedule.title}</p>}<Link href={target} className="mt-2 inline-flex text-sm font-semibold text-blue-700 hover:underline">Lihat detail pengingat →</Link></div></div>
              {notification.isRead ? <form action={markNotificationUnreadAction}><input type="hidden" name="id" value={notification.id} /><button className="text-xs font-semibold text-slate-500 hover:text-blue-700">Tandai belum dibaca</button></form> : <form action={markNotificationReadAction}><input type="hidden" name="id" value={notification.id} /><button className="text-xs font-semibold text-blue-700 hover:underline">Tandai sudah dibaca</button></form>}
            </article>;
          })}</div>}
      </section>
    </main>
  );
}
