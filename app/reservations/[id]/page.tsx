// app/reservations/[id]/page.tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ReservationClient from "@/components/ReservationClient";

export const dynamic = "force-dynamic";

interface Props {
  params: { id: string };
}

export default async function ReservationPage({ params }: Props) {
  const reservation = await prisma.reservation.findUnique({
    where: { id: params.id },
    include: { product: true, warehouse: true },
  });

  if (!reservation) notFound();

  // Lazy expiry check on page load
  const isExpiredOnLoad =
    reservation.status === "PENDING" && new Date() > reservation.expiresAt;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Header */}
      <header style={{
        borderBottom: "1px solid var(--border)",
        background: "var(--surface)",
        padding: "0 40px",
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <a href="/" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 24, height: 24,
              background: "var(--accent)",
              borderRadius: 6,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="1" y="1" width="5" height="5" rx="1" fill="white"/>
                <rect x="8" y="1" width="5" height="5" rx="1" fill="white"/>
                <rect x="1" y="8" width="5" height="5" rx="1" fill="white"/>
                <rect x="8" y="8" width="5" height="5" rx="1" fill="white" opacity="0.5"/>
              </svg>
            </div>
            <span style={{ fontWeight: 600, fontSize: 15, letterSpacing: "-0.01em" }}>
              allo
            </span>
          </a>
          <span style={{
            fontSize: 12, color: "var(--text-3)",
            borderLeft: "1px solid var(--border)",
            paddingLeft: 10, marginLeft: 2,
          }}>
            checkout
          </span>
        </div>
        <a href="/" style={{ fontSize: 13, color: "var(--text-2)" }}>
          ← Back to products
        </a>
      </header>

      <div style={{ maxWidth: 560, margin: "0 auto", padding: "48px 24px" }}>
        <ReservationClient
          reservation={{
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
          }}
          initiallyExpired={isExpiredOnLoad}
        />
      </div>
    </main>
  );
}
