
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { requireUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

import { InventoryDetail } from "@/components/inventory/inventory-detail";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function InventoryDetailPage({
  params,
}: Props) {
  await connection();

  const user = await requireUser();

  const allowedRoles = [
    "ADMIN",
    "MANAGER",
    "OPERATOR",
  ];

  if (!allowedRoles.includes(user.role)) {
    return null;
  }

  const { id } = await params;

  // =============================================
  // 1. GET INVENTORY ITEM AND MOVEMENTS
  // =============================================

  const item = await prisma.inventoryItem.findUnique({
    where: {
      id,
    },

    select: {
      id: true,
      name: true,
      unit: true,
      currentStock: true,
      minimumStock: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,

      movements: {
        orderBy: {
          occurredAt: "desc",
        },

        take: 200,

        select: {
          id: true,
          type: true,
          source: true,
          quantity: true,
          unitSnapshot: true,
          note: true,
          occurredAt: true,

          actor: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },

          pond: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },

          activity: {
            select: {
              id: true,
              type: true,
              description: true,
              activityAt: true,

              pond: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!item || !item.isActive) {
    notFound();
  }

  // =============================================
  // 2. FORMAT INVENTORY
  // =============================================

  const inventory = {
    id: item.id,
    name: item.name,
    unit: item.unit,

    currentStock: Number(
      item.currentStock.toString()
    ),

    minimumStock: Number(
      item.minimumStock.toString()
    ),

    createdAt: item.createdAt.toISOString(),

    updatedAt: item.updatedAt.toISOString(),
  };

  // =============================================
  // 3. FORMAT MOVEMENTS
  // =============================================

  const movements = item.movements.map(
    (movement) => ({
      id: movement.id,

      type: movement.type as "IN" | "OUT",

      source: movement.source as
        | "MANUAL"
        | "FEEDER",

      quantity: Number(
        movement.quantity.toString()
      ),

      unitSnapshot: movement.unitSnapshot,

      note: movement.note,

      occurredAt:
        movement.occurredAt.toISOString(),

      actor: {
        id: movement.actor.id,
        name: movement.actor.name,
        role: movement.actor.role,
      },

      pond: movement.pond
        ? {
            id: movement.pond.id,
            code: movement.pond.code,
            name: movement.pond.name,
          }
        : null,

      activity: movement.activity
        ? {
            id: movement.activity.id,
            type: movement.activity.type,
            description:
              movement.activity.description,

            activityAt:
              movement.activity.activityAt.toISOString(),

            pond: movement.activity.pond
              ? {
                  id: movement.activity.pond.id,
                  code: movement.activity.pond.code,
                  name: movement.activity.pond.name,
                }
              : null,
          }
        : null,
    })
  );

  // =============================================
  // 4. WIB DEFAULT DATE AND TIME
  // =============================================

  const now = new Date();

  const defaultDate = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).format(now);

  const defaultTime = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }
  ).format(now);

  // =============================================
  // 5. RENDER
  // =============================================

  return (
    <InventoryDetail
      item={inventory}
      movements={movements}
      canManageMaster={
        user.role === "ADMIN" ||
        user.role === "MANAGER"
      }
      defaultDate={defaultDate}
      defaultTime={defaultTime}
    />
  );
}
