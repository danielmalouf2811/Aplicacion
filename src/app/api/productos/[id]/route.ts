import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

const updateSchema = z.object({
  code: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  unit: z.string().trim().min(1).optional(),
  cost: z.number().min(0).optional(),
  price: z.number().min(0).optional(),
  minStock: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  if (parsed.data.code) {
    const exists = await prisma.product.findFirst({
      where: { code: parsed.data.code, NOT: { id } },
    });
    if (exists) {
      return NextResponse.json({ error: "Ya existe otro producto con ese código" }, { status: 400 });
    }
  }

  const producto = await prisma.product.update({ where: { id }, data: parsed.data });
  return NextResponse.json(producto);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const [movimientos, ventas] = await Promise.all([
    prisma.inventoryMovement.count({ where: { productId: id } }),
    prisma.saleItem.count({ where: { productId: id } }),
  ]);

  if (movimientos > 0 || ventas > 0) {
    // Tiene historial: se desactiva en lugar de eliminar para no perder registros
    await prisma.product.update({ where: { id }, data: { active: false } });
    return NextResponse.json({
      message: "El producto tiene historial de movimientos o ventas, por lo que fue desactivado en lugar de eliminado.",
      deactivated: true,
    });
  }

  await prisma.product.delete({ where: { id } });
  return NextResponse.json({ message: "Producto eliminado correctamente" });
}
