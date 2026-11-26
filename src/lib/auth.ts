
import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { prisma } from "./prisma";
import type { UserRole } from "../generated/prisma/client";

const SESSION_COOKIE = "smartpond_session";
const SESSION_AGE_SECONDS = 7 * 24 * 60 * 60;

/**
 * Hash token session menggunakan SHA-256.
 * Database hanya menyimpan hash, bukan token asli.
 */
function hashToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

/**
 * Membuat session setelah autentikasi berhasil.
 */
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");

  const expiresAt = new Date(
    Date.now() + SESSION_AGE_SECONDS * 1000
  );

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
    },
  });

  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_AGE_SECONDS,
  });
}

/**
 * Menghapus session ketika pengguna logout.
 */
export async function destroySession() {
  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    await prisma.session.deleteMany({
      where: {
        tokenHash: hashToken(token),
      },
    });
  }

  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Mengambil informasi pengguna dari session aktif.
 *
 * connection() digunakan agar pembacaan cookie,
 * waktu session, dan query database dilakukan
 * berdasarkan request, bukan saat prerendering.
 */
export async function getSessionUser() {
  await connection();

  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: {
      tokenHash: hashToken(token),
    },
    select: {
      id: true,
      expiresAt: true,

      user: {
        select: {
          id: true,
          name: true,
          loginId: true,
          email: true,
          role: true,
          isActive: true,
          mustChangePassword: true,
        },
      },
    },
  });

  // Session tidak ditemukan.
  if (!session) {
    return null;
  }

  // Session sudah kedaluwarsa.
  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({
      where: {
        id: session.id,
      },
    });

    cookieStore.delete(SESSION_COOKIE);

    return null;
  }

  // Akun sudah dinonaktifkan.
  if (!session.user.isActive) {
    await prisma.session.deleteMany({
      where: {
        userId: session.user.id,
      },
    });

    cookieStore.delete(SESSION_COOKIE);

    return null;
  }

  return {
    sessionId: session.id,
    id: session.user.id,
    name: session.user.name,
    loginId: session.user.loginId,
    email: session.user.email,
    role: session.user.role,
    mustChangePassword: session.user.mustChangePassword,
  };
}

/**
 * Mengambil pengguna yang sudah memiliki akses aplikasi.
 *
 * Pengguna yang masih wajib mengganti password
 * tidak boleh dianggap sebagai pengguna aktif.
 */
export async function getCurrentUser() {
  const user = await getSessionUser();

  if (!user || user.mustChangePassword) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    loginId: user.loginId,
    email: user.email,
    role: user.role,
  };
}

/**
 * Memastikan pengguna sudah login dan
 * sudah menyelesaikan penggantian password.
 */
export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

/**
 * Memastikan role pengguna sesuai.
 */
export async function requireRole(...roles: UserRole[]) {
  const user = await requireUser();

  if (!roles.includes(user.role)) {
    redirect("/dashboard");
  }

  return user;
}

/**
 * Menentukan halaman awal berdasarkan role.
 */
export function landingPageForRole(role: UserRole): string {
  if (role === "ADMIN") {
    return "/users";
  }

  return "/dashboard";
}
