"use client";

import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { formatDate } from "@/lib/utils";

type Usuario = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "ADMIN" | "USER";
  active: boolean;
  createdAt: string;
};

const formVacio = { name: "", username: "", email: "", password: "", role: "USER" };

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: "ok" | "error" } | null>(null);

  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<Usuario | null>(null);
  const [form, setForm] = useState(formVacio);
  const [guardando, setGuardando] = useState(false);

  const [modalClave, setModalClave] = useState<Usuario | null>(null);
  const [nuevaClave, setNuevaClave] = useState("");

  const avisar = (texto: string, tipo: "ok" | "error" = "ok") => {
    setMensaje({ texto, tipo });
    setTimeout(() => setMensaje(null), 5000);
  };

  const cargar = useCallback(async () => {
    const res = await fetch("/api/usuarios");
    if (res.ok) setUsuarios(await res.json());
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function abrirNuevo() {
    setEditando(null);
    setForm(formVacio);
    setModal(true);
  }

  function abrirEditar(u: Usuario) {
    setEditando(u);
    setForm({ name: u.name, username: u.username, email: u.email, password: "", role: u.role });
    setModal(true);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const esEdicion = !!editando;
    const payload: Record<string, unknown> = { name: form.name, username: form.username, email: form.email, role: form.role };
    if (!esEdicion || form.password) payload.password = form.password;

    const res = await fetch(esEdicion ? `/api/usuarios/${editando.id}` : "/api/usuarios", {
      method: esEdicion ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setGuardando(false);
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al guardar", "error");
    setModal(false);
    avisar(esEdicion ? "Usuario actualizado correctamente" : "Usuario creado correctamente");
    cargar();
  }

  async function cambiarEstado(u: Usuario) {
    const res = await fetch(`/api/usuarios/${u.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !u.active }),
    });
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al cambiar el estado", "error");
    avisar(u.active ? "Usuario desactivado" : "Usuario activado");
    cargar();
  }

  async function eliminar(u: Usuario) {
    if (!confirm(`¿Seguro que deseas eliminar a "${u.name}"?`)) return;
    const res = await fetch(`/api/usuarios/${u.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al eliminar", "error");
    avisar(data.message);
    cargar();
  }

  async function guardarClave(e: React.FormEvent) {
    e.preventDefault();
    if (!modalClave) return;
    setGuardando(true);
    const res = await fetch(`/api/usuarios/${modalClave.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nuevaClave }),
    });
    setGuardando(false);
    const data = await res.json();
    if (!res.ok) return avisar(data.error ?? "Error al cambiar la contraseña", "error");
    setModalClave(null);
    setNuevaClave("");
    avisar("Contraseña actualizada correctamente");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Usuarios</h1>
          <p className="text-sm text-gray-500">Administra quién puede usar la aplicación</p>
        </div>
        <button className="btn-primary" onClick={abrirNuevo}>+ Nuevo usuario</button>
      </div>

      {mensaje && (
        <div className={`rounded-lg p-3 text-sm ${mensaje.tipo === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {mensaje.texto}
        </div>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead className="bg-gray-50">
            <tr>
              <th className="th">Nombre</th>
              <th className="th">Usuario</th>
              <th className="th">Correo</th>
              <th className="th">Rol</th>
              <th className="th">Estado</th>
              <th className="th">Creado</th>
              <th className="th">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {usuarios.map((u) => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="td font-medium text-gray-900">{u.name}</td>
                <td className="td font-mono">{u.username}</td>
                <td className="td">{u.email}</td>
                <td className="td">
                  {u.role === "ADMIN" ? <span className="badge-yellow">Administrador</span> : <span className="badge-gray">Usuario</span>}
                </td>
                <td className="td">{u.active ? <span className="badge-green">Activo</span> : <span className="badge-red">Inactivo</span>}</td>
                <td className="td">{formatDate(u.createdAt)}</td>
                <td className="td">
                  <div className="flex gap-2 text-xs">
                    <button className="font-semibold text-blue-600 hover:underline" onClick={() => abrirEditar(u)}>Editar</button>
                    <button className="font-semibold text-purple-600 hover:underline" onClick={() => { setModalClave(u); setNuevaClave(""); }}>Contraseña</button>
                    <button className="font-semibold text-amber-600 hover:underline" onClick={() => cambiarEstado(u)}>{u.active ? "Desactivar" : "Activar"}</button>
                    <button className="font-semibold text-red-600 hover:underline" onClick={() => eliminar(u)}>Eliminar</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal title={editando ? "Editar usuario" : "Nuevo usuario"} open={modal} onClose={() => setModal(false)}>
        <form onSubmit={guardar} className="space-y-4">
          <div>
            <label className="label">Nombre completo *</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label className="label">Nombre de usuario *</label>
            <input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} minLength={3} required />
          </div>
          <div>
            <label className="label">Correo electrónico *</label>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          {!editando && (
            <div>
              <label className="label">Contraseña * (mínimo 6 caracteres)</label>
              <input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={6} required />
            </div>
          )}
          <div>
            <label className="label">Rol *</label>
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="USER">Usuario normal</option>
              <option value="ADMIN">Administrador</option>
            </select>
            <p className="mt-1 text-xs text-gray-400">
              El usuario normal puede usar inventario, ventas, caja y reportes, pero no administrar usuarios.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
          </div>
        </form>
      </Modal>

      <Modal title={modalClave ? `Cambiar contraseña de ${modalClave.name}` : ""} open={!!modalClave} onClose={() => setModalClave(null)}>
        <form onSubmit={guardarClave} className="space-y-4">
          <div>
            <label className="label">Nueva contraseña * (mínimo 6 caracteres)</label>
            <input className="input" type="password" value={nuevaClave} onChange={(e) => setNuevaClave(e.target.value)} minLength={6} required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalClave(null)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Cambiar contraseña"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
