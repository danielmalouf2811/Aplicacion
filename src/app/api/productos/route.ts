import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

const productSchema = z.object({
  code: z.string().trim().min(1, "El código es obligatorio"),
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  category: z.string().trim().min(1, "La categoría es obligatoria"),
  unit: z.string().trim().min(1, "La unidad de medida es obligatoria"),
  quantity: z.number().int().min(0, "La cantidad no puede ser negativa"),
  cost: z.number().min(0, "El costo no puede ser negativo"),
  price: z.number().min(0, "El precio no puede ser negativo"),
  minStock: z.number().int().min(0, "El stock mínimo no puede ser negativo"),
  active: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const q = searchParams.get("q");
  const categoria = searchParams.get("categoria");
  const estado = searchParams.get("estado");

  const productos = await prisma.product.findMany({
    where: {
      ...(q && {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { code: { contains: q, mode: "insensitive" } },
        ],
      }),
      ...(categoria && { category: categoria }),
      ...(estado === "activo" && { active: true }),
      ...(estado === "inactivo" && { active: false }),
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(productos);
}

export async function POST(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json();
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const exists = await prisma.product.findUnique({ where: { code: parsed.data.code } });
  if (exists) {
    return NextResponse.json({ error: "Ya existe un producto con ese código" }, { status: 400 });
  }

  const producto = await prisma.product.create({ data: parsed.data });

  if (producto.quantity > 0) {
    await prisma.inventoryMovement.create({
      data: {
        type: "ENTRADA",
        quantity: producto.quantity,
        reason: "Inventario inicial",
        productId: producto.id,
        userId: session.user.id,
      },
    });
  }

  return NextResponse.json(producto, { status: 201 });
}
