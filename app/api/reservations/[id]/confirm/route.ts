// app/api/reservations/[id]/confirm/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis, IDEMPOTENCY_TTL_SECONDS } from "@/lib/redis";
import type { ReservationDto } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  // ── Idempotency ─────────────────────────────────────────────────────────
  const idempotencyKey = req.headers.get("idempotency-key");
  if (idempotencyKey && redis) {
    const cached = await redis.get<{ status: number; body: unknown }>(
      `idem:confirm:${idempotencyKey}`
    );
    if (cached) {
      return NextResponse.json(cached.body, { status: cached.status });
    }
  }

  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: { product: true, warehouse: true },
  });

  if (!reservation) {
    return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
  }

  if (reservation.status === "CONFIRMED") {
    // Already confirmed — idempotent success
    const dto = toDto(reservation);
    return NextResponse.json(dto, { status: 200 });
  }

  if (reservation.status === "RELEASED") {
    return NextResponse.json({ error: "Reservation has already been released" }, { status: 410 });
  }

  // Check expiry
  if (new Date() > reservation.expiresAt) {
    // Lazily release the reservation and return stock
    await releaseExpired(id, reservation.productId, reservation.warehouseId, reservation.quantity);
    return NextResponse.json(
      { error: "Reservation has expired" },
      { status: 410 }
    );
  }

  // Confirm: mark as confirmed.
  // reserved stays as-is — it now represents a permanent hold until fulfilment
  // decrements total. Adjust this to your business logic.
  const confirmed = await prisma.reservation.update({
    where: { id },
    data: { status: "CONFIRMED" },
    include: { product: true, warehouse: true },
  });

  const dto = toDto(confirmed);

  if (idempotencyKey && redis) {
    await redis.set(
      `idem:confirm:${idempotencyKey}`,
      { status: 200, body: dto },
      { ex: IDEMPOTENCY_TTL_SECONDS }
    );
  }

  return NextResponse.json(dto, { status: 200 });
}

// ── helpers ──────────────────────────────────────────────────────────────────

function toDto(r: {
  id: string;
  productId: string;
  product: { name: string; sku: string };
  warehouseId: string;
  warehouse: { name: string };
  quantity: number;
  status: string;
  expiresAt: Date;
  createdAt: Date;
}): ReservationDto {
  return {
    id: r.id,
    productId: r.productId,
    productName: r.product.name,
    productSku: r.product.sku,
    warehouseId: r.warehouseId,
    warehouseName: r.warehouse.name,
    quantity: r.quantity,
    status: r.status as ReservationDto["status"],
    expiresAt: r.expiresAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  };
}

async function releaseExpired(
  reservationId: string,
  productId: string,
  warehouseId: string,
  quantity: number
) {
  await prisma.$transaction([
    prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "RELEASED" },
    }),
    prisma.$executeRaw`
      UPDATE "StockLevel"
      SET reserved = GREATEST(0, reserved - ${quantity}),
          "updatedAt" = NOW()
      WHERE "productId" = ${productId}
        AND "warehouseId" = ${warehouseId}
    `,
  ]);
}
