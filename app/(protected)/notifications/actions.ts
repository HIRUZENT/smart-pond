"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

async function currentUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "PENGELOLA") redirect("/users");
  return user;
}

export async function markNotificationReadAction(formData: FormData) {
  const user = await currentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.notification.updateMany({ where: { id, userId: user.id, isRead: false }, data: { isRead: true, readAt: new Date() } });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}

export async function markAllNotificationsReadAction() {
  const user = await currentUser();
  await prisma.notification.updateMany({ where: { userId: user.id, isRead: false }, data: { isRead: true, readAt: new Date() } });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}

export async function markNotificationUnreadAction(formData: FormData) {
  const user = await currentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.notification.updateMany({ where: { id, userId: user.id, isRead: true }, data: { isRead: false, readAt: null } });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}
