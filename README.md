# Mi Negocio — Aplicación Administrativa

Aplicación web en español para pequeños y medianos negocios: inventario, ventas, flujo de caja, usuarios con roles y reportes en Excel.

**Stack:** Next.js 15 (App Router) · TypeScript · PostgreSQL · Prisma · Tailwind CSS · NextAuth · bcrypt · xlsx

## Funcionalidades

- 🔐 Login con usuario/correo y contraseña (rutas protegidas, contraseñas con bcrypt)
- 🏠 Dashboard con ventas del día/mes, saldo de caja, bajo stock y últimos movimientos
- 📦 Inventario: productos, entradas/salidas, alertas de bajo stock
- 🛒 Ventas multi-producto que descuentan inventario y generan ingreso en caja automáticamente
- 💰 Flujo de caja con totales, flujo diario/mensual y filtros
- 👥 Usuarios y roles (Administrador / Usuario normal), solo visible para administradores
- 📊 Reportes descargables en Excel con filtros por fecha, categoría y tipo

## Requisitos

- Node.js 18 o superior
- PostgreSQL (local o Supabase)

## Instalación local

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Edita .env con tu conexión a PostgreSQL, por ejemplo:
# DATABASE_URL="postgresql://postgres:postgres@localhost:5432/negocio_admin"
# NEXTAUTH_SECRET="genera-uno-con: openssl rand -base64 32"
# NEXTAUTH_URL="http://localhost:3000"

# 3. Crear las tablas
npx prisma migrate dev

# 4. Cargar datos iniciales (admin + datos de prueba)
npx prisma db seed

# 5. Iniciar la aplicación
npm run dev
```

Abre <http://localhost:3000> e inicia sesión con:

| Usuario | Contraseña | Rol |
|---------|-----------|-----|
| `admin` | `admin123` | Administrador |
| `vendedor` | `vendedor123` | Usuario normal |

> ⚠️ Cambia estas contraseñas desde la sección **Usuarios** antes de usar la app en producción.

## Publicar en Vercel con Supabase

1. **Crear la base de datos en Supabase**
   - Crea un proyecto en <https://supabase.com>.
   - En *Project Settings → Database*, copia la cadena **Connection string** (usa el *Transaction pooler*, puerto 6543, y agrega `?pgbouncer=true` al final).

2. **Aplicar migraciones y seed a Supabase** (desde tu máquina, usando la conexión directa puerto 5432):

   ```bash
   DATABASE_URL="postgresql://...supabase...:5432/postgres" npx prisma migrate deploy
   DATABASE_URL="postgresql://...supabase...:5432/postgres" npx prisma db seed
   ```

3. **Desplegar en Vercel**
   - Importa el repositorio en <https://vercel.com>.
   - Configura las variables de entorno:
     - `DATABASE_URL` → cadena del *Transaction pooler* de Supabase (puerto 6543 con `?pgbouncer=true`)
     - `NEXTAUTH_SECRET` → un valor aleatorio seguro (`openssl rand -base64 32`)
     - `NEXTAUTH_URL` → la URL de tu app, por ejemplo `https://tu-app.vercel.app`
   - Haz deploy. El comando de build ya ejecuta `prisma generate` automáticamente.

## Estructura del proyecto

```
prisma/
  schema.prisma      # Modelos: User, Product, InventoryMovement, Sale, SaleItem, CashFlow
  seed.ts            # Datos iniciales
src/
  app/
    login/           # Página de inicio de sesión
    (app)/           # Secciones protegidas: inicio, inventario, ventas, caja, usuarios, reportes
    api/             # API: productos, movimientos, ventas, caja, usuarios, reportes, auth
  components/        # Sidebar, Modal, Providers
  lib/               # prisma, auth, excel, utils
  middleware.ts      # Protección de rutas y permisos por rol
```

## Roles

- **Administrador**: acceso completo, incluida la gestión de usuarios.
- **Usuario normal**: inventario, ventas, flujo de caja y reportes (sin gestión de usuarios).
