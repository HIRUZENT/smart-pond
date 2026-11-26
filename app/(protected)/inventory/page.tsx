
import { InventoryOverview } from "@/components/inventory/inventory-overview";

import { requireUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

export default async function InventoryPage() {
  const user = await requireUser();

  const allowedRoles = [
    "ADMIN",
    "MANAGER",
    "OPERATOR",
  ];

  if (!allowedRoles.includes(user.role)) {
    return null;
  }

  const items = await prisma.inventoryItem.findMany({
    where: {
      isActive: true,
    },

    orderBy: {
      name: "asc",
    },

    select: {
      id: true,
      name: true,
      unit: true,
      currentStock: true,
      minimumStock: true,
      updatedAt: true,
    },
  });

  const inventoryItems = items.map((item) => ({
    id: item.id,
    name: item.name,
    unit: item.unit,

    currentStock: Number(
      item.currentStock.toString()
    ),

    minimumStock: Number(
      item.minimumStock.toString()
    ),

    updatedAt: item.updatedAt.toISOString(),
  }));

  return (
    <InventoryOverview
      items={inventoryItems}
      role={user.role}
    />
  );
}
