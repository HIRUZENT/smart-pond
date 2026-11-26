
import { Prisma } from "@/src/generated/prisma/client";
import { z } from "zod";

// =============================================
// QUANTITY VALIDATION
// =============================================

// Maksimal 11 digit angka utama
// dan 3 digit angka desimal.
//
// Contoh valid:
// 1
// 10
// 100.5
// 0.125
// 99999999999.999

const quantityPattern =
  /^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/;

// =============================================
// ALLOCATION SCHEMA
// =============================================

const allocationSchema = z.array(
  z.object({
    itemId: z.string().min(
      1,
      "Barang persediaan wajib dipilih."
    ),

    type: z.enum(["IN", "OUT"]),

    quantity: z.string()
      .regex(
        quantityPattern,
        "Format jumlah tidak valid."
      )
      .refine(
        (value) => Number(value) > 0,
        "Jumlah harus lebih dari nol."
      ),

    note: z.string().max(500).default(""),
  })
).max(
  30,
  "Maksimal 30 barang dalam satu aktivitas."
);

// =============================================
// TYPES
// =============================================

export type ActivityInventoryAllocation = z.infer<
  typeof allocationSchema
>[number];

// =============================================
// VALIDATE INVENTORY ALLOCATIONS
// =============================================

export function validateActivityInventoryAllocations(
  input: unknown
): ActivityInventoryAllocation[] {

  const parsed = allocationSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error("INVALID_INVENTORY_DATA");
  }

  // Satu barang hanya boleh muncul satu kali
  // dalam satu aktivitas.

  const itemIds = parsed.data.map(
    (row) => row.itemId
  );

  if (
    new Set(itemIds).size !== itemIds.length
  ) {
    throw new Error("DUPLICATE_INVENTORY_ITEM");
  }

  return parsed.data;
}

// =============================================
// PARSE FORM DATA
// =============================================

export function parseActivityInventoryAllocations(
  raw: FormDataEntryValue | null
): ActivityInventoryAllocation[] {

  // Tidak ada pemakaian atau penambahan persediaan.
  if (!raw || typeof raw !== "string") {
    return [];
  }

  let data: unknown;

  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("INVALID_INVENTORY_DATA");
  }

  return validateActivityInventoryAllocations(data);
}

// =============================================
// APPLY ALLOCATION ARGUMENTS
// =============================================

type ApplyAllocationArgs = {
  activityId: string;
  pondId: string;
  actorId: string;
  activityAt: Date;
  allocations: ActivityInventoryAllocation[];
};

// =============================================
// APPLY INVENTORY ALLOCATIONS
// =============================================

export async function applyActivityInventoryAllocations(
  tx: Prisma.TransactionClient,
  args: ApplyAllocationArgs
) {

  // Proses seluruh barang dalam satu transaksi.
  for (const allocation of args.allocations) {

    // Konversi jumlah menjadi Prisma Decimal
    // untuk menghindari masalah presisi angka.
    const quantity = new Prisma.Decimal(
      allocation.quantity
    );

    // -------------------------------------------
    // 1. VALIDASI BARANG
    // -------------------------------------------

    const item = await tx.inventoryItem.findFirst({
      where: {
        id: allocation.itemId,
        isActive: true,
      },

      select: {
        id: true,
        unit: true,
      },
    });

    if (!item) {
      throw new Error("INVENTORY_ITEM_NOT_FOUND");
    }

    // -------------------------------------------
    // 2. UPDATE STOK
    // -------------------------------------------

    // OUT:
    // Stok harus mencukupi sebelum dikurangi.
    //
    // IN:
    // Stok akan ditambahkan.

    const updated = await tx.inventoryItem.updateMany({
      where: {
        id: item.id,
        isActive: true,

        ...(allocation.type === "OUT"
          ? {
              currentStock: {
                gte: quantity,
              },
            }
          : {}),
      },

      data: {
        currentStock:
          allocation.type === "IN"
            ? {
                increment: quantity,
              }
            : {
                decrement: quantity,
              },
      },
    });

    // -------------------------------------------
    // 3. HANDLE UPDATE FAILURE
    // -------------------------------------------

    if (updated.count !== 1) {

      if (allocation.type === "OUT") {
        throw new Error(
          "INSUFFICIENT_INVENTORY_STOCK"
        );
      }

      throw new Error(
        "INVENTORY_ITEM_NOT_FOUND"
      );
    }

    // -------------------------------------------
    // 4. CREATE INVENTORY MOVEMENT
    // -------------------------------------------

    await tx.inventoryMovement.create({
      data: {
        itemId: item.id,

        activityId: args.activityId,

        actorId: args.actorId,

        pondId: args.pondId,

        type: allocation.type,

        source: "MANUAL",

        quantity,

        unitSnapshot: item.unit,

        note: allocation.note || null,

        occurredAt: args.activityAt,
      },
    });
  }
}
