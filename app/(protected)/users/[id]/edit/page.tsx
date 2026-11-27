
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { UserForm } from "@/src/components/users/user-form";

type Props = {
  params: Promise<{ id: string }>;
};

async function EditContent({ params }: Props) {
  await connection();

  // Hanya ADMIN yang boleh mengakses halaman edit.
  await requireRole("ADMIN");

  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      loginId: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
    },
  });

  // Halaman edit hanya untuk akun PENGELOLA.
  if (!user || user.role !== "PENGELOLA") {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Detail Akun Pengguna
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Ubah identitas, role, status, atau reset
            password pengguna.
          </p>
        </div>
        <UserForm
          user={{
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: "PENGELOLA",
            isActive: user.isActive,
          }}
        />
      </div>
    </main>
  );
}

export default function EditUserPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-slate-500">
          Memuat detail akun pengguna...
        </div>
      }
    >
      <EditContent params={params} />
    </Suspense>
  );
}
