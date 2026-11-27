import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { PondConfigurationForm } from "@/components/ponds/pond-configuration-form";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string; draftSaved?: string }>;
};

export default async function PondDetailPage({ params, searchParams }: Props) {
  await requireRole("ADMIN");
  const { id } = await params;
  const query = await searchParams;

  const pond = await prisma.pond.findUnique({
    where: { id },
    include: {
      devices: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!pond) notFound();

  return (
    <main className="mx-auto flex min-h-[calc(100vh-100px)] w-full max-w-[1180px] flex-col gap-5 pb-24 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/ponds" className="text-sm font-medium text-slate-600 hover:text-blue-700">← Kembali ke Daftar Kolam</Link>
        <span className="text-xs text-slate-500">Kode Kolam: <strong className="font-semibold text-slate-700">{pond.code}</strong></span>
      </div>

      {query.error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{query.error}</p>}
      {query.saved && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">Konfigurasi kolam, perangkat, dan catatan aktivitas berhasil disimpan.</p>}
      {query.draftSaved && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Draf konfigurasi berhasil disimpan. Kolam belum dipublikasikan ke monitoring.</p>}

      <PondConfigurationForm
        pond={{
          id: pond.id,
          code: pond.code,
          name: pond.name,
          description: pond.description ?? "",
          isActive: pond.isActive,
          isDraft: pond.isDraft,
          devices: pond.devices.map((device) => ({
            id: device.id,
            externalId: device.externalId,
            deviceType: device.deviceType,
            mqttTopic: device.mqttTopic ?? "",
            mqttEndpoint: device.mqttEndpoint ?? "",
            hasToken: Boolean(device.tokenCiphertext),
            isActive: device.isActive,
            isDraft: device.isDraft,
          })),
        }}
      />
    </main>
  );
}
