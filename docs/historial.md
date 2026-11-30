# Historial del proyecto

> Traspasos anteriores y decisiones. Buscar con `rg`; leer solo el fragmento necesario.

## 2026-11-04 — Traspaso archivado (rama main)

- **Fecha / IA:** 2026-11-04 · Claude — (1) menú agrupado en 4 secciones con pestañas: commits `e82da52` + `0b0ddcd`, publicado. (2) Cuotas: botón **Pagar** en cada gasto (también con 1 cuota) → dialog "Pagar todo" o **pago parcial** (`modificaciones_cuotas[n].pagado_parcial`, sin migración); lo parcial se descuenta de proyección y pendiente; "Pagado" queda visible hasta eliminar. Cada gasto muestra "Vence <fecha>" y la flechita (ahora en todos los gastos) abre un panel **Detalle** (medio de pago, fecha de compra, próximo vencimiento, cuotas, interés) + desglose. Arreglado `nextMonthTotal` en `store.tsx` (sumaba gastos de 1 cuota ya pagos).
- **Archivos (2, sin commit):** `src/pages/CardDetail.tsx`, `src/lib/data.ts`, `src/lib/store.tsx`. Build y tests OK; falta que Tano lo pruebe en local.
- **Quedó a medias:** Renovar (Tano tiene que definir qué es). Dashboard (`Index.tsx`) y `useFinanzas.ts` no consideran pagos parciales.
- **Próximo paso:** OK de Tano → commit. Después, uno por vez: Conductor (borrar días con resumen mensual), avisos de suscripciones por Supabase, 5 avisos de comidas. Ver Pendientes. Sigue 🚨 credenciales.
