"use client";
// components/ProductCard.tsx

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Product, StockLevel, Warehouse } from "@prisma/client";

type ProductWithStock = Product & {
  stockLevels: (StockLevel & { warehouse: Warehouse })[];
  price?: number;
};

export default function ProductCard({ product }: { product: ProductWithStock }) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reserve(warehouseId: string) {
    setLoading(warehouseId);
    setError(null);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, warehouseId, quantity: 1 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(res.status === 409 ? "No stock available — someone just reserved the last unit." : data.error ?? "Something went wrong");
        return;
      }
      router.push(`/reservations/${data.id}`);
    } catch {
      setError("Network error — please try again");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div style={{
      background: "#111111",
      border: "1px solid #2a2a2a",
      borderRadius: 12,
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      transition: "transform 0.2s, box-shadow 0.2s",
    }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 8px 32px rgba(0,255,170,0.08)";
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
      }}
    >
      {/* Image */}
      <div style={{ width: "100%", height: 140, overflow: "hidden", position: "relative" }}>
        {(product as any).imageUrl ? (
          <img
            src={(product as any).imageUrl}
            alt={product.name}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }}
          />
        ) : (
          <div style={{ width: "100%", height: "100%", background: "#1a1a1a", display: "flex", alignItems: "center", justifyContent: "center", color: "#444", fontSize: 12 }}>
            No image
          </div>
        )}
        {/* SKU badge over image */}
        <div style={{
          position: "absolute", top: 8, right: 8,
          background: "rgba(0,0,0,0.7)",
          backdropFilter: "blur(4px)",
          border: "1px solid #333",
          borderRadius: 4,
          padding: "2px 7px",
          fontSize: 10,
          fontFamily: "monospace",
          color: "#00ffaa",
          letterSpacing: "0.05em",
        }}>
          {product.sku}
        </div>
      </div>

      {/* Info */}
      <div style={{ padding: "12px 14px 10px", borderBottom: "1px solid #1e1e1e" }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: "#ffffff", marginBottom: 4, letterSpacing: "-0.01em" }}>
          {product.name}
        </h2>
        {(product as any).price != null && (
          <p style={{ fontSize: 18, fontWeight: 700, color: "#00ffaa", marginBottom: 4 }}>
            ${(product as any).price.toFixed(2)}
          </p>
        )}
        {product.description && (
          <p style={{ fontSize: 11, color: "#666", lineHeight: 1.4 }}>
            {product.description}
          </p>
        )}
        {error && (
          <div style={{ marginTop: 8, padding: "6px 10px", background: "#2a1010", border: "1px solid #ff4444", borderRadius: 6, fontSize: 11, color: "#ff6666" }}>
            {error}
          </div>
        )}
      </div>

      {/* Stock Table */}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#0a0a0a" }}>
            {["Warehouse", "Avail.", "Res.", "Total", ""].map((h) => (
              <th key={h} style={{
                padding: "6px 10px",
                fontSize: 9,
                fontWeight: 600,
                color: "#444",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                textAlign: h === "" ? "right" : "left",
                borderBottom: "1px solid #1e1e1e",
              }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {product.stockLevels.map((sl, i) => {
            const available = sl.total - sl.reserved;
            const isLast = i === product.stockLevels.length - 1;
            return (
              <tr key={sl.id} style={{ borderBottom: isLast ? "none" : "1px solid #1a1a1a" }}>
                <td style={{ padding: "7px 10px" }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "#ccc" }}>{sl.warehouse.name}</div>
                  <div style={{ fontSize: 9, color: "#444" }}>{sl.warehouse.location}</div>
                </td>
                <td style={{ padding: "7px 10px" }}>
                  <StockBadge available={available} />
                </td>
              <td style={{ padding: "7px 10px" }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#ff6b6b", background: "#2a1010", padding: "2px 8px", borderRadius: 4, border: "1px solid #ff6b6b33" }}>{sl.reserved}</span>
                </td>
                <td style={{ padding: "7px 10px" }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#6b9fff", background: "#10152a", padding: "2px 8px", borderRadius: 4, border: "1px solid #6b9fff33" }}>{sl.total}</span>
                </td>
                <td style={{ padding: "7px 10px", textAlign: "right" }}>
                  <button
                    onClick={() => reserve(sl.warehouseId)}
                    disabled={available === 0 || loading !== null}
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "4px 10px",
                      borderRadius: 5,
                      border: "none",
                      cursor: available === 0 ? "not-allowed" : loading === sl.warehouseId ? "wait" : "pointer",
                      transition: "all 0.15s",
                      letterSpacing: "0.03em",
                      ...(available === 0
                        ? { background: "#1a1a1a", color: "#333" }
                        : loading === sl.warehouseId
                        ? { background: "#1a3a2a", color: "#00ffaa" }
                        : { background: "#00ffaa", color: "#000000" }),
                    }}
                  >
                    {loading === sl.warehouseId ? "Reserving…" : available === 0 ? "Out of stock" : "Reserve"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function StockBadge({ available }: { available: number }) {
  if (available === 0) return <span style={{ fontSize: 10, fontWeight: 600, color: "#ff4444", background: "#2a1010", padding: "2px 7px", borderRadius: 100, border: "1px solid #ff444433" }}>Out of stock</span>;
  if (available <= 2) return <span style={{ fontSize: 10, fontWeight: 600, color: "#ffaa00", background: "#2a1e00", padding: "2px 7px", borderRadius: 100, border: "1px solid #ffaa0033" }}>{available} left</span>;
  return <span style={{ fontSize: 10, fontWeight: 600, color: "#00ffaa", background: "#002a1a", padding: "2px 7px", borderRadius: 100, border: "1px solid #00ffaa33" }}>{available}</span>;
}