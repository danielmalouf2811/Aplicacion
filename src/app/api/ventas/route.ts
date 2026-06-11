import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { dateRange } from "@/lib/utils";

const saleSchema = z.object({
  customer: z.string().trim().min(1).default("Cliente general"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive("La cantidad debe ser mayor que cero"),
      })
    )
    .min(1, "La venta debe tener al menos un producto"),
});

export async function GET(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const cliente = searchParams.get("cliente");
  const producto = searchParams.get("producto");
  const fecha = dateRange(searchParams.get("desde"), searchParams.get("hasta"));

  const ventas = await prisma.sale.findMany({
    where: {
      ...(cliente && { customer: { contains: cliente, mode: "insensitive" } }),
      ...(producto && {
        items: { some: { product: { name: { contains: producto, mode: "insensitive" } } } },
      }),
      ...(fecha && { date: fecha }),
    },
    include: {
      items: { include: { product: { select: { code: true, name: true, unit: true } } } },
      user: { select: { name: true } },
    },
    orderBy: { date: "desc" },
    take: 200,
  });

  return NextResponse.json(ventas);
}

export async function POST(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json();
  const parsed = saleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { customer, items } = parsed.data;

  // Unifica cantidades si el mismo producto viene repetido
  const cantidades = new Map<string, number>();
  for (const item of items) {
    cantidades.set(item.productId, (cantidades.get(item.productId) ?? 0) + item.quantity);
  }

  try {
    const venta = await prisma.$transaction(async (tx) => {
      const productos = await tx.product.findMany({
        where: { id: { in: [...cantidades.keys()] } },
      });
      if (productos.length !== cantidades.size) {
        throw new Error("Uno de los productos seleccionados no existe");
      }

      const detalle = productos.map((p) => {
        const qty = cantidades.get(p.id)!;
        if (!p.active) throw new Error(`El producto "${p.name}" está inactivo`);
        if (p.quantity < qty) {
          throw new Error(
            `Stock insuficiente de "${p.name}": disponible ${p.quantity}, solicitado ${qty}`
          );
        }
        return { productId: p.id, quantity: qty, unitPrice: p.price, subtotal: p.price * qty };
      });

      const total = detalle.reduce((s, d) => s + d.subtotal, 0);

      const sale = await tx.sale.create({
        data: {
          customer,
          subtotal: total,
          total,
          userId: session.user.id,
          items: { create: detalle },
        },
      });

      for (const d of detalle) {
        await tx.product.update({
          where: { id: d.productId },
          data: { quantity: { decrement: d.quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            type: "SALIDA",
            quantity: d.quantity,
            reason: `Venta #${sale.number}`,
            productId: d.productId,
            userId: session.user.id,
            saleId: sale.id,
          },
        });
      }

      await tx.cashFlow.create({
        data: {
          type: "INGRESO",
          category: "Ventas",
          description: `Venta #${sale.number} - ${customer}`,
          amount: total,
          userId: session.user.id,
          saleId: sale.id,
        },
      });

      return tx.sale.findUniqueOrThrow({
        where: { id: sale.id },
        include: {
          items: { include: { product: { select: { code: true, name: true, unit: true } } } },
          user: { select: { name: true } },
        },
      });
    });

    return NextResponse.json(venta, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error al registrar la venta";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
