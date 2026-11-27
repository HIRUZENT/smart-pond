import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { PondList } from "@/components/ponds/pond-list";

async function PondListContent() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const ponds = await prisma.pond.findMany({
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      fishSpecies: true,
      isActive: true,
      isDraft: true,
      devices: {
        where: { isActive: true, isDraft: false },
        select: { id: true },
      },
    },
  });

  return (
    <PondList
      ponds={ponds.map((pond) => ({
        id: pond.id,
        code: pond.code,
        name: pond.name,
        type: pond.type,
        fishSpecies: pond.fishSpecies,
        isActive: pond.isActive,
        isDraft: pond.isDraft,
        activeDeviceCount: pond.devices.length,
      }))}
    />
  );
}

export default function PondsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-600">Memuat daftar kolam...</div>}>
      <PondListContent />
    </Suspense>
  );
}
