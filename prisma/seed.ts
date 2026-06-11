import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash("admin123", 10);
  const admin = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      name: "Administrador",
      username: "admin",
      email: "admin@negocio.com",
      password: adminPassword,
      role: "ADMIN",
    },
  });

  const vendedorPassword = await bcrypt.hash("vendedor123", 10);
  const vendedor = await prisma.user.upsert({
    where: { username: "vendedor" },
    update: {},
    create: {
      name: "Vendedor de Prueba",
      username: "vendedor",
      email: "vendedor@negocio.com",
      password: vendedorPassword,
      role: "USER",
    },
  });

  if (await prisma.product.count() > 0) {
    console.log("La base de datos ya tiene datos. Seed omitido.");
    return;
  }

  const productosData = [
    { code: "P001", name: "Arroz 1kg", category: "Alimentos", unit: "unidad", quantity: 50, cost: 1200, price: 1800, minStock: 10 },
    { code: "P002", name: "Aceite vegetal 1L", category: "Alimentos", unit: "unidad", quantity: 30, cost: 3500, price: 4800, minStock: 8 },
    { code: "P003", name: "Azúcar 1kg", category: "Alimentos", unit: "unidad", quantity: 40, cost: 1500, price: 2200, minStock: 10 },
    { code: "P004", name: "Jabón de baño", category: "Aseo", unit: "unidad", quantity: 60, cost: 800, price: 1300, minStock: 15 },
    { code: "P005", name: "Detergente 500g", category: "Aseo", unit: "unidad", quantity: 25, cost: 2800, price: 3900, minStock: 8 },
    { code: "P006", name: "Gaseosa 1.5L", category: "Bebidas", unit: "unidad", quantity: 35, cost: 2500, price: 3500, minStock: 12 },
    { code: "P007", name: "Agua botella 600ml", category: "Bebidas", unit: "unidad", quantity: 5, cost: 700, price: 1200, minStock: 20 },
    { code: "P008", name: "Papel higiénico x4", category: "Aseo", unit: "paquete", quantity: 18, cost: 4200, price: 5800, minStock: 6 },
  ];

  const productos: Awaited<ReturnType<typeof prisma.product.create>>[] = [];
  for (const p of productosData) {
    const producto = await prisma.product.create({ data: p });
    productos.push(producto);
    await prisma.inventoryMovement.create({
      data: {
        type: "ENTRADA",
        quantity: p.quantity,
        reason: "Inventario inicial",
        productId: producto.id,
        userId: admin.id,
      },
    });
  }

  // Ventas de prueba (descuentan stock y generan ingreso en caja)
  const ventasData = [
    { customer: "Cliente general", items: [{ idx: 0, qty: 2 }, { idx: 5, qty: 3 }], userId: admin.id },
    { customer: "María Gómez", items: [{ idx: 1, qty: 1 }, { idx: 3, qty: 4 }], userId: vendedor.id },
    { customer: "Tienda La Esquina", items: [{ idx: 2, qty: 5 }, { idx: 7, qty: 2 }], userId: admin.id },
  ];

  for (const v of ventasData) {
    const items = v.items.map((i) => {
      const prod = productos[i.idx];
      return { productId: prod.id, quantity: i.qty, unitPrice: prod.price, subtotal: prod.price * i.qty, name: prod.name };
    });
    const total = items.reduce((s, i) => s + i.subtotal, 0);

    const sale = await prisma.sale.create({
      data: {
        customer: v.customer,
        subtotal: total,
        total,
        userId: v.userId,
        items: {
          create: items.map(({ productId, quantity, unitPrice, subtotal }) => ({ productId, quantity, unitPrice, subtotal })),
        },
      },
    });

    for (const item of items) {
      await prisma.product.update({
        where: { id: item.productId },
        data: { quantity: { decrement: item.quantity } },
      });
      await prisma.inventoryMovement.create({
        data: {
          type: "SALIDA",
          quantity: item.quantity,
          reason: `Venta #${sale.number}`,
          productId: item.productId,
          userId: v.userId,
          saleId: sale.id,
        },
      });
    }

    await prisma.cashFlow.create({
      data: {
        type: "INGRESO",
        category: "Ventas",
        description: `Venta #${sale.number} - ${v.customer}`,
        amount: total,
        userId: v.userId,
        saleId: sale.id,
      },
    });
  }

  // Movimientos de caja manuales de prueba
  await prisma.cashFlow.createMany({
    data: [
      { type: "INGRESO", category: "Otros ingresos", description: "Aporte inicial de caja", amount: 500000, userId: admin.id },
      { type: "EGRESO", category: "Servicios", description: "Pago de energía eléctrica", amount: 85000, userId: admin.id },
      { type: "EGRESO", category: "Compras", description: "Compra de mercancía a proveedor", amount: 150000, userId: admin.id },
      { type: "EGRESO", category: "Arriendo", description: "Arriendo del local", amount: 120000, userId: admin.id },
    ],
  });

  console.log("Seed completado: usuario admin (admin/admin123), 8 productos, 3 ventas y movimientos de caja.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
