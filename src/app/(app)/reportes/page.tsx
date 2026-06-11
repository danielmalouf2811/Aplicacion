"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";

type Reporte = {
  tipo: string;
  titulo: string;
  desc: string;
  icono: string;
  filtros: string[];
  soloAdmin?: boolean;
};

const reportes: Reporte[] = [
  { tipo: "inventario", titulo: "Inventario completo", desc: "Todos los productos con stock, costos, precios y valor del inventario.", icono: "📦", filtros: ["categoria"] },
  { tipo: "movimientos", titulo: "Movimientos de inventario", desc: "Entradas y salidas de productos con motivo y usuario.", icono: "↕️", filtros: ["fechas", "tipoMov"] },
  { tipo: "ventas", titulo: "Ventas", desc: "Historial de ventas con detalle de productos y totales.", icono: "🛒", filtros: ["fechas"] },
  { tipo: "caja", titulo: "Flujo de caja", desc: "Ingresos, egresos y saldo con totales.", icono: "💰", filtros: ["fechas", "tipoCaja", "categoria"] },
  { tipo: "usuarios", titulo: "Usuarios", desc: "Lista de usuarios del sistema (solo administradores).", icono: "👥", filtros: [], soloAdmin: true },
  { tipo: "general", titulo: "Reporte general", desc: "Un solo archivo Excel con todas las hojas: inventario, movimientos, ventas y caja.", icono: "📊", filtros: ["fechas"] },
];

export default function ReportesPage() {
  const { data: session } = useSession();
  const [filtros, setFiltros] = useState({ desde: "", hasta: "", categoria: "", tipoMov: "", tipoCaja: "" });

  const esAdmin = session?.user?.role === "ADMIN";

  function urlReporte(r: Reporte) {
    const params = new URLSearchParams();
    if (r.filtros.includes("fechas")) {
      if (filtros.desde) params.set("desde", filtros.desde);
      if (filtros.hasta) params.set("hasta", filtros.hasta);
    }
    if (r.filtros.includes("categoria") && filtros.categoria) params.set("categoria", filtros.categoria);
    if (r.filtros.includes("tipoMov") && filtros.tipoMov) params.set("tipo", filtros.tipoMov);
    if (r.filtros.includes("tipoCaja") && filtros.tipoCaja) params.set("tipo", filtros.tipoCaja);
    const qs = params.toString();
    return `/api/reportes/${r.tipo}${qs ? `?${qs}` : ""}`;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reportes</h1>
        <p className="text-sm text-gray-500">Descarga la información de tu negocio en Excel</p>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold text-gray-900">Filtros (opcionales)</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label">Desde</label>
            <input className="input" type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
          </div>
          <div>
            <label className="label">Hasta</label>
            <input className="input" type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
          </div>
          <div>
            <label className="label">Categoría</label>
            <input className="input" placeholder="Ej: Alimentos" value={filtros.categoria} onChange={(e) => setFiltros({ ...filtros, categoria: e.target.value })} />
          </div>
          <div>
            <label className="label">Tipo (inventario)</label>
            <select className="input" value={filtros.tipoMov} onChange={(e) => setFiltros({ ...filtros, tipoMov: e.target.value })}>
              <option value="">Todos</option>
              <option value="ENTRADA">Entradas</option>
              <option value="SALIDA">Salidas</option>
            </select>
          </div>
          <div>
            <label className="label">Tipo (caja)</label>
            <select className="input" value={filtros.tipoCaja} onChange={(e) => setFiltros({ ...filtros, tipoCaja: e.target.value })}>
              <option value="">Todos</option>
              <option value="INGRESO">Ingresos</option>
              <option value="EGRESO">Egresos</option>
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-400">Los filtros se aplican solo a los reportes donde corresponda.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reportes
          .filter((r) => !r.soloAdmin || esAdmin)
          .map((r) => (
            <div key={r.tipo} className="card flex flex-col">
              <div className="mb-2 text-3xl">{r.icono}</div>
              <h3 className="font-semibold text-gray-900">{r.titulo}</h3>
              <p className="mb-4 mt-1 flex-1 text-sm text-gray-500">{r.desc}</p>
              <a href={urlReporte(r)} className="btn-primary" download>
                ⬇ Descargar Excel
              </a>
            </div>
          ))}
      </div>
    </div>
  );
}
