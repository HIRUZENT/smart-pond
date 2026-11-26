import { processDueMaintenanceSchedules } from "@/src/lib/maintenance-scheduler";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return Response.json(
      { error: "CRON_SECRET belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const authorization = request.headers.get("authorization");

  if (authorization !== `Bearer ${secret}`) {
    return Response.json(
      { error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const result = await processDueMaintenanceSchedules();

    return Response.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("MAINTENANCE CRON ERROR:", error);

    return Response.json(
      { error: "Gagal memproses jadwal pemeliharaan." },
      { status: 500 }
    );
  }
}