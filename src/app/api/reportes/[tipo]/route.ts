import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, requireAdmin } from "@/lib/auth";
import { buildWorkbook, excelResponse, type SheetDef } from "@/lib/excel";
import { formatDate, formatDateTime, dateRange } from "@/lib/utils";

type Filtros = {
  fecha?: { gte?: Date; lte?: Date };
  categoria?: string | null;
  tipo?: string | null;
};

async function sheetInventario(f: Filtros): Promise<SheetDef> {
  const productos = await prisma.product.findMany({
    where: { ...(f.categoria && { category: f.categoria }) },
    orderBy: { name: "asc" },
  });
  const rows: (string | number)[][] = [
    ["Código", "Nombre", "Categoría", "Unidad", "Cantidad", "Costo unitario", "Precio de venta", "Stock mínimo", "Valor inventario (costo)", "Estado", "Creado", "Actualizado"],
    ...productos.map((p) => [
      p.code, p.name, p.category, p.unit, p.quantity, p.cost, p.price, p.minStock,
      p.quantity * p.cost, p.active ? "Activo" : "Inactivo", formatDate(p.createdAt), formatDate(p.updatedAt),
    ]),
    ["TOTALES", "", "", "", productos.reduce((s, p) => s + p.quantity, 0), "", "", "", productos.reduce((s, p) => s + p.quantity * p.cost, 0), "", "", ""],
  ];
  return { name: "Inventario", rows, widths: [10, 28, 16, 10, 10, 14, 14, 12, 20, 10, 12, 12] };
}

async function sheetMovimientos(f: Filtros): Promise<SheetDef> {
  const movimientos = await prisma.inventoryMovement.findMany({
    where: {
      ...(f.fecha && { date: f.fecha }),
      ...((f.tipo === "ENTRADA" || f.tipo === "SALIDA") && { type: f.tipo }),
    },
    include: { product: true, user: { select: { name: true } } },
    orderBy: { date: "desc" },
  });
  const rows: (string | number)[][] = [
    ["Fecha", "Tipo", "Código", "Producto", "Cantidad", "Motivo", "Usuario"],
    ...movimientos.map((m) => [
      formatDateTime(m.date), m.type, m.product.code, m.product.name, m.quantity, m.reason, m.user.name,
    ]),
  ];
  return { name: "Movimientos inventario", rows, widths: [18, 10, 10, 28, 10, 28, 20] };
}

async function sheetVentas(f: Filtros): Promise<SheetDef> {
  const ventas = await prisma.sale.findMany({
    where: { ...(f.fecha && { date: f.fecha }) },
    include: { items: { include: { product: true } }, user: { select: { name: true } } },
    orderBy: { date: "desc" },
  });
  const rows: (string | number)[][] = [
    ["N° Venta", "Fecha", "Cliente", "Producto", "Cantidad", "Precio unitario", "Subtotal", "Total venta", "Usuario"],
  ];
  for (const v of ventas) {
    v.items.forEach((item, i) => {
      rows.push([
        `#${v.number}`, formatDateTime(v.date), v.customer, item.product.name, item.quantity,
        item.unitPrice, item.subtotal, i === 0 ? v.total : "", v.user.name,
      ]);
    });
  }
  rows.push(["TOTAL", "", "", "", "", "", "", ventas.reduce((s, v) => s + v.total, 0), ""]);
  return { name: "Ventas", rows, widths: [10, 18, 22, 28, 10, 14, 14, 14, 20] };
}

async function sheetCaja(f: Filtros): Promise<SheetDef> {
  const movimientos = await prisma.cashFlow.findMany({
    where: {
      ...(f.fecha && { date: f.fecha }),
      ...((f.tipo === "INGRESO" || f.tipo === "EGRESO") && { type: f.tipo }),
      ...(f.categoria && { category: f.categoria }),
    },
    include: { user: { select: { name: true } }, sale: { select: { number: true } } },
    orderBy: { date: "desc" },
  });
  const ingresos = movimientos.filter((m) => m.type === "INGRESO").reduce((s, m) => s + m.amount, 0);
  const egresos = movimientos.filter((m) => m.type === "EGRESO").reduce((s, m) => s + m.amount, 0);
  const rows: (string | number)[][] = [
    ["Fecha", "Tipo", "Categoría", "Descripción", "Monto", "Venta relacionada", "Usuario"],
    ...movimientos.map((m) => [
      formatDateTime(m.date), m.type, m.category, m.description, m.amount,
      m.sale ? `#${m.sale.number}` : "", m.user.name,
    ]),
    ["TOTAL INGRESOS", "", "", "", ingresos, "", ""],
    ["TOTAL EGRESOS", "", "", "", egresos, "", ""],
    ["SALDO", "", "", "", ingresos - egresos, "", ""],
  ];
  return { name: "Flujo de caja", rows, widths: [18, 10, 16, 34, 14, 16, 20] };
}

async function sheetUsuarios(): Promise<SheetDef> {
  const usuarios = await prisma.user.findMany({
    select: { name: true, username: true, email: true, role: true, active: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  const rows: (string | number)[][] = [
    ["Nombre", "Usuario", "Correo", "Rol", "Estado", "Fecha de creación"],
    ...usuarios.map((u) => [
      u.name, u.username, u.email, u.role === "ADMIN" ? "Administrador" : "Usuario",
      u.active ? "Activo" : "Inactivo", formatDate(u.createdAt),
    ]),
  ];
  return { name: "Usuarios", rows, widths: [24, 14, 28, 14, 10, 16] };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ tipo: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { tipo } = await params;
  const { searchParams } = req.nextUrl;
  const filtros: Filtros = {
    fecha: dateRange(searchParams.get("desde"), searchParams.get("hasta")),
    categoria: searchParams.get("categoria"),
    tipo: searchParams.get("tipo"),
  };

  const hoy = new Date().toISOString().slice(0, 10);

  try {
    switch (tipo) {
      case "inventario":
        return excelResponse(buildWorkbook([await sheetInventario(filtros)]), `inventario_${hoy}.xlsx`);
      case "movimientos":
        return excelResponse(buildWorkbook([await sheetMovimientos(filtros)]), `movimientos_inventario_${hoy}.xlsx`);
      case "ventas":
        return excelResponse(buildWorkbook([await sheetVentas(filtros)]), `ventas_${hoy}.xlsx`);
      case "caja":
        return excelResponse(buildWorkbook([await sheetCaja(filtros)]), `flujo_de_caja_${hoy}.xlsx`);
      case "usuarios": {
        const admin = await requireAdmin();
        if (!admin) return NextResponse.json({ error: "Solo los administradores pueden descargar este reporte" }, { status: 403 });
        return excelResponse(buildWorkbook([await sheetUsuarios()]), `usuarios_${hoy}.xlsx`);
      }
      case "general": {
        const sheets = [
          await sheetInventario(filtros),
          await sheetMovimientos(filtros),
          await sheetVentas(filtros),
          await sheetCaja(filtros),
        ];
        if (session.user.role === "ADMIN") sheets.push(await sheetUsuarios());
        return excelResponse(buildWorkbook(sheets), `reporte_general_${hoy}.xlsx`);
      }
      default:
        return NextResponse.json({ error: "Tipo de reporte no válido" }, { status: 404 });
    }
  } catch {
    return NextResponse.json({ error: "Error al generar el reporte" }, { status: 500 });
  }
}
