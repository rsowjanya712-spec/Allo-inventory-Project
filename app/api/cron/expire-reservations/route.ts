// app/api/cron/expire-reservations/route.ts
//
// Run via Vercel Cron — add to vercel.json:
//   { "crons": [{ "path": "/api/cron/expire-reservations", "schedule": "* * * * *" }] }
//
// Protected by CRON_SECRET header (set in Vercel env vars).

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  // Verify the cron secret
  const secret = req.headers.get("authorization")?.replace("Bearer ", "");
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  // Find all expired PENDING reservations
  const expired = await prisma.reservation.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: now },
    },
    select: { id: true, productId: true, warehouseId: true, quantity: true },
  });

  if (expired.length === 0) {
    return NextResponse.json({ released: 0 });
  }

  // Release each one — update status and return stock
  // Batched into a single transaction for efficiency
  await prisma.$transaction([
    prisma.reservation.updateMany({
      where: { id: { in: expired.map((r) => r.id) } },
      data: { status: "RELEASED" },
    }),
    // Return reserved units for each expired reservation
    // We do this with individual raw queries because updateMany
    // can't do per-row arithmetic in Prisma
    ...expired.map((r) =>
      prisma.$executeRaw`
        UPDATE "StockLevel"
        SET reserved = GREATEST(0, reserved - ${r.quantity}),
            "updatedAt" = NOW()
        WHERE "productId" = ${r.productId}
          AND "warehouseId" = ${r.warehouseId}
      `
    ),
  ]);

  console.log(`[cron] Released ${expired.length} expired reservation(s)`);

  return NextResponse.json({ released: expired.length, ids: expired.map((r) => r.id) });
}
