
import { Prisma } from "@/src/generated/prisma/client";
import { z } from "zod";

// =============================================
// VALIDATION
// =============================================

const quantityPattern =
  /^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/;

const allocationSchema = z.array(
  z.object({
    itemId: z.string().min(1, "Pilih barang."),

    type: z.enum(["IN", "OUT"]),

    quantity: z.string()
      .regex(
        quantityPattern,
        "Jumlah tidak valid."
      )
      .refine(
        (value) => Number(value) > 0,
        "Jumlah harus lebih dari nol."
      ),

    note: z.string().max(500).default(""),
    sourceIndex: z.number().int().min(0).max(29).optional(),
    receiptKey: z.string().max(64).optional(),
  })
).max(30, "Maksimal 30 barang dalam satu aktivitas.");

// =============================================
// TYPES
// =============================================

export type ActivityInventoryAllocation = z.infer<
  typeof allocationSchema
>[number] & {
  receiptName?: string | null;
  receiptMime?: string | null;
  receiptData?: Uint8Array | null;
};

// =============================================
// VALIDATE ALLOCATIONS
// =============================================

export function validateActivityInventoryAllocations(
  input: unknown
): ActivityInventoryAllocation[] {

  const parsed = allocationSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error("INVALID_INVENTORY_DATA");
  }

  const itemIds = parsed.data.map(
    (row) => row.itemId
  );

  // Satu barang hanya boleh muncul satu kali
  // dalam satu aktivitas.

  if (new Set(itemIds).size !== itemIds.length) {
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

  if (!raw || typeof raw !== "string" || !raw.trim()) {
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
// APPLY INVENTORY ALLOCATIONS
// =============================================

type ApplyAllocationArgs = {
  activityId: string;
  pondId: string;
  actorId: string;
  activityAt: Date;
  allocations: ActivityInventoryAllocation[];
};

export async function applyActivityInventoryAllocations(
  tx: Prisma.TransactionClient,
  args: ApplyAllocationArgs
) {

  for (const allocation of args.allocations) {

    const quantity = new Prisma.Decimal(
      allocation.quantity
    );

    // -----------------------------------------
    // 1. CHECK INVENTORY ITEM
    // -----------------------------------------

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

    // -----------------------------------------
    // 2. UPDATE STOCK ATOMICALLY
    // -----------------------------------------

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

    // -----------------------------------------
    // 3. CHECK UPDATE RESULT
    // -----------------------------------------

    if (updated.count !== 1) {

      if (allocation.type === "OUT") {
        throw new Error(
          "INSUFFICIENT_INVENTORY_STOCK"
        );
      }

      throw new Error("INVENTORY_ITEM_NOT_FOUND");
    }

    // -----------------------------------------
    // 4. SAVE INVENTORY MOVEMENT
    // -----------------------------------------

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
        receiptName: allocation.receiptName ?? null,
        receiptMime: allocation.receiptMime ?? null,
        receiptData: allocation.receiptData ? Uint8Array.from(allocation.receiptData) : null,

        occurredAt: args.activityAt,
      },
    });
  }
}
