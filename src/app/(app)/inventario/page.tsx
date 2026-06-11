"use client";

import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { formatMoney, formatDateTime } from "@/lib/utils";

type Producto = {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  cost: number;
  price: number;
  minStock: number;
  active: boolean;
};

type Movimiento = {
  id: string;
  type: "ENTRADA" | "SALIDA";
  quantity: number;
  reason: string;
  date: string;
  product: { code: string; name: string; unit: string };
  user: { name: string };
};

const productoVacio = {
  code: "", name: "", category: "", unit: "unidad",
  quantity: 0, cost: 0, price: 0, minStock: 0,
};

export default function InventarioPage() {
  const [vista, setVista] = useState<"productos" | "movimientos">("productos");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("activo");
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: "ok" | "error" } | null>(null);

  const [modalProducto, setModalProducto] = useState(false);
  const [editando, setEditando] = useState<Producto | null>(null);
  const [form, setForm] = useState<typeof productoVacio>(productoVacio);

  const [modalMovimiento, setModalMovimiento] = useState(false);
  const [movForm, setMovForm] = useState({ productId: "", type: "ENTRADA", quantity: 1, reason: "" });
  const [guardando, setGuardando] = useState(false);

  const avisar = (texto: string, tipo: "ok" | "error" = "ok") => {
    setMensaje({ texto, tipo });
    setTimeout(() => setMensaje(null), 5000);
  };

  const cargarProductos = useCallback(async () => {
    const params = new URLSearchParams();
    if (busqueda) params.set("q", busqueda);
    if (filtroCategoria) params.set("categoria", filtroCategoria);
    if (filtroEstado) params.set("estado", filtroEstado);
    const res = await fetch(`/api/productos?${params}`);
    if (res.ok) setProductos(await res.json());
  }, [busqueda, filtroCategoria, filtroEstado]);

  const cargarMovimientos = useCallback(async () => {
    const res = await fetch("/api/movimientos");
    if (res.ok) setMovimientos(await res.json());
  }, []);

  useEffect(() => {
    const t = setTimeout(cargarProductos, 300);
    return () => clearTimeout(t);
  }, [cargarProductos]);

  useEffect(() => {
    if (vista === "movimientos") cargarMovimientos();
  }, [vista, cargarMovimientos]);

  const categorias = [...new Set(productos.map((p) => p.category))].sort();

  function abrirNuevo() {
    setEditando(null);
    setForm(productoVacio);
    setModalProducto(true);
  }

  function abrirEditar(p: Producto) {
    setEditando(p);
    setForm({ code: p.code, name: p.name, category: p.category, unit: p.unit, quantity: p.quantity, cost: p.cost, price: p.price, minStock: p.minStock });
    setModalProducto(true);
  }

  async function guardarProducto(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const esEdicion = !!editando;
    const payload: Record<string, unknown> = { ...form };
    if (esEdicion) delete payload.quantity; // el stock solo cambia con movimientos

    const res = await fetch(esEdicion ? `/api/productos/${editando.id}` : "/api/productos", {
      method: esEdicion ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setGuardando(false);
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al guardar", "error");
    setModalProducto(false);
    avisar(esEdicion ? "Producto actualizado correctamente" : "Producto creado correctamente");
    cargarProductos();
  }

  async function cambiarEstado(p: Producto) {
    const res = await fetch(`/api/productos/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !p.active }),
    });
    if (res.ok) {
      avisar(p.active ? "Producto desactivado" : "Producto activado");
      cargarProductos();
    }
  }

  async function eliminarProducto(p: Producto) {
    if (!confirm(`¿Seguro que deseas eliminar "${p.name}"?`)) return;
    const res = await fetch(`/api/productos/${p.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al eliminar", "error");
    avisar(data.message);
    cargarProductos();
  }

  function abrirMovimiento(p?: Producto) {
    setMovForm({ productId: p?.id ?? "", type: "ENTRADA", quantity: 1, reason: "" });
    setModalMovimiento(true);
  }

  async function guardarMovimiento(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const res = await fetch("/api/movimientos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...movForm, quantity: Number(movForm.quantity) }),
    });
    setGuardando(false);
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al registrar el movimiento", "error");
    setModalMovimiento(false);
    avisar("Movimiento registrado correctamente");
    cargarProductos();
    if (vista === "movimientos") cargarMovimientos();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventario</h1>
          <p className="text-sm text-gray-500">Administra tus productos y su stock</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => abrirMovimiento()}>↕ Registrar movimiento</button>
          <button className="btn-primary" onClick={abrirNuevo}>+ Nuevo producto</button>
        </div>
      </div>

      {mensaje && (
        <div className={`rounded-lg p-3 text-sm ${mensaje.tipo === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {mensaje.texto}
        </div>
      )}

      <div className="flex gap-2 border-b border-gray-200">
        {(["productos", "movimientos"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setVista(v)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold capitalize ${
              vista === v ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {v === "productos" ? "Productos" : "Movimientos"}
          </button>
        ))}
      </div>

      {vista === "productos" && (
        <>
          <div className="card flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <label className="label">Buscar</label>
              <input className="input" placeholder="Nombre o código..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <div>
              <label className="label">Categoría</label>
              <select className="input" value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
                <option value="">Todas</option>
                {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Estado</label>
              <select className="input" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
                <option value="">Todos</option>
                <option value="activo">Activos</option>
                <option value="inactivo">Inactivos</option>
              </select>
            </div>
          </div>

          <div className="card overflow-x-auto p-0">
            <table className="table-base">
              <thead className="bg-gray-50">
                <tr>
                  <th className="th">Código</th>
                  <th className="th">Nombre</th>
                  <th className="th">Categoría</th>
                  <th className="th">Stock</th>
                  <th className="th">Costo</th>
                  <th className="th">Precio</th>
                  <th className="th">Estado</th>
                  <th className="th">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {productos.length === 0 && (
                  <tr><td className="td text-center text-gray-400" colSpan={8}>No hay productos para mostrar.</td></tr>
                )}
                {productos.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="td font-mono">{p.code}</td>
                    <td className="td font-medium text-gray-900">{p.name}</td>
                    <td className="td">{p.category}</td>
                    <td className="td">
                      <span className={p.quantity <= p.minStock ? "badge-yellow" : "badge-green"}>
                        {p.quantity} {p.unit}(s)
                      </span>
                      {p.quantity <= p.minStock && <span className="ml-1 text-xs text-amber-600">¡Bajo!</span>}
                    </td>
                    <td className="td">{formatMoney(p.cost)}</td>
                    <td className="td">{formatMoney(p.price)}</td>
                    <td className="td">{p.active ? <span className="badge-green">Activo</span> : <span className="badge-gray">Inactivo</span>}</td>
                    <td className="td">
                      <div className="flex gap-2 text-xs">
                        <button className="font-semibold text-blue-600 hover:underline" onClick={() => abrirEditar(p)}>Editar</button>
                        <button className="font-semibold text-emerald-600 hover:underline" onClick={() => abrirMovimiento(p)}>Movimiento</button>
                        <button className="font-semibold text-amber-600 hover:underline" onClick={() => cambiarEstado(p)}>{p.active ? "Desactivar" : "Activar"}</button>
                        <button className="font-semibold text-red-600 hover:underline" onClick={() => eliminarProducto(p)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {vista === "movimientos" && (
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead className="bg-gray-50">
              <tr>
                <th className="th">Fecha</th>
                <th className="th">Producto</th>
                <th className="th">Tipo</th>
                <th className="th">Cantidad</th>
                <th className="th">Motivo</th>
                <th className="th">Usuario</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {movimientos.length === 0 && (
                <tr><td className="td text-center text-gray-400" colSpan={6}>No hay movimientos registrados.</td></tr>
              )}
              {movimientos.map((m) => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="td">{formatDateTime(m.date)}</td>
                  <td className="td font-medium text-gray-900">{m.product.name}</td>
                  <td className="td">
                    <span className={m.type === "ENTRADA" ? "badge-green" : "badge-red"}>{m.type === "ENTRADA" ? "Entrada" : "Salida"}</span>
                  </td>
                  <td className="td">{m.quantity} {m.product.unit}(s)</td>
                  <td className="td">{m.reason}</td>
                  <td className="td">{m.user.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal title={editando ? "Editar producto" : "Nuevo producto"} open={modalProducto} onClose={() => setModalProducto(false)}>
        <form onSubmit={guardarProducto} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Código *</label>
            <input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
          </div>
          <div>
            <label className="label">Nombre *</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label className="label">Categoría *</label>
            <input className="input" list="categorias" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
            <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <label className="label">Unidad de medida *</label>
            <input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="unidad, kg, litro..." required />
          </div>
          {!editando && (
            <div>
              <label className="label">Cantidad inicial</label>
              <input className="input" type="number" min={0} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
            </div>
          )}
          <div>
            <label className="label">Stock mínimo</label>
            <input className="input" type="number" min={0} value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Costo unitario</label>
            <input className="input" type="number" min={0} step="any" value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Precio de venta</label>
            <input className="input" type="number" min={0} step="any" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-secondary" onClick={() => setModalProducto(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
          </div>
        </form>
      </Modal>

      <Modal title="Registrar movimiento de inventario" open={modalMovimiento} onClose={() => setModalMovimiento(false)}>
        <form onSubmit={guardarMovimiento} className="space-y-4">
          <div>
            <label className="label">Producto *</label>
            <select className="input" value={movForm.productId} onChange={(e) => setMovForm({ ...movForm, productId: e.target.value })} required>
              <option value="">Selecciona un producto...</option>
              {productos.filter((p) => p.active).map((p) => (
                <option key={p.id} value={p.id}>{p.name} (stock: {p.quantity})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Tipo *</label>
            <select className="input" value={movForm.type} onChange={(e) => setMovForm({ ...movForm, type: e.target.value })}>
              <option value="ENTRADA">Entrada (suma al stock)</option>
              <option value="SALIDA">Salida (resta del stock)</option>
            </select>
          </div>
          <div>
            <label className="label">Cantidad *</label>
            <input className="input" type="number" min={1} value={movForm.quantity} onChange={(e) => setMovForm({ ...movForm, quantity: Number(e.target.value) })} required />
          </div>
          <div>
            <label className="label">Motivo *</label>
            <input className="input" value={movForm.reason} onChange={(e) => setMovForm({ ...movForm, reason: e.target.value })} placeholder="Compra, ajuste, daño..." required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalMovimiento(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Registrar"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
