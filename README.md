# MADU Inventario

## Inicio de sesión en desarrollo

1. Arranca Laravel con `php artisan serve` en `http://127.0.0.1:8000`.
2. En el frontend instala las dependencias y ejecuta `npm run dev`.
3. Entra con el nombre y la contraseña de un usuario activo de la tabla `usuarios`.

Vite dirige las solicitudes `/api` al backend local. Si el API vive en otro origen, define `VITE_API_URL` con su URL base, incluyendo `/api`, y habilita el origen del frontend en Laravel. En producción también puedes servir `/api` en el mismo dominio.

La sesión usa `sessionStorage` para conservar el token al recargar la pestaña; Laravel sigue siendo la fuente de verdad para productos, catálogos y movimientos. **Cerrar sesión** revoca el token actual en Laravel y limpia la sesión local.

El rol se recibe en el login. El administrador puede gestionar productos, catálogos, usuarios y ajustes; los demás roles consultan el inventario y registran entradas/salidas. Laravel vuelve a validar estos permisos en cada operación.

El panel calcula sus indicadores a partir de productos y movimientos de Laravel. Proveedores, productos, catálogos y usuarios consultan y guardan mediante la API; el reporte de inventario se consulta por periodo y agrupa cantidades sin mezclar unidades base. Configuración permite administrar sesiones, verificación en dos pasos y recuperación de la cuenta. Laravel no expone órdenes de compra en este alcance, por lo que la pantalla de muestra fue retirada en lugar de presentarla como funcional.

## Integraciones pendientes del backend

Las pantallas de sesiones, auditoría, asociaciones producto-proveedor, filtros de inventario y resumen por periodo usan los contratos publicados en las PR abiertas del backend: [sesiones (PR #21)](https://github.com/JuanVenado/BACKEND_MADU-MANAGEMENT/pull/21), [auditoría (PR #22)](https://github.com/JuanVenado/BACKEND_MADU-MANAGEMENT/pull/22), [proveedores (PR #23)](https://github.com/JuanVenado/BACKEND_MADU-MANAGEMENT/pull/23), [filtros (PR #24)](https://github.com/JuanVenado/BACKEND_MADU-MANAGEMENT/pull/24) e [inventario por periodo (PR #25)](https://github.com/JuanVenado/BACKEND_MADU-MANAGEMENT/pull/25). Esas rutas deben estar desplegadas para probar la integración completa.

El contrato de auditoría admite paginación con `page` y `per_page`, pero aún no documenta filtros remotos; por ahora, los filtros de usuario, operación y fechas solo se aplican a la página cargada. La búsqueda global requiere que el backend publique y documente esos parámetros.

Valida los cambios del frontend con `npm ci`, `npm run lint`, `npm run build` y `node --test`.

La foto de almacén de la pantalla de acceso proviene del [prototipo de MADU](https://www.figma.com/proto/QooH8XDGz8NV638pHfENwx/MADU_Project?node-id=10-2).

## Plantilla React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
