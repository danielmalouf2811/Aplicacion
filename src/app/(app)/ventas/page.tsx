"use client";

import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { formatMoney, formatDateTime } from "@/lib/utils";

type Producto = { id: string; code: string; name: string; quantity: number; price: number; unit: string };

type Venta = {
  id: string;
  number: number;
  date: string;
  customer: string;
  total: number;
  user: { name: string };
  items: { id: string; quantity: number; unitPrice: number; subtotal: number; product: { code: string; name: string; unit: string } }[];
};

type ItemForm = { productId: string; quantity: number };

export default function VentasPage() {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [filtros, setFiltros] = useState({ cliente: "", producto: "", desde: "", hasta: "" });
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: "ok" | "error" } | null>(null);
  const [detalle, setDetalle] = useState<Venta | null>(null);

  const [modalVenta, setModalVenta] = useState(false);
  const [cliente, setCliente] = useState("Cliente general");
  const [items, setItems] = useState<ItemForm[]>([{ productId: "", quantity: 1 }]);
  const [guardando, setGuardando] = useState(false);

  const avisar = (texto: string, tipo: "ok" | "error" = "ok") => {
    setMensaje({ texto, tipo });
    setTimeout(() => setMensaje(null), 5000);
  };

  const cargarVentas = useCallback(async () => {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => v && params.set(k, v));
    const res = await fetch(`/api/ventas?${params}`);
    if (res.ok) setVentas(await res.json());
  }, [filtros]);

  useEffect(() => {
    const t = setTimeout(cargarVentas, 300);
    return () => clearTimeout(t);
  }, [cargarVentas]);

  useEffect(() => {
    fetch("/api/productos?estado=activo")
      .then((r) => r.json())
      .then(setProductos);
  }, []);

  function abrirNuevaVenta() {
    setCliente("Cliente general");
    setItems([{ productId: "", quantity: 1 }]);
    setModalVenta(true);
  }

  const totalVenta = items.reduce((s, item) => {
    const p = productos.find((x) => x.id === item.productId);
    return s + (p ? p.price * (item.quantity || 0) : 0);
  }, 0);

  async function guardarVenta(e: React.FormEvent) {
    e.preventDefault();
    const validos = items.filter((i) => i.productId && i.quantity > 0);
    if (validos.length === 0) return avisar("Agrega al menos un producto a la venta", "error");

    setGuardando(true);
    const res = await fetch("/api/ventas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer: cliente || "Cliente general", items: validos }),
    });
    setGuardando(false);
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al registrar la venta", "error");
    setModalVenta(false);
    avisar(`Venta #${data.number} registrada por ${formatMoney(data.total)}`);
    cargarVentas();
    fetch("/api/productos?estado=activo").then((r) => r.json()).then(setProductos);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ventas</h1>
          <p className="text-sm text-gray-500">Registra y consulta las ventas de tu negocio</p>
        </div>
        <button className="btn-primary" onClick={abrirNuevaVenta}>+ Nueva venta</button>
      </div>

      {mensaje && (
        <div className={`rounded-lg p-3 text-sm ${mensaje.tipo === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {mensaje.texto}
        </div>
      )}

      <div className="card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">Cliente</label>
          <input className="input" placeholder="Buscar cliente..." value={filtros.cliente} onChange={(e) => setFiltros({ ...filtros, cliente: e.target.value })} />
        </div>
        <div>
          <label className="label">Producto</label>
          <input className="input" placeholder="Buscar producto..." value={filtros.producto} onChange={(e) => setFiltros({ ...filtros, producto: e.target.value })} />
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
              <th className="th">N°</th>
              <th className="th">Fecha</th>
              <th className="th">Cliente</th>
              <th className="th">Productos</th>
              <th className="th">Total</th>
              <th className="th">Usuario</th>
              <th className="th">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {ventas.length === 0 && (
              <tr><td className="td text-center text-gray-400" colSpan={7}>No hay ventas para mostrar.</td></tr>
            )}
            {ventas.map((v) => (
              <tr key={v.id} className="hover:bg-gray-50">
                <td className="td font-mono">#{v.number}</td>
                <td className="td">{formatDateTime(v.date)}</td>
                <td className="td font-medium text-gray-900">{v.customer}</td>
                <td className="td">{v.items.length} producto(s)</td>
                <td className="td font-semibold text-green-700">{formatMoney(v.total)}</td>
                <td className="td">{v.user.name}</td>
                <td className="td">
                  <button className="text-xs font-semibold text-blue-600 hover:underline" onClick={() => setDetalle(v)}>Ver detalle</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal title="Nueva venta" open={modalVenta} onClose={() => setModalVenta(false)}>
        <form onSubmit={guardarVenta} className="space-y-4">
          <div>
            <label className="label">Cliente</label>
            <input className="input" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Cliente general" />
          </div>

          <div className="space-y-2">
            <label className="label">Productos *</label>
            {items.map((item, idx) => {
              const prod = productos.find((p) => p.id === item.productId);
              return (
                <div key={idx} className="flex items-start gap-2">
                  <select
                    className="input flex-1"
                    value={item.productId}
                    onChange={(e) => setItems(items.map((it, i) => (i === idx ? { ...it, productId: e.target.value } : it)))}
                    required
                  >
                    <option value="">Selecciona...</option>
                    {productos.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.quantity === 0}>
                        {p.name} · {formatMoney(p.price)} (stock: {p.quantity})
                      </option>
                    ))}
                  </select>
                  <input
                    className="input w-20"
                    type="number"
                    min={1}
                    max={prod?.quantity ?? undefined}
                    value={item.quantity}
                    onChange={(e) => setItems(items.map((it, i) => (i === idx ? { ...it, quantity: Number(e.target.value) } : it)))}
                    required
                  />
                  {items.length > 1 && (
                    <button type="button" className="mt-1 px-2 text-red-500 hover:text-red-700" onClick={() => setItems(items.filter((_, i) => i !== idx))} aria-label="Quitar producto">
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
            <button type="button" className="btn-secondary w-full" onClick={() => setItems([...items, { productId: "", quantity: 1 }])}>
              + Agregar otro producto
            </button>
          </div>

          <div className="rounded-lg bg-gray-50 p-3 text-right">
            <span className="text-sm text-gray-500">Total: </span>
            <span className="text-lg font-bold text-gray-900">{formatMoney(totalVenta)}</span>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalVenta(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Registrando..." : "Registrar venta"}</button>
          </div>
        </form>
      </Modal>

      <Modal title={detalle ? `Venta #${detalle.number}` : ""} open={!!detalle} onClose={() => setDetalle(null)}>
        {detalle && (
          <div className="space-y-3 text-sm">
            <p><span className="font-semibold">Fecha:</span> {formatDateTime(detalle.date)}</p>
            <p><span className="font-semibold">Cliente:</span> {detalle.customer}</p>
            <p><span className="font-semibold">Atendió:</span> {detalle.user.name}</p>
            <table className="table-base">
              <thead className="bg-gray-50">
                <tr>
                  <th className="th">Producto</th>
                  <th className="th">Cant.</th>
                  <th className="th">Precio</th>
                  <th className="th">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {detalle.items.map((item) => (
                  <tr key={item.id}>
                    <td className="td">{item.product.name}</td>
                    <td className="td">{item.quantity}</td>
                    <td className="td">{formatMoney(item.unitPrice)}</td>
                    <td className="td">{formatMoney(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-right text-lg font-bold">Total: {formatMoney(detalle.total)}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
