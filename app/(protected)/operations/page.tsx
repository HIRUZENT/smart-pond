
import { redirect } from "next/navigation";

import { prisma } from "@/src/lib/prisma";
import { getCurrentUser } from "@/src/lib/auth";

import {
  OperationsOverview,
  type OperationRow,
} from "@/components/operations/operations-overview";
export const instant = false;
export default async function OperationsPage() {
  // 1. AUTHENTICATION
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // FR-3/FR-4: daftar operasional menampilkan aktivitas lintas kolam.
  // Kolam aktif dipakai sebagai opsi filter pada daftar.

  // 3. AMBIL PILIHAN KOLAM
  // Hanya kolam aktif yang boleh digunakan
  // untuk pencatatan aktivitas baru.

  const ponds = await prisma.pond.findMany({
    where: { isActive: true },

    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      fishSpecies: true,
      isActive: true,
    },

    orderBy: [
      { createdAt: "asc" },
      { code: "asc" },
    ],
  });

  // 4. AMBIL AKTIVITAS
  // Riwayat aktivitas operasional tetap ditampilkan,
  // termasuk catatan dari kolam yang kemudian dinonaktifkan.

  const activities =
    await prisma.operationalActivity.findMany({
      where: {},

      include: {
        pond: {
          select: {
            id: true,
            code: true,
            name: true,
            fishSpecies: true,
          },
        },

        alert: {
          select: {
            id: true,
            trigger: true,
            parameter: true,
            measuredValue: true,
            minValueSnapshot: true,
            maxValueSnapshot: true,
            message: true,
            occurredAt: true,

            schedule: {
              select: {
                title: true,
                nextRunAt: true,
                intervalMinutes: true,
              },
            },

            reading: {
              select: {
                parameter: true,
                value: true,
                unit: true,
                observedAt: true,
              },
            },
          },
        },

        recordedBy: {
          select: {
            id: true,
            name: true,
          },
        },

        assignedTo: {
          select: {
            id: true,
            name: true,
          },
        },

        performedBy: {
          select: {
            id: true,
            name: true,
          },
        },

        expenses: {
          select: {
            id: true,
            category: true,
            amount: true,
            occurredAt: true,
            description: true,
          },

          orderBy: {
            occurredAt: "desc",
          },
        },
        inventoryMovements: {
          select: {
            id: true,
            type: true,
            quantity: true,
            unitSnapshot: true,
            receiptName: true,
            item: { select: { name: true } },
          },
          orderBy: { occurredAt: "asc" },
        },
      },

      orderBy: [
        { activityAt: "desc" },
        { createdAt: "desc" },
      ],
    });

  // 5. KONVERSI PILIHAN KOLAM

  const pondOptions = ponds.map((pond) => ({
    id: pond.id,
    code: pond.code,
    name: pond.name,
    isActive: pond.isActive,
  }));

  // 6. KONVERSI DATA AKTIVITAS

  const operationRows: OperationRow[] =
    activities.map((activity) => {
      const expenses = activity.expenses.map(
        (expense) => ({
          id: expense.id,
          category: expense.category,
          amount: Number(expense.amount.toString()),
          occurredAt: expense.occurredAt.toISOString(),
          description: expense.description,
        })
      );

      const expenseTotal = expenses.reduce(
        (total, expense) =>
          total + expense.amount,
        0
      );

      return {
        id: activity.id,

        pond: {
          id: activity.pond.id,
          code: activity.pond.code,
          name: activity.pond.name,
          fishSpecies: activity.pond.fishSpecies,
        },

        type: activity.type,

        activityAt:
          activity.activityAt.toISOString(),

        description: activity.description,
        instruction: activity.instruction,
        status: activity.status,
        result: activity.result,

        recordState: activity.recordState,

        assignedTo: activity.assignedTo
          ? {
            id: activity.assignedTo.id,
            name: activity.assignedTo.name,
          }
          : null,

        performedBy: activity.performedBy
          ? {
            id: activity.performedBy.id,
            name: activity.performedBy.name,
          }
          : null,

        recordedBy: {
          id: activity.recordedBy.id,
          name: activity.recordedBy.name,
        },

        performedAt:
          activity.performedAt?.toISOString() ?? null,

        alert: activity.alert
          ? {
            id: activity.alert.id,
            trigger: activity.alert.trigger,
            parameter: activity.alert.parameter,

            measuredValue:
              activity.alert.measuredValue !== null
                ? Number(
                  activity.alert.measuredValue.toString()
                )
                : null,

            minValueSnapshot:
              activity.alert.minValueSnapshot !== null
                ? Number(
                  activity.alert.minValueSnapshot.toString()
                )
                : null,

            maxValueSnapshot:
              activity.alert.maxValueSnapshot !== null
                ? Number(
                  activity.alert.maxValueSnapshot.toString()
                )
                : null,

            message: activity.alert.message,

            occurredAt:
              activity.alert.occurredAt.toISOString(),

            reading: activity.alert.reading
              ? {
                parameter:
                  activity.alert.reading.parameter,

                value: Number(
                  activity.alert.reading.value.toString()
                ),

                unit: activity.alert.reading.unit,

                observedAt:
                  activity.alert.reading.observedAt.toISOString(),
              }
              : null,

            schedule: activity.alert.schedule
              ? {
                title: activity.alert.schedule.title,

                nextRunAt:
                  activity.alert.schedule.nextRunAt.toISOString(),

                intervalMinutes:
                  activity.alert.schedule.intervalMinutes,
              }
              : null,
          }
          : null,

        expenses,
        expenseTotal,
        inventoryMovements: activity.inventoryMovements.map((movement) => ({
          id: movement.id,
          type: movement.type,
          quantity: Number(movement.quantity.toString()),
          unitSnapshot: movement.unitSnapshot,
          receiptName: movement.receiptName,
          itemName: movement.item.name,
        })),

        createdAt: activity.createdAt.toISOString(),
        updatedAt: activity.updatedAt.toISOString(),
      };
    });

  // 7. ROLE-BASED PERMISSION
  // Admin dan Pengelola dapat mencatat aktivitas.
  // Pembatasan kolam tetap dilakukan melalui pondScope.

  const canCreateActivity =
    user.role === "ADMIN" ||
    user.role === "MANAGER";

  // 8. RENDER

  return (
    <OperationsOverview
      activities={operationRows}
      ponds={pondOptions}
      canCreateActivity={canCreateActivity}
    />
  );
}
