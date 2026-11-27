import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { PondMonitoringDetail, type PondReadingPoint } from "@/components/dashboard/pond-monitoring-detail";

type Props = { params: Promise<{ id: string }> };

export default async function PondMonitoringPage({ params }: Props) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const pond = await prisma.pond.findFirst({
    where: {
      id,
      isActive: true,
      isDraft: false,
      ...(user.role === "ADMIN" ? {} : { members: { some: { userId: user.id } } }),
    },
    select: {
      id: true,
      code: true,
      name: true,
      fishSpecies: true,
      devices: {
        where: { isActive: true, isDraft: false },
        select: { id: true, externalId: true, lastSeenAt: true },
        orderBy: { createdAt: "asc" },
      },
      thresholds: {
        where: { isEnabled: true },
        select: { parameter: true, minValue: true, maxValue: true },
      },
    },
  });

  if (!pond) notFound();

  const readings = await prisma.waterReading.findMany({
    where: {
      pondId: pond.id,
      parameter: { in: ["PH", "TEMPERATURE", "TDS"] },
    },
    orderBy: { observedAt: "desc" },
    take: 60,
    select: {
      id: true,
      parameter: true,
      value: true,
      unit: true,
      observedAt: true,
      device: { select: { externalId: true } },
    },
  });

  const points: PondReadingPoint[] = readings.map((reading) => ({
    id: reading.id,
    parameter: reading.parameter,
    value: Number(reading.value.toString()),
    unit: reading.unit,
    observedAt: reading.observedAt.toISOString(),
    deviceName: reading.device?.externalId ?? null,
  }));

  const thresholds = pond.thresholds.map((threshold) => ({
    parameter: threshold.parameter,
    minValue: threshold.minValue === null ? null : Number(threshold.minValue.toString()),
    maxValue: threshold.maxValue === null ? null : Number(threshold.maxValue.toString()),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard" className="text-sm font-medium text-blue-600 hover:underline">← Kembali ke monitoring</Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Detail Monitoring Kualitas Air</h1>
          <p className="mt-1 text-sm text-slate-500">{pond.code} · {pond.name}{pond.fishSpecies ? ` · ${pond.fishSpecies}` : ""}</p>
        </div>
        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">{pond.devices.length} perangkat aktif</span>
      </div>
      <PondMonitoringDetail
        pondName={pond.name}
        readings={points}
        thresholds={thresholds}
        devices={pond.devices.map((device) => ({
          id: device.id,
          name: device.externalId,
          lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
