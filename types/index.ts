// types/index.ts
import { z } from "zod";

// ── Zod schemas ──────────────────────────────────────────────────────────────

export const ReserveSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  quantity: z.number().int().positive().max(100),
});

export type ReserveInput = z.infer<typeof ReserveSchema>;

// ── API response shapes ───────────────────────────────────────────────────────

export interface StockLevelDto {
  warehouseId: string;
  warehouseName: string;
  warehouseLocation: string;
  total: number;
  reserved: number;
  available: number;
}

export interface ProductDto {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  stockLevels: StockLevelDto[];
}

export interface WarehouseDto {
  id: string;
  name: string;
  location: string;
}

export interface ReservationDto {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  warehouseId: string;
  warehouseName: string;
  quantity: number;
  status: "PENDING" | "CONFIRMED" | "RELEASED";
  expiresAt: string; // ISO string
  createdAt: string;
}

export interface ApiError {
  error: string;
  code?: string;
}
