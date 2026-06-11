import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const SAFE_USER = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} as const;

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  username: z.string().trim().min(3).optional(),
  email: z.string().trim().email("El correo no es válido").optional(),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres").optional(),
  role: z.enum(["ADMIN", "USER"]).optional(),
  active: z.boolean().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { id } = await params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { password, ...rest } = parsed.data;

  if (id === session.user.id && (rest.active === false || rest.role === "USER")) {
    return NextResponse.json(
      { error: "No puedes desactivarte ni quitarte el rol de administrador a ti mismo" },
      { status: 400 }
    );
  }

  if (rest.username || rest.email) {
    const exists = await prisma.user.findFirst({
      where: {
        NOT: { id },
        OR: [
          ...(rest.username ? [{ username: rest.username }] : []),
          ...(rest.email ? [{ email: rest.email }] : []),
        ],
      },
    });
    if (exists) {
      return NextResponse.json({ error: "Ya existe otro usuario con ese nombre de usuario o correo" }, { status: 400 });
    }
  }

  const usuario = await prisma.user.update({
    where: { id },
    data: { ...rest, ...(password && { password: await bcrypt.hash(password, 10) }) },
    select: SAFE_USER,
  });

  return NextResponse.json(usuario);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { id } = await params;
  if (id === session.user.id) {
    return NextResponse.json({ error: "No puedes eliminar tu propia cuenta" }, { status: 400 });
  }

  const [ventas, movimientos, caja] = await Promise.all([
    prisma.sale.count({ where: { userId: id } }),
    prisma.inventoryMovement.count({ where: { userId: id } }),
    prisma.cashFlow.count({ where: { userId: id } }),
  ]);

  if (ventas > 0 || movimientos > 0 || caja > 0) {
    // Tiene historial: se desactiva para conservar los registros
    await prisma.user.update({ where: { id }, data: { active: false } });
    return NextResponse.json({
      message: "El usuario tiene registros asociados, por lo que fue desactivado en lugar de eliminado.",
      deactivated: true,
    });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ message: "Usuario eliminado correctamente" });
}
