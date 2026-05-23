// app/api/reservations/route.ts
import { NextRequest, NextResponse } from "next/server";
import { addMinutes } from "date-fns";
import { prisma } from "@/lib/prisma";
import { redis, IDEMPOTENCY_TTL_SECONDS } from "@/lib/redis";
import { ReserveSchema } from "@/types";
import type { ReservationDto } from "@/types";

export const dynamic = "force-dynamic";

const TTL = parseInt(process.env.RESERVATION_TTL_MINUTES ?? "10", 10);

export async function POST(req: NextRequest) {
  // ── Idempotency (bonus) ─────────────────────────────────────────────────
  const idempotencyKey = req.headers.get("idempotency-key");

  if (idempotencyKey && redis) {
    const cached = await redis.get<{ status: number; body: unknown }>(
      `idem:reserve:${idempotencyKey}`
    );
    if (cached) {
      return NextResponse.json(cached.body, { status: cached.status });
    }
  }

  // ── Parse + validate body ───────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ReserveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { productId, warehouseId, quantity } = parsed.data;

  // ── Concurrency-safe reservation ────────────────────────────────────────
  //
  // We use a SELECT ... FOR UPDATE inside a transaction.
  //
  // When two requests race for the last unit:
  //   - Request A acquires the row lock and proceeds.
  //   - Request B blocks at the SELECT until A commits.
  //   - After A commits, B re-reads the (now-updated) row,
  //     finds 0 available, and returns 409.
  //
  // This is correct under PostgreSQL's default READ COMMITTED isolation.
  // FOR UPDATE ensures B sees A's committed write before making its decision.
  //
  let reservation;
  try {
    reservation = await prisma.$transaction(async (tx) => {
      // Lock the StockLevel row for this product+warehouse
      const rows = await tx.$queryRaw<
        Array<{ id: string; total: number; reserved: number }>
      >`
        SELECT id, total, reserved
        FROM "StockLevel"
        WHERE "productId" = ${productId}
          AND "warehouseId" = ${warehouseId}
        FOR UPDATE
      `;

      if (rows.length === 0) {
        throw Object.assign(new Error("Stock level not found"), { code: "NOT_FOUND" });
      }

      const stock = rows[0];
      const available = stock.total - stock.reserved;

      if (available < quantity) {
        throw Object.assign(new Error("Insufficient stock"), { code: "INSUFFICIENT_STOCK" });
      }

      // Decrement available by incrementing reserved
      await tx.$executeRaw`
        UPDATE "StockLevel"
        SET reserved = reserved + ${quantity},
            "updatedAt" = NOW()
        WHERE id = ${stock.id}
      `;

      // Create the reservation record
      return tx.reservation.create({
        data: {
          productId,
          warehouseId,
          quantity,
          status: "PENDING",
          expiresAt: addMinutes(new Date(), TTL),
          idempotencyKey: idempotencyKey ?? undefined,
        },
        include: {
          product: true,
          warehouse: true,
        },
      });
    });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    if (e?.code === "INSUFFICIENT_STOCK") {
      return NextResponse.json({ error: "Not enough stock available" }, { status: 409 });
    }
    if (e?.code === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Product or warehouse not found" },
        { status: 404 }
      );
    }
    // Prisma unique constraint violation on idempotencyKey — concurrent duplicate
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json(
        { error: "Duplicate request — use the same Idempotency-Key to retrieve the original response" },
        { status: 409 }
      );
    }
    console.error("[POST /api/reservations]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const dto: ReservationDto = {
    id: reservation.id,
    productId: reservation.productId,
    productName: reservation.product.name,
    productSku: reservation.product.sku,
    warehouseId: reservation.warehouseId,
    warehouseName: reservation.warehouse.name,
    quantity: reservation.quantity,
    status: reservation.status,
    expiresAt: reservation.expiresAt.toISOString(),
    createdAt: reservation.createdAt.toISOString(),
  };

  // Cache for idempotency
  if (idempotencyKey && redis) {
    await redis.set(
      `idem:reserve:${idempotencyKey}`,
      { status: 201, body: dto },
      { ex: IDEMPOTENCY_TTL_SECONDS }
    );
  }

  return NextResponse.json(dto, { status: 201 });
}
