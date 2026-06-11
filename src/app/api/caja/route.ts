import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { dateRange } from "@/lib/utils";

const cashFlowSchema = z.object({
  type: z.enum(["INGRESO", "EGRESO"]),
  category: z.string().trim().min(1, "La categoría es obligatoria"),
  description: z.string().trim().min(1, "La descripción es obligatoria"),
  amount: z.number().positive("El monto debe ser mayor que cero"),
});

export async function GET(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const tipo = searchParams.get("tipo");
  const categoria = searchParams.get("categoria");
  const fecha = dateRange(searchParams.get("desde"), searchParams.get("hasta"));

  const where = {
    ...(tipo && (tipo === "INGRESO" || tipo === "EGRESO") && { type: tipo as "INGRESO" | "EGRESO" }),
    ...(categoria && { category: categoria }),
    ...(fecha && { date: fecha }),
  };

  const [movimientos, ingresos, egresos] = await Promise.all([
    prisma.cashFlow.findMany({
      where,
      include: { user: { select: { name: true } }, sale: { select: { number: true } } },
      orderBy: { date: "desc" },
      take: 300,
    }),
    prisma.cashFlow.aggregate({ where: { ...where, type: "INGRESO" }, _sum: { amount: true } }),
    prisma.cashFlow.aggregate({ where: { ...where, type: "EGRESO" }, _sum: { amount: true } }),
  ]);

  const totalIngresos = ingresos._sum.amount ?? 0;
  const totalEgresos = egresos._sum.amount ?? 0;

  return NextResponse.json({
    movimientos,
    totalIngresos,
    totalEgresos,
    saldo: totalIngresos - totalEgresos,
  });
}

export async function POST(req: NextRequest) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json();
  const parsed = cashFlowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const movimiento = await prisma.cashFlow.create({
    data: { ...parsed.data, userId: session.user.id },
    include: { user: { select: { name: true } }, sale: { select: { number: true } } },
  });

  return NextResponse.json(movimiento, { status: 201 });
}
