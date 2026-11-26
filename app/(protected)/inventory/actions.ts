
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/src/lib/prisma";
import { getCurrentUser } from "@/src/lib/auth";

export type InventoryActionState = {
  error: string | null;
  success: string | null;
};

const decimalPattern =
  /^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/;

const itemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama barang minimal 2 karakter.")
    .max(120, "Nama barang maksimal 120 karakter."),

  unit: z
    .string()
    .trim()
    .min(1, "Satuan wajib diisi.")
    .max(30, "Satuan maksimal 30 karakter."),

  minimumStock: z
    .string()
    .regex(
      decimalPattern,
      "Batas minimum stok tidak valid."
    ),
});

function readText(
  formData: FormData,
  name: string
) {
  const value = formData.get(name);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function isUniqueError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// =============================================
// AUTHORIZATION
// =============================================

async function authorizeInventory() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const allowedRoles = [
    "ADMIN",
    "MANAGER",
    "OPERATOR",
  ];

  if (!allowedRoles.includes(user.role)) {
    throw new Error(
      "Kamu tidak memiliki akses persediaan."
    );
  }

  return user;
}

async function authorizeInventoryManager() {
  const user = await authorizeInventory();

  if (
    user.role !== "ADMIN" &&
    user.role !== "MANAGER"
  ) {
    throw new Error(
      "Hanya ADMIN atau MANAGER yang dapat mengelola master barang."
    );
  }

  return user;
}

// =============================================
// TAMBAH BARANG
// =============================================

export async function addInventoryItemAction(
  _previous: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  await authorizeInventoryManager();

  const parsed = itemSchema.safeParse({
    name: readText(formData, "name"),
    unit: readText(formData, "unit"),
    minimumStock: readText(
      formData,
      "minimumStock"
    ),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Data barang tidak valid.",
      success: null,
    };
  }

  try {
    await prisma.inventoryItem.create({
      data: {
        name: parsed.data.name,
        unit: parsed.data.unit,

        currentStock: "0.000",

        minimumStock:
          parsed.data.minimumStock,

        isActive: true,
      },
    });

    revalidatePath("/inventory");

    return {
      error: null,
      success: "Barang berhasil ditambahkan.",
    };
  } catch (error) {
    if (isUniqueError(error)) {
      return {
        error: "Nama barang sudah terdaftar.",
        success: null,
      };
    }

    console.error(
      "ADD INVENTORY:",
      error
    );

    return {
      error: "Barang gagal ditambahkan.",
      success: null,
    };
  }
}

// =============================================
// EDIT BARANG
// =============================================

export async function updateInventoryItemAction(
  _previous: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  await authorizeInventoryManager();

  const id = readText(formData, "id");

  const confirmUnitChange =
    readText(
      formData,
      "confirmUnitChange"
    ) === "on";

  const parsed = itemSchema.safeParse({
    name: readText(formData, "name"),
    unit: readText(formData, "unit"),
    minimumStock: readText(
      formData,
      "minimumStock"
    ),
  });

  if (!id) {
    return {
      error: "ID barang tidak ditemukan.",
      success: null,
    };
  }

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Data tidak valid.",
      success: null,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing =
        await tx.inventoryItem.findFirst({
          where: {
            id,
            isActive: true,
          },
          select: {
            id: true,
            unit: true,
          },
        });

      if (!existing) {
        throw new Error("ITEM_NOT_FOUND");
      }

      // =======================================
      // PERUBAHAN SATUAN
      // =======================================

      if (
        existing.unit !== parsed.data.unit &&
        !confirmUnitChange
      ) {
        throw new Error(
          "UNIT_CHANGE_CONFIRMATION_REQUIRED"
        );
      }

      // =======================================
      // UPDATE MASTER BARANG
      // =======================================

      await tx.inventoryItem.update({
        where: {
          id,
        },

        data: {
          name: parsed.data.name,
          unit: parsed.data.unit,

          minimumStock:
            parsed.data.minimumStock,
        },
      });
    });

    revalidatePath("/inventory");
    revalidatePath(`/inventory/${id}`);

    return {
      error: null,
      success: "Data barang berhasil diperbarui.",
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "ITEM_NOT_FOUND"
    ) {
      return {
        error:
          "Barang tidak ditemukan atau sudah dinonaktifkan.",
        success: null,
      };
    }

    if (
      error instanceof Error &&
      error.message ===
        "UNIT_CHANGE_CONFIRMATION_REQUIRED"
    ) {
      return {
        error:
          "Konfirmasi perubahan satuan wajib dilakukan.",
        success: null,
      };
    }

    if (isUniqueError(error)) {
      return {
        error:
          "Nama barang sudah digunakan.",
        success: null,
      };
    }

    console.error(
      "UPDATE INVENTORY:",
      error
    );

    return {
      error:
        "Data barang gagal diperbarui.",
      success: null,
    };
  }
}
