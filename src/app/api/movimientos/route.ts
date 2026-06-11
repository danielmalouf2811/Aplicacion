import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { dateRange } from "@/lib/utils";

const movementSchema = z.object({
  productId: z.string().min(1, "Debes seleccionar un producto"),
  type: z.enum(["ENTRADA", "SALIDA"]),
  quantity: z.number().int().positive("La cantidad debe ser mayor que cero"),
  reason: z.string().trim().min(1, "El motivo es obligatorio"),
});

export async function GET(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const productId = searchParams.get("productId");
  const tipo = searchParams.get("tipo");
  const fecha = dateRange(searchParams.get("desde"), searchParams.get("hasta"));

  const movimientos = await prisma.inventoryMovement.findMany({
    where: {
      ...(productId && { productId }),
      ...(tipo && (tipo === "ENTRADA" || tipo === "SALIDA") && { type: tipo }),
      ...(fecha && { date: fecha }),
    },
    include: {
      product: { select: { code: true, name: true, unit: true } },
      user: { select: { name: true } },
    },
    orderBy: { date: "desc" },
    take: 200,
  });

  return NextResponse.json(movimientos);
}

export async function POST(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json();
  const parsed = movementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { productId, type, quantity, reason } = parsed.data;

  try {
    const movimiento = await prisma.$transaction(async (tx) => {
      const producto = await tx.product.findUnique({ where: { id: productId } });
      if (!producto) throw new Error("El producto no existe");
      if (type === "SALIDA" && producto.quantity < quantity) {
        throw new Error(
          `Stock insuficiente: solo hay ${producto.quantity} ${producto.unit}(s) disponibles de "${producto.name}"`
        );
      }

      await tx.product.update({
        where: { id: productId },
        data: {
          quantity: type === "ENTRADA" ? { increment: quantity } : { decrement: quantity },
        },
      });

      return tx.inventoryMovement.create({
        data: { productId, type, quantity, reason, userId: session.user.id },
        include: {
          product: { select: { code: true, name: true, unit: true } },
          user: { select: { name: true } },
        },
      });
    });

    return NextResponse.json(movimiento, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error al registrar el movimiento";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
