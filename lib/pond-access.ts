import { prisma } from "@/src/lib/prisma";

type PondAccessUser = {
  id: string;
  role: "ADMIN" | "MANAGER";
};

/**
 * Mengambil ID kolam untuk riwayat operasional. Modul FR-3/FR-4
 * menampilkan seluruh aktivitas tambak kepada Admin dan Manager.
 * Pembatasan penugasan tetap dipakai oleh modul lain melalui canAccessPond.
 */
export async function getAccessiblePondIds(user: PondAccessUser): Promise<string[]> {
  const ponds = await prisma.pond.findMany({
    select: { id: true },
  });
  return ponds.map((pond) => pond.id);
}

/**
 * Pemeriksaan akses standar untuk modul jadwal, histori, dan lampiran.
 * Modul Catat Aktivitas Operasional memiliki aturan tersendiri: semua
 * kolam aktif dapat dipilih sesuai permintaan alur FR-3.
 */
export async function canAccessPond(user: PondAccessUser, pondId: string): Promise<boolean> {
  if (user.role === "ADMIN") {
    const pond = await prisma.pond.findUnique({ where: { id: pondId }, select: { id: true } });
    return Boolean(pond);
  }

  const membership = await prisma.pondMember.findUnique({
    where: { pondId_userId: { pondId, userId: user.id } },
    select: { pondId: true },
  });
  return Boolean(membership);
}
