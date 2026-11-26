import { getCurrentUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { canAccessPond } from "@/lib/pond-access";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Belum login." }, { status: 401 });

  const { id } = await context.params;
  const movement = await prisma.inventoryMovement.findUnique({
    where: { id },
    select: {
      receiptName: true,
      receiptMime: true,
      receiptData: true,
      actorId: true,
      pondId: true,
    },
  });

  if (!movement?.receiptData) {
    return Response.json({ error: "Bukti barang tidak ditemukan." }, { status: 404 });
  }

  const isAdmin = user.role === "ADMIN";
  const isUploader = movement.actorId === user.id;
  const hasPondAccess = movement.pondId
    ? await canAccessPond(user, movement.pondId)
    : false;

  if (!isAdmin && !isUploader && !hasPondAccess) {
    return Response.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const filename = (movement.receiptName ?? "bukti-barang").replace(/[^\w.-]/g, "_").slice(0, 191);
  const bytes = Uint8Array.from(movement.receiptData);
  return new Response(new Blob([bytes], { type: movement.receiptMime ?? "application/octet-stream" }), {
    headers: {
      "Content-Type": movement.receiptMime ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
