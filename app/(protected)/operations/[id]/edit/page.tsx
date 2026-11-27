import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { updateFollowUpAction } from "../../actions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

function dateInput(value: Date | null) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
  return parts;
}

function timeInput(value: Date | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(value);
}

const inputClass = "mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
const labelClass = "block text-xs font-semibold text-slate-700";

export default async function EditFollowUpPage({ params, searchParams }: Props) {
  await requireRole("PENGELOLA");
  const { id } = await params;
  const query = await searchParams;

  const activity = await prisma.operationalActivity.findUnique({
    where: { id },
    include: {
      pond: { select: { code: true, name: true } },
      performedBy: { select: { id: true, name: true, isActive: true } },
      assignedTo: { select: { id: true, name: true, isActive: true } },
      expenses: { orderBy: { createdAt: "asc" }, take: 1 },
    },
  });

  if (!activity || activity.type !== "FOLLOW_UP" || activity.recordState !== "SUBMITTED") {
    notFound();
  }

  const pengelola = await prisma.user.findMany({
    where: { role: "PENGELOLA", isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const expense = activity.expenses[0] ?? null;
  const action = updateFollowUpAction.bind(null, activity.id);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5">
      <Link href="/operations" className="text-sm font-semibold text-slate-500 hover:text-blue-700">← Kembali ke monitoring operasional</Link>
      <header className="rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-blue-700">FR-3 · Pembaruan tindak lanjut</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Perbarui Tindak Lanjut</h1>
        <p className="mt-2 text-sm text-slate-600">{activity.pond.code} · {activity.pond.name}</p>
        <p className="mt-1 text-sm text-slate-500">{activity.description}</p>
      </header>

      {query.error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{query.error}</p>}

      <form action={action} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
        <div>
          <label className={labelClass} htmlFor="instruction">Arahan / Instruksi Tindakan</label>
          <textarea id="instruction" name="instruction" required minLength={2} maxLength={10000} defaultValue={activity.instruction ?? ""} className="mt-1 min-h-28 w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
        </div>

        <div>
          <label className={labelClass} htmlFor="status">Status Tindak Lanjut</label>
          <select id="status" name="status" defaultValue={activity.status ?? "PENDING"} className={inputClass}>
            <option value="PENDING">Untuk Dilakukan</option>
            <option value="IN_PROGRESS">Sedang Dilakukan</option>
            <option value="COMPLETED">Selesai</option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="performedDate">Tanggal Pelaksanaan</label>
            <input id="performedDate" type="date" name="performedDate" defaultValue={dateInput(activity.performedAt)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="performedTime">Waktu Pelaksanaan</label>
            <input id="performedTime" type="time" name="performedTime" defaultValue={timeInput(activity.performedAt)} className={inputClass} />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="assignedToId">Pengelola Terkait / Pelaksana</label>
          <select id="assignedToId" name="assignedToId" required defaultValue={activity.assignedTo?.isActive ? activity.assignedTo.id : activity.performedBy?.isActive ? activity.performedBy.id : ""} className={inputClass}>
            <option value="">Pilih Pengelola</option>
            {pengelola.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
          {pengelola.length === 0 && <p className="mt-1 text-xs text-amber-700">Belum ada akun Pengelola aktif.</p>}
        </div>

        <div>
          <label className={labelClass} htmlFor="result">Hasil Tindakan</label>
          <textarea id="result" name="result" maxLength={10000} defaultValue={activity.result ?? ""} placeholder="Isi hasil tindakan jika sudah dilaksanakan atau selesai." className="mt-1 min-h-28 w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
        </div>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Pengeluaran terkait (opsional)</h2>
            <p className="mt-1 text-xs text-slate-500">Perubahan di sini memperbarui atau menghapus catatan pengeluaran terkait aktivitas.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="expenseCategory">Kategori</label><input id="expenseCategory" name="expenseCategory" defaultValue={expense?.category ?? ""} maxLength={100} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="expenseAmount">Nominal (Rp)</label><input id="expenseAmount" name="expenseAmount" type="number" min="0" step="0.01" defaultValue={expense ? Number(expense.amount.toString()) : 0} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="expenseDate">Tanggal Pengeluaran</label><input id="expenseDate" name="expenseDate" type="date" defaultValue={dateInput(expense?.occurredAt ?? null)} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="expenseTime">Waktu Pengeluaran</label><input id="expenseTime" name="expenseTime" type="time" defaultValue={timeInput(expense?.occurredAt ?? null)} className={inputClass} /></div>
          </div>
          <div><label className={labelClass} htmlFor="expenseDescription">Keterangan</label><textarea id="expenseDescription" name="expenseDescription" defaultValue={expense?.description ?? ""} maxLength={5000} className="mt-1 min-h-20 w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></div>
        </section>

        <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row">
          <Link href="/operations" className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-600">Batal</Link>
          <button type="submit" className="h-11 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800">Simpan Pembaruan</button>
        </div>
      </form>
    </main>
  );
}
