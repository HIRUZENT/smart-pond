
import { connection } from "next/server";

import { requireUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

import { ActivityEntryForm } from "@/components/operations/activity-entry-form";

// =============================================
// TELEMETRY TYPES
// =============================================

type TelemetryStatus =
  | "ATTENTION"
  | "NORMAL"
  | "UNCONFIGURED";

export type TelemetryValue = {
  value: number;
  unit: string;
  observedAt: string;
  status: TelemetryStatus;
};

export type TelemetryByPond = Record<
  string,
  Partial<
    Record<
      "PH" | "TEMPERATURE" | "TDS",
      TelemetryValue
    >
  >
>;
export const instant = false;
// =============================================
// PAGE
// =============================================

export default async function NewOperationPage({
  searchParams,
}: {
  searchParams: Promise<{
    alertId?: string;
  }>;
}) {

  await connection();

  const user = await requireUser();

  const params = await searchParams;

  // ===========================================
  // 1. GET PONDS
  // ===========================================

  // FR-3: form operasional menampilkan semua kolam aktif.
  // Petugas tetap difilter berdasarkan keanggotaan pada kolam terpilih.
  const ponds = await prisma.pond.findMany({
    where: {
      isActive: true,
    },

    select: {
      id: true,
      code: true,
      name: true,
    },

    orderBy: {
      name: "asc",
    },
  });

  const pondIds = ponds.map(
    (pond) => pond.id
  );

  // ===========================================
  // 2. GET STAFF
  // ===========================================

  // ===========================================
  // 2. GET STAFF / PENGELOLA
  // ===========================================

  // Petugas lapangan adalah pengguna dengan role MANAGER.
  // Pengelola harus memiliki akun aktif dan keanggotaan
  // aktif pada kolam yang tersedia.


  // ===========================================
  // 2. GET STAFF / PENGELOLA
  // ===========================================

  // Petugas lapangan adalah pengguna dengan role MANAGER.
  // Pengelola harus memiliki akun aktif dan terdaftar
  // sebagai anggota pada kolam yang tersedia.

  const staff = pondIds.length
    ? await prisma.user.findMany({
      where: {
        isActive: true,
        role: "MANAGER",
        pondMemberships: {
          some: {
            pondId: {
              in: pondIds,
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
        role: true,
        pondMemberships: {
          select: {
            pondId: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    })
    : [];


  // ===========================================
  // 3. GET OPERATIONAL EQUIPMENT
  // ===========================================

  // Semua alat operasional (IoT maupun non-IoT) disimpan
  // pada OperationalEquipment dan terikat ke kolam.
  const equipment = pondIds.length
    ? await prisma.operationalEquipment.findMany({
      where: {
        isActive: true,
        pondId: { in: pondIds },
      },
      select: {
        id: true,
        code: true,
        name: true,
        category: true,
        pondId: true,
      },
      orderBy: [{ name: "asc" }, { code: "asc" }],
    })
    : [];

  const equipmentOptions = equipment.map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    category: item.category,
    pondId: item.pondId,
  }));

  // ===========================================
  // 3. GET INVENTORY
  // ===========================================

  const inventoryItems =
    await prisma.inventoryItem.findMany({
      where: {
        isActive: true,
      },

      select: {
        id: true,
        name: true,
        unit: true,
        currentStock: true,
        minimumStock: true,
      },

      orderBy: {
        name: "asc",
      },
    });

  const inventoryOptions = inventoryItems.map(
    (item) => ({
      id: item.id,
      name: item.name,
      unit: item.unit,

      currentStock: Number(
        item.currentStock.toString()
      ),

      minimumStock: Number(
        item.minimumStock.toString()
      ),
    })
  );

  // ===========================================
  // 4. GET WATER READINGS & THRESHOLDS
  // ===========================================

  const [readings, thresholds] = pondIds.length
    ? await Promise.all([
      prisma.waterReading.findMany({
        where: {
          pondId: {
            in: pondIds,
          },

          parameter: {
            in: [
              "PH",
              "TEMPERATURE",
              "TDS",
            ],
          },
        },

        orderBy: {
          observedAt: "desc",
        },

        select: {
          pondId: true,
          parameter: true,
          value: true,
          unit: true,
          observedAt: true,
        },
      }),

      prisma.waterThreshold.findMany({
        where: {
          pondId: {
            in: pondIds,
          },

          parameter: {
            in: [
              "PH",
              "TEMPERATURE",
              "TDS",
            ],
          },

          isEnabled: true,
        },

        select: {
          pondId: true,
          parameter: true,
          minValue: true,
          maxValue: true,
        },
      }),
    ])
    : [[], []];

  // ===========================================
  // 5. BUILD TELEMETRY BY POND
  // ===========================================

  const telemetryByPond: TelemetryByPond = {};

  for (const reading of readings) {

    if (!telemetryByPond[reading.pondId]) {
      telemetryByPond[reading.pondId] = {};
    }

    const parameter = reading.parameter as
      | "PH"
      | "TEMPERATURE"
      | "TDS";

    if (
      telemetryByPond[reading.pondId][parameter]
    ) {
      continue;
    }

    const threshold = thresholds.find(
      (item) =>
        item.pondId === reading.pondId &&
        item.parameter === reading.parameter
    );

    const value = Number(reading.value);

    const hasThreshold =
      threshold !== undefined &&
      (
        threshold.minValue !== null ||
        threshold.maxValue !== null
      );

    let status: TelemetryStatus =
      "UNCONFIGURED";

    if (hasThreshold && threshold) {

      const belowMinimum =
        threshold.minValue !== null &&
        value < Number(threshold.minValue);

      const aboveMaximum =
        threshold.maxValue !== null &&
        value > Number(threshold.maxValue);

      status =
        belowMinimum || aboveMaximum
          ? "ATTENTION"
          : "NORMAL";
    }

    telemetryByPond[reading.pondId][parameter] = {
      value,
      unit: reading.unit,
      observedAt: reading.observedAt.toISOString(),
      status,
    };
  }

  // ===========================================
  // 6. GET ALERT
  // ===========================================

  const alert =
    params.alertId && pondIds.length
      ? await prisma.alert.findFirst({
        where: {
          id: params.alertId,

          pondId: {
            in: pondIds,
          },
        },

        select: {
          id: true,
          pondId: true,
          message: true,
          occurredAt: true,
        },
      })
      : null;

  // ===========================================
  // 7. PREPARE POND OPTIONS
  // ===========================================

  const pondOptions = ponds.map((pond) => ({
    id: pond.id,
    code: pond.code,
    name: pond.name,
  }));

  // ===========================================
  // 8. PREPARE STAFF OPTIONS
  // ===========================================

  const staffOptions = staff.map((member) => ({
    id: member.id,
    name: member.name,
    role: member.role,

    pondIds: member.pondMemberships.map(
      (membership) => membership.pondId
    ),
  }));

  // ===========================================
  // 9. RENDER FORM
  // ===========================================

  return (
    <ActivityEntryForm
      ponds={pondOptions}
      staff={staffOptions}
      equipment={equipmentOptions}
      telemetryByPond={telemetryByPond}
      inventoryItems={inventoryOptions}
      initialPondId={
        alert?.pondId ??
        ponds[0]?.id ??
        ""
      }
      role={user.role}
      currentUserId={user.id}
      alert={
        alert
          ? {
            id: alert.id,
            message: alert.message,
            occurredAt: alert.occurredAt.toISOString(),
          }
          : null
      }
    />
  );
}
