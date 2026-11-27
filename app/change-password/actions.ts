"use server";

import { compare, hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getSessionUser, landingPageForRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

export type ChangePasswordState = { error: string | null };

const schema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z
    .string()
    .min(12, "Kata sandi baru minimal 12 karakter.")
    .max(72, "Kata sandi maksimal 72 byte.")
    .regex(/[a-z]/, "Kata sandi harus memiliki huruf kecil.")
    .regex(/[A-Z]/, "Kata sandi harus memiliki huruf kapital.")
    .regex(/[0-9]/, "Kata sandi harus memiliki angka.")
    .regex(/[^A-Za-z0-9]/, "Kata sandi harus memiliki simbol."),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  path: ["confirmPassword"],
  message: "Konfirmasi kata sandi tidak sama.",
});

export async function changePasswordAction(
  _previous: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return { error: "Sesi tidak valid. Silakan login kembali." };
  if (!sessionUser.mustChangePassword) {
    redirect(landingPageForRole(sessionUser.role));
  }

  const parsed = schema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data kata sandi tidak valid." };
  }

  if (Buffer.byteLength(parsed.data.newPassword, "utf8") > 72) {
    return { error: "Kata sandi maksimal 72 byte." };
  }

  const account = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { passwordHash: true, isActive: true, mustChangePassword: true },
  });

  if (!account || !account.isActive || !account.mustChangePassword) {
    return { error: "Akun tidak dapat memperbarui kata sandi." };
  }

  const currentMatches = await compare(parsed.data.currentPassword, account.passwordHash);
  if (!currentMatches) {
    return { error: "Kata sandi awal tidak sesuai." };
  }

  if (await compare(parsed.data.newPassword, account.passwordHash)) {
    return { error: "Gunakan kata sandi baru yang berbeda dari kata sandi awal." };
  }

  const passwordHash = await hash(parsed.data.newPassword, 12);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: sessionUser.id },
      data: { passwordHash, mustChangePassword: false },
    });

    // Pertahankan sesi saat ini, cabut sesi lain sebagai tindakan pengamanan.
    await tx.session.deleteMany({
      where: { userId: sessionUser.id, id: { not: sessionUser.sessionId } },
    });
  });

  redirect(landingPageForRole(sessionUser.role));
}
