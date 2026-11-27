
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/src/generated/prisma/client";

import { prisma } from "@/src/lib/prisma";
import { getCurrentUser } from "@/src/lib/auth";

import {
  parseActivityInventoryAllocations,
  applyActivityInventoryAllocations,
} from "@/src/lib/activity-inventory";

// =============================================
// FORM STATE
// =============================================

export type ActivityFormState = {
  error: string | null;
  success: string | null;
};

export type ActivityActionState = ActivityFormState;

// =============================================
// SCHEMA VALIDATION
// =============================================

const schema = z.object({
  pondId: z.string().min(1, "Pilih kolam"),

  date: z.iso.date(),

  time: z.string().regex(
    /^([01]\d|2[0-3]):[0-5]\d$/,
    "Format waktu tidak valid"
  ),

  type: z.enum([
    "FEEDING",
    "WATER_CHANGE",
    "WATER_ADDITION",
    "AERATOR",
    "CLEANING",
    "FOLLOW_UP",
    "OTHER",
  ]),

  description: z.string().trim().max(10000),

  instruction: z.string().trim().max(10000),

  assignedToId: z.string(),
  assignedEquipmentId: z.string(),

  status: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.enum([
      "PENDING",
      "IN_PROGRESS",
      "COMPLETED",
    ]).optional()
  ),

  performedById: z.string(),

  performedDate: z.string(),

  performedTime: z.string(),

  result: z.string().trim().max(10000),

  expenseCategory: z.string().trim().max(100),

  expenseDescription: z.string().trim().max(5000),

  expenseAmount: z.string(),

  expenseDate: z.string(),

  expenseTime: z.string(),

  alertId: z.string(),

  saveMode: z.enum(["DRAFT", "SUBMITTED"]),
});

// =============================================
// HELPER
// =============================================

function readText(
  formData: FormData,
  name: string
) {
  const value = formData.get(name);

  return typeof value === "string"
    ? value.trim()
    : "";
}

// =============================================
// PARSE FORM
// =============================================

function parseForm(formData: FormData) {
  const expenseDescription = readText(
    formData,
    "expenseDescription"
  );

  return schema.safeParse({
    pondId: readText(formData, "pondId"),

    date:
      readText(formData, "activityDate") ||
      readText(formData, "date"),

    time:
      readText(formData, "activityTime") ||
      readText(formData, "time"),

    type: readText(formData, "type"),

    description: readText(formData, "description"),

    instruction: readText(formData, "instruction"),

    assignedToId: readText(formData, "assignedToId"),

    assignedEquipmentId: readText(formData, "assignedEquipmentId"),

    status: readText(formData, "status"),

    performedById: readText(formData, "performedById"),

    performedDate: readText(formData, "performedDate"),

    performedTime: readText(formData, "performedTime"),

    result: readText(formData, "result"),

    expenseCategory:
      readText(formData, "expenseCategory") ||
      expenseDescription,

    expenseDescription,

    expenseAmount:
      readText(formData, "expenseAmount") || "0",

    expenseDate: readText(formData, "expenseDate"),

    expenseTime: readText(formData, "expenseTime"),

    alertId: readText(formData, "alertId"),

    saveMode:
      readText(formData, "recordState") ||
      readText(formData, "saveMode") ||
      "SUBMITTED",
  });
}

// =============================================
// DATETIME WIB
// =============================================

function combineDateTime(
  date: string,
  time: string
): Date | null {

  if (!date || !time) return null;

  const result = new Date(
    `${date}T${time}:00+07:00`
  );

  return Number.isNaN(result.getTime())
    ? null
    : result;
}

// =============================================
// RECEIPT VALIDATION
// =============================================

async function readReceipt(formData: FormData, fieldName = "receipt") {
  const value = formData.get(fieldName);

  if (!value || typeof value === "string") {
    return null;
  }

  if (value.size === 0) return null;

  if (value.size > 5 * 1024 * 1024) {
    throw new Error("Lampiran maksimal 5 MB.");
  }

  const bytes = new Uint8Array(
    await value.arrayBuffer()
  );

  // PDF signature
  const isPdf =
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  // PNG signature
  const isPng =
    bytes.length >= 8 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every(
      (byte, index) => bytes[index] === byte
    );

  // JPEG signature
  const isJpeg =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  const mime = isPdf
    ? "application/pdf"
    : isPng
      ? "image/png"
      : isJpeg
        ? "image/jpeg"
        : null;

  if (!mime) {
    throw new Error(
      "Lampiran harus berupa PDF, PNG, atau JPG yang valid."
    );
  }

  return {
    receiptName: value.name
      .replace(/[^\w.-]/g, "_")
      .slice(0, 191),

    receiptMime: mime,

    receiptData: bytes,
  };
}

// =============================================
// SERVER ACTION
// =============================================

export async function saveActivityAction(
  _previous: ActivityFormState,
  formData: FormData
): Promise<ActivityFormState> {

  // ===========================================
  // 1. AUTHENTICATION
  // ===========================================

  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "PENGELOLA") {
    return {
      error: "Akun ini tidak diizinkan mencatat aktivitas.",
      success: null,
    };
  }

  // ===========================================
  // 2. FORM VALIDATION
  // ===========================================

  const parsed = parseForm(formData);

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Data formulir tidak valid.",
      success: null,
    };
  }

  const data = parsed.data;

  const isFollowUp = data.type === "FOLLOW_UP";

  const status = isFollowUp
    ? data.status ?? "PENDING"
    : null;

  // ===========================================
  // 3. INVENTORY ALLOCATION VALIDATION
  // ===========================================

  let allocations: ReturnType<
    typeof parseActivityInventoryAllocations
  > = [];

  try {
    allocations = parseActivityInventoryAllocations(
      formData.get("inventoryAllocations")
    );

    // Bukti per baris barang disimpan pada InventoryMovement.
    // Lampiran diproses saat SUBMITTED; draft hanya menyimpan data alokasi.
    if (readText(formData, "recordState") !== "DRAFT" && readText(formData, "saveMode") !== "DRAFT") {
      allocations = await Promise.all(allocations.map(async (allocation, index) => {
        const receipt = await readReceipt(
          formData,
          `allocationReceipt_${allocation.receiptKey ?? allocation.sourceIndex ?? index}`
        );
        return { ...allocation, ...(receipt ?? {}) };
      }));
    }

  } catch (error) {

    const message =
      error instanceof Error
        ? error.message
        : "";

    if (message === "DUPLICATE_INVENTORY_ITEM") {
      return {
        error: "Barang yang sama tidak boleh dipilih dua kali.",
        success: null,
      };
    }

    return {
      error: "Data alokasi persediaan tidak valid.",
      success: null,
    };
  }

  // Draft menyimpan rancangan alokasi sebagai JSON tanpa mengubah stok.
  // Mutasi stok baru diproses ketika catatan dikirim (SUBMITTED).

  // ===========================================
  // 4. POND ACCESS VALIDATION
  // ===========================================

  // Kolam yang dapat dicatat pada modul operasional adalah semua kolam aktif.
  // Otorisasi tetap memastikan user login dan pond aktif di database.
  const activePond = await prisma.pond.findFirst({
    where: { id: data.pondId, isActive: true },
    select: { id: true },
  });

  if (!activePond) {
    return {
      error: "Kolam tidak aktif atau tidak ditemukan.",
      success: null,
    };
  }

  // ===========================================
  // 5. ACTIVITY DATETIME
  // ===========================================

  const activityAt = combineDateTime(
    data.date,
    data.time
  );

  if (!activityAt) {
    return {
      error: "Tanggal atau waktu tidak valid.",
      success: null,
    };
  }

  // ===========================================
  // 6. ACTIVITY DESCRIPTION
  // ===========================================

  if (
    data.saveMode === "SUBMITTED" &&
    !data.description &&
    !data.instruction
  ) {
    return {
      error: "Isi catatan aktivitas atau arahan tindakan.",
      success: null,
    };
  }

  if (
    data.saveMode === "SUBMITTED" &&
    isFollowUp &&
    !data.instruction
  ) {
    return {
      error: "Arahan tindakan wajib diisi.",
      success: null,
    };
  }

  // ===========================================
  // 7. FOLLOW-UP STATUS VALIDATION
  // ===========================================

  if (
    data.saveMode === "SUBMITTED" &&
    isFollowUp &&
    status === "COMPLETED" &&
    !data.result
  ) {
    return {
      error:
        "Hasil tindakan wajib diisi sebelum status dinyatakan selesai.",
      success: null,
    };
  }

  // ===========================================
  // 8. ASSIGNED STAFF
  // ===========================================

  let assignedToId: string | null = null;
  let assignedEquipmentId: string | null = null;

  if (data.assignedToId && data.assignedEquipmentId) {
    return {
      error: "Pilih pengelola atau alat saja, tidak boleh keduanya.",
      success: null,
    };
  }

  if (data.saveMode === "SUBMITTED" && !data.assignedToId && !data.assignedEquipmentId) {
    return {
      error: "Pilih satu Pengelola atau alat operasional sebelum menyimpan aktivitas.",
      success: null,
    };
  }

  if (data.assignedEquipmentId) {
    const equipment = await prisma.operationalEquipment.findFirst({
      where: {
        id: data.assignedEquipmentId,
        pondId: data.pondId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!equipment) {
      return {
        error: "Alat tidak terdaftar pada kolam tersebut atau sudah dinonaktifkan.",
        success: null,
      };
    }

    assignedEquipmentId = equipment.id;
  }

  if (data.assignedToId) {
    // Akun yang ditugaskan adalah akun Pengelola aktif.
    const manager = await prisma.user.findFirst({
      where: {
        id: data.assignedToId,
        role: "PENGELOLA",
        isActive: true,
      },
      select: { id: true },
    });

    if (!manager) {
      return {
        error: "Akun Pengelola tidak ditemukan atau nonaktif.",
        success: null,
      };
    }

    assignedToId = manager.id;
  }

  // Untuk SUBMITTED, tepat satu penugasan wajib dipilih.
  // Draft boleh disimpan tanpa penugasan agar dapat dilanjutkan nanti.

  // ===========================================
  // 9. PERFORMANCE INFORMATION
  // ===========================================

  const needsPerformance =
    !isFollowUp || status !== "PENDING";

  let performedById: string | null = null;

  const performedAt = needsPerformance
    ? combineDateTime(
        data.performedDate,
        data.performedTime
      )
    : null;

  if (needsPerformance && data.performedById) {
    performedById = data.performedById;
  } else if (needsPerformance && assignedToId) {
    performedById = assignedToId;
  }

  if (
    data.saveMode === "SUBMITTED" &&
    needsPerformance &&
    !performedAt
  ) {
    return {
      error: "Waktu pelaksanaan wajib dilengkapi.",
      success: null,
    };
  }

  if (
    data.saveMode === "SUBMITTED" &&
    needsPerformance &&
    !performedById &&
    !assignedEquipmentId
  ) {
    return {
      error: "Pengelola pelaksana wajib ditentukan.",
      success: null,
    };
  }

  if (performedById) {

    const performer = await prisma.user.findFirst({
      where: {
        id: performedById,
        role: "PENGELOLA",
        isActive: true,
      },
      select: { id: true },
    });

    if (!performer) {
      return {
        error: "Akun Pengelola pelaksana tidak ditemukan atau nonaktif.",
        success: null,
      };
    }
  }

  // ===========================================
  // 10. EXPENSE VALIDATION
  // ===========================================

  const amount = Number(data.expenseAmount);

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 999_999_999_999.99
  ) {
    return {
      error: "Nominal pengeluaran tidak valid.",
      success: null,
    };
  }

  let receipt: Awaited<
    ReturnType<typeof readReceipt>
  > = null;

  try {
    receipt = await readReceipt(formData);

  } catch (error) {

    return {
      error:
        error instanceof Error
          ? error.message
          : "Lampiran tidak valid.",
      success: null,
    };
  }

  const hasExpenseInput = Boolean(
    data.expenseCategory ||
    data.expenseDescription ||
    data.expenseDate ||
    data.expenseTime ||
    amount > 0 ||
    receipt
  );

  if (hasExpenseInput && amount === 0) {
    return {
      error:
        "Isi nominal pengeluaran sebelum menyimpan biaya atau nota.",
      success: null,
    };
  }

  if (amount > 0 && !data.expenseCategory) {
    return {
      error: "Kategori pengeluaran wajib diisi.",
      success: null,
    };
  }

  const expenseAt = amount > 0
    ? combineDateTime(
        data.expenseDate || data.date,
        data.expenseTime || data.time
      )
    : null;

  if (amount > 0 && !expenseAt) {
    return {
      error: "Tanggal atau waktu pengeluaran tidak valid.",
      success: null,
    };
  }

  // ===========================================
  // 11. ALERT VALIDATION
  // ===========================================

  if (data.alertId) {

    const alert = await prisma.alert.findFirst({
      where: {
        id: data.alertId,
        pondId: data.pondId,
      },

      select: {
        id: true,
      },
    });

    if (!alert) {
      return {
        error:
          "Pengingat tidak ditemukan atau tidak sesuai dengan kolam.",
        success: null,
      };
    }
  }

  // ===========================================
  // 12. DATABASE TRANSACTION
  // ===========================================

  try {

    const activity = await prisma.$transaction(
      async (tx) => {

        // ---------------------------------------
        // 12.1 CHECK ACTIVE POND
        // ---------------------------------------

        const pond = await tx.pond.findFirst({
          where: {
            id: data.pondId,
            isActive: true,
          },

          select: {
            id: true,
          },
        });

        if (!pond) {
          throw new Error(
            "Kolam tidak aktif atau tidak ditemukan."
          );
        }

        // Validasi ulang alat di dalam transaksi untuk mencegah
        // alat yang baru saja dinonaktifkan tetap terpasang ke aktivitas.
        if (assignedEquipmentId) {
          const equipment = await tx.operationalEquipment.findFirst({
            where: {
              id: assignedEquipmentId,
              pondId: data.pondId,
              isActive: true,
            },
            select: { id: true },
          });

          if (!equipment) {
            throw new Error(
              "Alat tidak terdaftar pada kolam tersebut atau sudah dinonaktifkan."
            );
          }
        }

        // ---------------------------------------
        // 12.3 GET LATEST TELEMETRY
        // ---------------------------------------

        const parameters = [
          "PH",
          "TEMPERATURE",
          "TDS",
        ] as const;

        const readings = await Promise.all(
          parameters.map((parameter) =>
            tx.waterReading.findFirst({
              where: {
                pondId: data.pondId,
                parameter,
              },

              orderBy: {
                observedAt: "desc",
              },

              select: {
                value: true,
                observedAt: true,
              },
            })
          )
        );

        const latest = readings
          .filter((item) => item !== null)
          .sort(
            (a, b) =>
              b.observedAt.getTime() -
              a.observedAt.getTime()
          )[0];

        // ---------------------------------------
        // 12.4 CREATE OPERATIONAL ACTIVITY
        // ---------------------------------------

        const createdActivity =
          await tx.operationalActivity.create({
            data: {
              pondId: data.pondId,

              alertId: data.alertId || null,

              type: data.type,

              activityAt,

              description:
                data.description ||
                data.instruction ||
                "Draft aktivitas operasional",

              instruction: data.instruction || null,

              status,

              result: data.result || null,

              recordState: data.saveMode,

              inventoryDraftData:
                data.saveMode === "DRAFT" && allocations.length > 0
                  ? (allocations as Prisma.InputJsonValue)
                  : Prisma.JsonNull,

              recordedById: user.id,

              assignedToId,

              assignedEquipmentId,

              performedById:
                needsPerformance
                  ? performedById
                  : null,

              performedAt,

              // Snapshot kualitas air
              phSnapshot:
                readings[0]?.value ?? null,

              temperatureSnapshot:
                readings[1]?.value ?? null,

              tdsSnapshot:
                readings[2]?.value ?? null,

              telemetryAt:
                latest?.observedAt ?? null,

              // ---------------------------------
              // EXPENSE
              // ---------------------------------

              expenses:
                amount > 0
                  ? {
                      create: {
                        category:
                          data.expenseCategory,

                        description:
                          data.expenseDescription || null,

                        amount: amount.toFixed(2),

                        occurredAt: expenseAt!,

                        ...(receipt ?? {}),
                      },
                    }
                  : undefined,
            },
          });

        // ---------------------------------------
        // 12.5 APPLY INVENTORY ALLOCATIONS
        // ---------------------------------------

        // Barang masuk (IN) dan barang keluar (OUT).
        //
        // Seluruh perubahan stok dan riwayat mutasi
        // berada dalam transaksi database yang sama
        // dengan pencatatan aktivitas operasional.

        if (
          data.saveMode === "SUBMITTED" &&
          allocations.length > 0
        ) {

          await applyActivityInventoryAllocations(tx, {
            activityId: createdActivity.id,
            pondId: data.pondId,
            actorId: user.id,
            activityAt,
            allocations,
          });
        }

        // ---------------------------------------
        // RETURN CREATED ACTIVITY
        // ---------------------------------------

        return createdActivity;
      }
    );

    // =========================================
    // 13. REVALIDATE
    // =========================================

    revalidatePath("/operations");

    revalidatePath("/operations/new");

    revalidatePath("/operations/history");

    revalidatePath("/expenses");

    revalidatePath("/inventory");

    revalidatePath("/dashboard");

    // =========================================
    // 14. REDIRECT SUCCESS
    // =========================================

    redirect(
      `/operations/history?saved=${encodeURIComponent(activity.id)}`
    );

  } catch (error) {

    // -----------------------------------------
    // PRESERVE NEXT REDIRECT
    // -----------------------------------------

    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }

    // -----------------------------------------
    // HANDLE INVENTORY ERRORS
    // -----------------------------------------

    if (error instanceof Error) {

      switch (error.message) {

        case "INSUFFICIENT_INVENTORY_STOCK":

          return {
            error:
              "Stok persediaan tidak mencukupi untuk jumlah yang digunakan.",
            success: null,
          };

        case "INVENTORY_ITEM_NOT_FOUND":

          return {
            error:
              "Barang persediaan tidak ditemukan atau sudah dinonaktifkan.",
            success: null,
          };

        case "INVALID_INVENTORY_DATA":

          return {
            error:
              "Data alokasi persediaan tidak valid.",
            success: null,
          };

        case "DUPLICATE_INVENTORY_ITEM":

          return {
            error:
              "Barang yang sama tidak boleh dipilih dua kali.",
            success: null,
          };

        case "Penugasan kolam sudah tidak berlaku.":

          return {
            error: error.message,
            success: null,
          };

        case "Kolam tidak aktif atau tidak ditemukan.":
        case "Alat tidak terdaftar pada kolam tersebut atau sudah dinonaktifkan.":

          return {
            error: error.message,
            success: null,
          };
      }
    }

    // -----------------------------------------
    // LOG UNEXPECTED ERROR
    // -----------------------------------------

    console.error("SAVE ACTIVITY:", error);

    return {
      error:
        "Aktivitas gagal disimpan. Periksa penugasan kolam dan stok persediaan.",
      success: null,
    };
  }
}

// =============================================
// UPDATE FOLLOW-UP (FR-3.11 s.d. FR-3.13 / FR-4.9)
// =============================================

export async function updateFollowUpAction(
  activityId: string,
  formData: FormData
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "PENGELOLA") redirect("/users");

  const statusRaw = readText(formData, "status");
  const parsedStatus = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]).safeParse(statusRaw);
  if (!parsedStatus.success) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Status tindak lanjut tidak valid.")}`);
  }

  const instruction = readText(formData, "instruction");
  const result = readText(formData, "result");
  const assignedToId = readText(formData, "assignedToId");
  const performedDate = readText(formData, "performedDate");
  const performedTime = readText(formData, "performedTime");

  if (instruction.length < 2 || instruction.length > 10000) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Arahan tindakan minimal 2 karakter.")}`);
  }
  if (result.length > 10000) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Hasil tindakan maksimal 10.000 karakter.")}`);
  }
  if (parsedStatus.data === "COMPLETED" && result.length < 2) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Hasil tindakan wajib diisi sebelum status selesai.")}`);
  }

  const existingActivity = await prisma.operationalActivity.findUnique({
    where: { id: activityId },
    select: { id: true, type: true, recordState: true, pondId: true },
  });
  if (!existingActivity || existingActivity.type !== "FOLLOW_UP" || existingActivity.recordState !== "SUBMITTED") {
    redirect("/operations");
  }

  const performedAt = parsedStatus.data === "PENDING"
    ? null
    : combineDateTime(performedDate, performedTime);
  if (parsedStatus.data !== "PENDING" && !performedAt) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Tanggal dan waktu pelaksanaan wajib valid.")}`);
  }

  const assignee = await prisma.user.findFirst({
    where: { id: assignedToId, role: "PENGELOLA", isActive: true },
    select: { id: true },
  });
  if (!assignee) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Pilih akun Pengelola aktif sebagai pihak terkait.")}`);
  }
  const performerId = parsedStatus.data === "PENDING" ? null : assignee.id;

  const expenseCategory = readText(formData, "expenseCategory");
  const expenseDescription = readText(formData, "expenseDescription");
  const expenseAmountRaw = readText(formData, "expenseAmount") || "0";
  if (expenseCategory.length > 100 || expenseDescription.length > 5000) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Kategori atau keterangan pengeluaran terlalu panjang.")}`);
  }
  const expenseAmount = Number(expenseAmountRaw);
  if (!Number.isFinite(expenseAmount) || expenseAmount < 0 || expenseAmount > 999_999_999_999.99) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Nominal pengeluaran tidak valid.")}`);
  }
  if (expenseAmount > 0 && !expenseCategory) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Kategori pengeluaran wajib diisi.")}`);
  }

  const expenseAt = expenseAmount > 0
    ? combineDateTime(
        readText(formData, "expenseDate"),
        readText(formData, "expenseTime")
      )
    : null;
  if (expenseAmount > 0 && !expenseAt) {
    redirect(`/operations/${encodeURIComponent(activityId)}/edit?error=${encodeURIComponent("Tanggal dan waktu pengeluaran wajib valid.")}`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.operationalActivity.update({
      where: { id: activityId },
      data: {
        instruction,
        status: parsedStatus.data,
        performedAt,
        performedById: performerId,
        assignedToId: assignee.id,
        result: parsedStatus.data === "COMPLETED" ? result : null,
      },
    });

    const existingExpense = await tx.expense.findFirst({
      where: { activityId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    if (expenseAmount > 0 && expenseAt) {
      if (existingExpense) {
        await tx.expense.update({
          where: { id: existingExpense.id },
          data: {
            category: expenseCategory,
            amount: expenseAmount.toFixed(2),
            occurredAt: expenseAt,
            description: expenseDescription || null,
          },
        });
      } else {
        await tx.expense.create({
          data: {
            activityId,
            category: expenseCategory,
            amount: expenseAmount.toFixed(2),
            occurredAt: expenseAt,
            description: expenseDescription || null,
          },
        });
      }
    } else if (existingExpense) {
      await tx.expense.delete({ where: { id: existingExpense.id } });
    }
  });

  revalidatePath("/operations");
  revalidatePath("/operations/history");
  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  redirect(`/operations?updated=${encodeURIComponent(activityId)}`);
}

