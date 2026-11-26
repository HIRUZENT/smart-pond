
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import {
  getSessionUser,
  landingPageForRole,
} from "@/src/lib/auth";

import { ChangePasswordForm } from "./change-password-form";

async function ChangePasswordContent() {
  await connection();

  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (!user.mustChangePassword) {
    redirect(landingPageForRole(user.role));
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-5 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
            SMART-POND · Keamanan Akun
          </p>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Perbarui Kata Sandi
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Halo {user.name}. Untuk melindungi akun,
            ganti kata sandi awal yang diberikan
            pengelola sebelum melanjutkan ke aplikasi.
          </p>
        </div>

        <ChangePasswordForm />
      </section>
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-5">
          <p className="text-sm text-slate-500">
            Memuat halaman penggantian kata sandi...
          </p>
        </main>
      }
    >
      <ChangePasswordContent />
    </Suspense>
  );
}
