// app/api/warehouses/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { WarehouseDto } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const warehouses = await prisma.warehouse.findMany({
      orderBy: { name: "asc" },
    });

    const dtos: WarehouseDto[] = warehouses.map((w) => ({
      id: w.id,
      name: w.name,
      location: w.location,
    }));

    return NextResponse.json(dtos);
  } catch (err) {
    console.error("[GET /api/warehouses]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
