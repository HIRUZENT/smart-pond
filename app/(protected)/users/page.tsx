
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { UsersTable } from "@/src/components/users/users-table";

export default async function UsersPage() {
  // Hanya Admin yang dapat mengakses halaman ini.
  await requireRole("ADMIN");

  // Ambil seluruh akun pengguna dari database.
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      loginId: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  // Serialisasi Date menjadi string
  // agar aman dikirim ke Client Component.
  const userOptions = users.map((user) => ({
    id: user.id,
    name: user.name,
    loginId: user.loginId,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  }));

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      <UsersTable users={userOptions} />
    </div>
  );
}
