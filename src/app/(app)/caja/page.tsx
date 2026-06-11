"use client";

import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { formatMoney, formatDateTime, formatDate } from "@/lib/utils";

type MovCaja = {
  id: string;
  date: string;
  type: "INGRESO" | "EGRESO";
  category: string;
  description: string;
  amount: number;
  user: { name: string };
  sale: { number: number } | null;
};

type Respuesta = {
  movimientos: MovCaja[];
  totalIngresos: number;
  totalEgresos: number;
  saldo: number;
};

export default function CajaPage() {
  const [data, setData] = useState<Respuesta>({ movimientos: [], totalIngresos: 0, totalEgresos: 0, saldo: 0 });
  const [filtros, setFiltros] = useState({ tipo: "", categoria: "", desde: "", hasta: "" });
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: "ok" | "error" } | null>(null);

  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ type: "INGRESO", category: "", description: "", amount: "" });
  const [guardando, setGuardando] = useState(false);

  const avisar = (texto: string, tipo: "ok" | "error" = "ok") => {
    setMensaje({ texto, tipo });
    setTimeout(() => setMensaje(null), 5000);
  };

  const cargar = useCallback(async () => {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => v && params.set(k, v));
    const res = await fetch(`/api/caja?${params}`);
    if (res.ok) setData(await res.json());
  }, [filtros]);

  useEffect(() => {
    const t = setTimeout(cargar, 300);
    return () => clearTimeout(t);
  }, [cargar]);

  const categorias = [...new Set(data.movimientos.map((m) => m.category))].sort();

  // Resumen diario y mensual a partir de los movimientos visibles
  const porDia = new Map<string, { ingresos: number; egresos: number }>();
  const porMes = new Map<string, { ingresos: number; egresos: number }>();
  for (const m of data.movimientos) {
    const dia = formatDate(m.date);
    const mes = new Date(m.date).toLocaleDateString("es-CO", { year: "numeric", month: "long" });
    for (const [mapa, clave] of [[porDia, dia], [porMes, mes]] as const) {
      const acc = mapa.get(clave) ?? { ingresos: 0, egresos: 0 };
      if (m.type === "INGRESO") acc.ingresos += m.amount;
      else acc.egresos += m.amount;
      mapa.set(clave, acc);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const monto = Number(form.amount);
    if (!monto || monto <= 0) return avisar("El monto debe ser un número mayor que cero", "error");

    setGuardando(true);
    const res = await fetch("/api/caja", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: monto }),
    });
    setGuardando(false);
    const dataRes = await res.json();
    if (!res.ok) return avisar(dataRes.error ?? "Error al registrar el movimiento", "error");
    setModal(false);
    setForm({ type: "INGRESO", category: "", description: "", amount: "" });
    avisar("Movimiento registrado correctamente");
    cargar();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Flujo de caja</h1>
          <p className="text-sm text-gray-500">Controla los ingresos y egresos de tu negocio</p>
        </div>
        <button className="btn-primary" onClick={() => setModal(true)}>+ Nuevo movimiento</button>
      </div>

      {mensaje && (
        <div className={`rounded-lg p-3 text-sm ${mensaje.tipo === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {mensaje.texto}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="text-sm text-gray-500">Total ingresos</p>
          <p className="mt-1 text-xl font-bold text-green-700">{formatMoney(data.totalIngresos)}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-500">Total egresos</p>
          <p className="mt-1 text-xl font-bold text-red-700">{formatMoney(data.totalEgresos)}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-500">Saldo final</p>
          <p className={`mt-1 text-xl font-bold ${data.saldo >= 0 ? "text-emerald-700" : "text-red-700"}`}>{formatMoney(data.saldo)}</p>
        </div>
      </div>

      <div className="card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">Tipo</label>
          <select className="input" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
            <option value="">Todos</option>
            <option value="INGRESO">Ingresos</option>
            <option value="EGRESO">Egresos</option>
          </select>
        </div>
        <div>
          <label className="label">Categoría</label>
          <select className="input" value={filtros.categoria} onChange={(e) => setFiltros({ ...filtros, categoria: e.target.value })}>
            <option value="">Todas</option>
            {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Desde</label>
          <input className="input" type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
        </div>
        <div>
          <label className="label">Hasta</label>
          <input className="input" type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead className="bg-gray-50">
            <tr>
              <th className="th">Fecha</th>
              <th className="th">Tipo</th>
              <th className="th">Categoría</th>
              <th className="th">Descripción</th>
              <th className="th">Monto</th>
              <th className="th">Venta</th>
              <th className="th">Usuario</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.movimientos.length === 0 && (
              <tr><td className="td text-center text-gray-400" colSpan={7}>No hay movimientos para mostrar.</td></tr>
            )}
            {data.movimientos.map((m) => (
              <tr key={m.id} className="hover:bg-gray-50">
                <td className="td">{formatDateTime(m.date)}</td>
                <td className="td">
                  <span className={m.type === "INGRESO" ? "badge-green" : "badge-red"}>{m.type === "INGRESO" ? "Ingreso" : "Egreso"}</span>
                </td>
                <td className="td">{m.category}</td>
                <td className="td">{m.description}</td>
                <td className={`td font-semibold ${m.type === "INGRESO" ? "text-green-700" : "text-red-700"}`}>
                  {m.type === "INGRESO" ? "+" : "-"}{formatMoney(m.amount)}
                </td>
                <td className="td">{m.sale ? `#${m.sale.number}` : "—"}</td>
                <td className="td">{m.user.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-900">Flujo diario</h2>
          <table className="table-base">
            <thead><tr><th className="th">Día</th><th className="th">Ingresos</th><th className="th">Egresos</th><th className="th">Neto</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {[...porDia.entries()].slice(0, 10).map(([dia, v]) => (
                <tr key={dia}>
                  <td className="td">{dia}</td>
                  <td className="td text-green-700">{formatMoney(v.ingresos)}</td>
                  <td className="td text-red-700">{formatMoney(v.egresos)}</td>
                  <td className="td font-semibold">{formatMoney(v.ingresos - v.egresos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-900">Flujo mensual</h2>
          <table className="table-base">
            <thead><tr><th className="th">Mes</th><th className="th">Ingresos</th><th className="th">Egresos</th><th className="th">Neto</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {[...porMes.entries()].map(([mes, v]) => (
                <tr key={mes}>
                  <td className="td capitalize">{mes}</td>
                  <td className="td text-green-700">{formatMoney(v.ingresos)}</td>
                  <td className="td text-red-700">{formatMoney(v.egresos)}</td>
                  <td className="td font-semibold">{formatMoney(v.ingresos - v.egresos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal title="Nuevo movimiento de caja" open={modal} onClose={() => setModal(false)}>
        <form onSubmit={guardar} className="space-y-4">
          <div>
            <label className="label">Tipo *</label>
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="INGRESO">Ingreso (entra dinero)</option>
              <option value="EGRESO">Egreso (sale dinero)</option>
            </select>
          </div>
          <div>
            <label className="label">Categoría *</label>
            <input className="input" list="cats-caja" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Servicios, Compras, Arriendo..." required />
            <datalist id="cats-caja">
              {["Ventas", "Compras", "Servicios", "Arriendo", "Nómina", "Otros ingresos", "Otros egresos"].map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div>
            <label className="label">Descripción *</label>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <div>
            <label className="label">Monto *</label>
            <input className="input" type="number" min={1} step="any" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Registrar"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
