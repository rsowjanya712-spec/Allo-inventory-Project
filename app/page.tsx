// app/page.tsx
import { prisma } from "@/lib/prisma";
import ProductCard from "@/components/ProductCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const products = await prisma.product.findMany({
    include: {
      stockLevels: {
        include: { warehouse: true },
        orderBy: { warehouse: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  });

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
          <span style={{
            fontSize: 12, color: "var(--text-3)",
            borderLeft: "1px solid var(--border)",
            paddingLeft: 10, marginLeft: 2,
          }}>
            inventory
          </span>
        </div>
        <span style={{ fontSize: 13, color: "var(--text-3)" }}>
          {products.length} products
        </span>
      </header>

      {/* Content */}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{ marginBottom: 32 }}>
          <h1 style={{
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            marginBottom: 6,
          }}>
            Products
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 14 }}>
            Reserve units across warehouses. Holds expire after 10 minutes.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 20 }}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </main>
  );
}
