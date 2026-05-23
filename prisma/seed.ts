// prisma/seed.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Clear existing data
  await prisma.reservation.deleteMany();
  await prisma.stockLevel.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  // Warehouses
  const [london, berlin, dubai] = await Promise.all([
    prisma.warehouse.create({
      data: { name: "London Central", location: "London, UK" },
    }),
    prisma.warehouse.create({
      data: { name: "Berlin Hub", location: "Berlin, DE" },
    }),
    prisma.warehouse.create({
      data: { name: "Dubai Fulfilment", location: "Dubai, UAE" },
    }),
  ]);

  // Products
 const products = await Promise.all([
    prisma.product.create({
      data: {
        name: "Merino Wool Crew Neck",
        sku: "MWC-001",
        description: "100% merino wool, mid-weight, unisex sizing",
        imageUrl: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400&q=80",
        price: 89.99,
      },
    }),
    prisma.product.create({
      data: {
        name: "Canvas Tote Bag",
        sku: "CTB-002",
        description: "Heavy-duty waxed canvas, brass hardware",
        imageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=400&q=80",
        price: 45.00,
      },
    }),
    prisma.product.create({
      data: {
        name: "Ceramic Pour-Over Dripper",
        sku: "CPD-003",
        description: "Single-cup, matte black ceramic",
        imageUrl: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&q=80",
        price: 34.50,
      },
    }),
    prisma.product.create({
      data: {
        name: "Leather Card Wallet",
        sku: "LCW-004",
        description: "Full-grain leather, 4-card capacity",
        imageUrl: "https://images.unsplash.com/photo-1591561954557-26941169b49e?w=400&q=80",
        price: 59.00,
      },
    }),
  ]);
  // Stock levels — deliberately sparse to make the demo interesting
  const stockData = [
    // Merino Wool
    { productId: products[0].id, warehouseId: london.id, total: 12, reserved: 0 },
    { productId: products[0].id, warehouseId: berlin.id, total: 1, reserved: 0 }, // ← tight
    { productId: products[0].id, warehouseId: dubai.id, total: 8, reserved: 0 },
    // Canvas Tote
    { productId: products[1].id, warehouseId: london.id, total: 25, reserved: 0 },
    { productId: products[1].id, warehouseId: berlin.id, total: 0, reserved: 0 }, // ← out of stock
    { productId: products[1].id, warehouseId: dubai.id, total: 7, reserved: 0 },
    // Ceramic Dripper
    { productId: products[2].id, warehouseId: london.id, total: 1, reserved: 0 }, // ← tight
    { productId: products[2].id, warehouseId: berlin.id, total: 5, reserved: 0 },
    { productId: products[2].id, warehouseId: dubai.id, total: 3, reserved: 0 },
    // Leather Wallet
    { productId: products[3].id, warehouseId: london.id, total: 40, reserved: 0 },
    { productId: products[3].id, warehouseId: berlin.id, total: 15, reserved: 0 },
    { productId: products[3].id, warehouseId: dubai.id, total: 1, reserved: 0 }, // ← tight
  ];

  await prisma.stockLevel.createMany({ data: stockData });

  console.log(
    `✅ Seeded ${products.length} products across 3 warehouses`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
