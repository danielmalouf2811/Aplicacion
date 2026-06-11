import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatMoney, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function InicioPage() {
  const ahora = new Date();
  const inicioDia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);

  const [
    ventasDia,
    ventasMes,
    ingresos,
    egresos,
    totalProductos,
    productos,
    ultimasVentas,
    ultimosMovInventario,
    ultimosMovCaja,
  ] = await Promise.all([
    prisma.sale.aggregate({ where: { date: { gte: inicioDia } }, _sum: { total: true }, _count: true }),
    prisma.sale.aggregate({ where: { date: { gte: inicioMes } }, _sum: { total: true }, _count: true }),
    prisma.cashFlow.aggregate({ where: { type: "INGRESO" }, _sum: { amount: true } }),
    prisma.cashFlow.aggregate({ where: { type: "EGRESO" }, _sum: { amount: true } }),
    prisma.product.count({ where: { active: true } }),
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true, quantity: true, minStock: true, unit: true } }),
    prisma.sale.findMany({ take: 5, orderBy: { date: "desc" }, include: { user: { select: { name: true } } } }),
    prisma.inventoryMovement.findMany({ take: 5, orderBy: { date: "desc" }, include: { product: { select: { name: true } } } }),
    prisma.cashFlow.findMany({ take: 5, orderBy: { date: "desc" } }),
  ]);

  const totalIngresos = ingresos._sum.amount ?? 0;
  const totalEgresos = egresos._sum.amount ?? 0;
  const bajoStock = productos.filter((p) => p.quantity <= p.minStock);

  const tarjetas = [
    { titulo: "Ventas de hoy", valor: formatMoney(ventasDia._sum.total ?? 0), detalle: `${ventasDia._count} venta(s)`, color: "bg-blue-50 text-blue-700" },
    { titulo: "Ventas del mes", valor: formatMoney(ventasMes._sum.total ?? 0), detalle: `${ventasMes._count} venta(s)`, color: "bg-indigo-50 text-indigo-700" },
    { titulo: "Ingresos", valor: formatMoney(totalIngresos), detalle: "Total acumulado", color: "bg-green-50 text-green-700" },
    { titulo: "Egresos", valor: formatMoney(totalEgresos), detalle: "Total acumulado", color: "bg-red-50 text-red-700" },
    { titulo: "Saldo de caja", valor: formatMoney(totalIngresos - totalEgresos), detalle: "Ingresos - egresos", color: "bg-emerald-50 text-emerald-700" },
    { titulo: "Productos activos", valor: String(totalProductos), detalle: `${bajoStock.length} con bajo stock`, color: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inicio</h1>
        <p className="text-sm text-gray-500">Resumen general de tu negocio</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tarjetas.map((t) => (
          <div key={t.titulo} className="card">
            <p className="text-sm font-medium text-gray-500">{t.titulo}</p>
            <p className={`mt-2 inline-block rounded-lg px-2 py-1 text-xl font-bold ${t.color}`}>{t.valor}</p>
            <p className="mt-1 text-xs text-gray-400">{t.detalle}</p>
          </div>
        ))}
      </div>

      {bajoStock.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="font-semibold text-amber-800">⚠️ Productos con bajo stock</p>
          <ul className="mt-2 space-y-1 text-sm text-amber-700">
            {bajoStock.slice(0, 6).map((p) => (
              <li key={p.id}>
                {p.name}: quedan <strong>{p.quantity}</strong> {p.unit}(s) (mínimo {p.minStock})
              </li>
            ))}
          </ul>
          <Link href="/inventario" className="mt-2 inline-block text-sm font-semibold text-amber-800 underline">
            Ir al inventario →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-900">Últimas ventas</h2>
          {ultimasVentas.length === 0 && <p className="text-sm text-gray-400">Sin ventas registradas.</p>}
          <ul className="space-y-2 text-sm">
            {ultimasVentas.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-800">#{v.number} · {v.customer}</p>
                  <p className="text-xs text-gray-400">{formatDateTime(v.date)} · {v.user.name}</p>
                </div>
                <span className="font-semibold text-green-700">{formatMoney(v.total)}</span>
              </li>
            ))}
          </ul>
          <Link href="/ventas" className="mt-3 inline-block text-sm font-semibold text-blue-600">Ver todas →</Link>
        </div>

        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-900">Últimos movimientos de inventario</h2>
          {ultimosMovInventario.length === 0 && <p className="text-sm text-gray-400">Sin movimientos.</p>}
          <ul className="space-y-2 text-sm">
            {ultimosMovInventario.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-800">{m.product.name}</p>
                  <p className="text-xs text-gray-400">{formatDateTime(m.date)} · {m.reason}</p>
                </div>
                <span className={m.type === "ENTRADA" ? "badge-green" : "badge-red"}>
                  {m.type === "ENTRADA" ? "+" : "-"}{m.quantity}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/inventario" className="mt-3 inline-block text-sm font-semibold text-blue-600">Ver inventario →</Link>
        </div>

        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-900">Últimos movimientos de caja</h2>
          {ultimosMovCaja.length === 0 && <p className="text-sm text-gray-400">Sin movimientos.</p>}
          <ul className="space-y-2 text-sm">
            {ultimosMovCaja.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-800">{m.description}</p>
                  <p className="text-xs text-gray-400">{formatDateTime(m.date)} · {m.category}</p>
                </div>
                <span className={m.type === "INGRESO" ? "text-sm font-semibold text-green-700" : "text-sm font-semibold text-red-700"}>
                  {m.type === "INGRESO" ? "+" : "-"}{formatMoney(m.amount)}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/caja" className="mt-3 inline-block text-sm font-semibold text-blue-600">Ver caja →</Link>
        </div>
      </div>
    </div>
  );
}
