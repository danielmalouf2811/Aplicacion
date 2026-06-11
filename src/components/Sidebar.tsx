"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

const links = [
  { href: "/inicio", label: "Inicio", icon: "🏠" },
  { href: "/inventario", label: "Inventario", icon: "📦" },
  { href: "/ventas", label: "Ventas", icon: "🛒" },
  { href: "/caja", label: "Flujo de caja", icon: "💰" },
  { href: "/usuarios", label: "Usuarios", icon: "👥", adminOnly: true },
  { href: "/reportes", label: "Reportes", icon: "📊" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);

  const visibleLinks = links.filter(
    (l) => !l.adminOnly || session?.user?.role === "ADMIN"
  );

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-gray-700 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-lg">
          🏪
        </span>
        <div>
          <p className="text-sm font-bold text-white">Mi Negocio</p>
          <p className="text-xs text-gray-400">Administración</p>
        </div>
      </div>

      <ul className="flex-1 space-y-1 px-3 py-4">
        {visibleLinks.map((l) => {
          const active = pathname.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-blue-600 text-white"
                    : "text-gray-300 hover:bg-gray-700 hover:text-white"
                }`}
              >
                <span>{l.icon}</span>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-gray-700 px-3 py-4">
        <p className="mb-2 truncate px-3 text-xs text-gray-400">
          {session?.user?.name}{" "}
          {session?.user?.role === "ADMIN" ? "(Administrador)" : "(Usuario)"}
        </p>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-white"
        >
          <span>🚪</span> Cerrar sesión
        </button>
      </div>
    </nav>
  );

  return (
    <>
      {/* Barra superior móvil */}
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between bg-gray-900 px-4 py-3 md:hidden">
        <div className="flex items-center gap-2 text-white">
          <span>🏪</span>
          <span className="text-sm font-bold">Mi Negocio</span>
        </div>
        <button
          onClick={() => setOpen(!open)}
          className="rounded-lg p-2 text-white hover:bg-gray-700"
          aria-label="Abrir menú"
        >
          ☰
        </button>
      </header>

      {/* Menú móvil */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 bg-gray-900">{nav}</aside>
        </div>
      )}

      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-gray-900 md:block">
        {nav}
      </aside>
    </>
  );
}
