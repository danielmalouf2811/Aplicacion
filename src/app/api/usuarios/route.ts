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

const userSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  username: z.string().trim().min(3, "El usuario debe tener al menos 3 caracteres"),
  email: z.string().trim().email("El correo no es válido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  role: z.enum(["ADMIN", "USER"]),
});

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const usuarios = await prisma.user.findMany({
    select: SAFE_USER,
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(usuarios);
}

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const body = await req.json();
  const parsed = userSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { name, username, email, password, role } = parsed.data;

  const exists = await prisma.user.findFirst({
    where: { OR: [{ username }, { email }] },
  });
  if (exists) {
    return NextResponse.json({ error: "Ya existe un usuario con ese nombre de usuario o correo" }, { status: 400 });
  }

  const usuario = await prisma.user.create({
    data: { name, username, email, role, password: await bcrypt.hash(password, 10) },
    select: SAFE_USER,
  });

  return NextResponse.json(usuario, { status: 201 });
}
