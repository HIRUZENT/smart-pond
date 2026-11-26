import Link from "next/link";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

type Props = {
  searchParams: Promise<{ from?: string; to?: string; q?: string }>;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(value);
}

function parseDate(value?: string, end = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T${end ? "23:59:59" : "00:00:00"}+07:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function ExpensesPage({ searchParams }: Props) {
  const user = await requireRole("MANAGER");
  const params = await searchParams;
  const from = parseDate(params.from);
  const to = parseDate(params.to, true);
  const query = params.q?.trim();

  const expenses = await prisma.expense.findMany({
    where: {
      occurredAt: {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      },
      activity: {
        pond: {
          members: { some: { userId: user.id } },
        },
        ...(query
          ? {
              OR: [
                { description: { contains: query } },
                { instruction: { contains: query } },
                { pond: { name: { contains: query } } },
                { pond: { code: { contains: query } } },
              ],
            }
          : {}),
      },
    },
    include: {
      activity: {
        select: {
          id: true,
          type: true,
          description: true,
          pond: { select: { id: true, code: true, name: true } },
        },
      },
    },
    orderBy: { occurredAt: "desc" },
    take: 500,
  });

  const total = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount.toString()),
    0,
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-sm font-semibold text-blue-600">FR-3 · Pencatatan biaya</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Aktivitas & Biaya</h1>
        <p className="mt-1 text-sm text-slate-500">
          Pengeluaran yang dicatat melalui aktivitas operasional kolam yang kamu kelola.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total hasil filter</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(total)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Jumlah transaksi</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{expenses.length}</p>
        </div>
      </section>

      <form className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <input name="q" defaultValue={params.q ?? ""} placeholder="Cari kategori, keterangan, kolam..." className={inputClass} />
        <label className="text-xs font-semibold text-slate-600">Dari tanggal
          <input type="date" name="from" defaultValue={params.from ?? ""} className={inputClass} />
        </label>
        <label className="text-xs font-semibold text-slate-600">Sampai tanggal
          <input type="date" name="to" defaultValue={params.to ?? ""} className={inputClass} />
        </label>
        <div className="flex items-end gap-2">
          <button className="h-10 flex-1 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white">Terapkan</button>
          <Link href="/expenses" className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-600">Reset</Link>
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-800">Riwayat pengeluaran</h2>
        </div>
        {expenses.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-semibold text-slate-700">Belum ada pengeluaran</p>
            <p className="mt-1 text-sm text-slate-500">Biaya akan muncul setelah dicatat pada formulir aktivitas operasional.</p>
            <Link href="/operations/new" className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:underline">Catat aktivitas</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Kolam</th><th className="px-5 py-3">Kategori</th><th className="px-5 py-3">Keterangan</th><th className="px-5 py-3 text-right">Nominal</th><th className="px-5 py-3">Aktivitas</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">{formatDate(expense.occurredAt)}</td>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{expense.activity.pond.code}</p><p className="text-xs text-slate-500">{expense.activity.pond.name}</p></td>
                    <td className="px-5 py-4 font-medium text-slate-700">{expense.category}</td>
                    <td className="max-w-[260px] px-5 py-4 text-slate-500">{expense.description || "—"}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums text-slate-800">{formatCurrency(Number(expense.amount.toString()))}</td>
                    <td className="px-5 py-4"><Link href={`/operations/history?saved=${expense.activity.id}`} className="font-semibold text-blue-700 hover:underline">Lihat aktivitas</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
