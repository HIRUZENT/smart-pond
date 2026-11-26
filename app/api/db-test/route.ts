
import { NextResponse } from "next/server";

import { getCurrentUser } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

const headers = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET() {
  // 1. Authentication
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      {
        success: false,
        message: "Autentikasi diperlukan.",
      },
      {
        status: 401,
        headers,
      }
    );
  }

  // 2. Authorization
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      {
        success: false,
        message: "Kamu tidak memiliki izin mengakses endpoint ini.",
      },
      {
        status: 403,
        headers,
      }
    );
  }

  // 3. Database connection test
  try {
    await prisma.$queryRaw`SELECT 1`;

    const [users, ponds, readings] =
      await Promise.all([
        prisma.user.count(),
        prisma.pond.count(),
        prisma.waterReading.count(),
      ]);

    return NextResponse.json(
      {
        success: true,
        message: "Koneksi MariaDB berhasil.",
        tables: {
          users,
          ponds,
          water_readings: readings,
        },
      },
      {
        status: 200,
        headers,
      }
    );
  } catch (error) {
    console.error("DATABASE TEST ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Pengujian database gagal.",
      },
      {
        status: 500,
        headers,
      }
    );
  }
}
