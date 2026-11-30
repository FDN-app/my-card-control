# Estado — CuotaCtrl

## 🔁 Último traspaso
- **Fecha / IA:** 2026-11-30 · Claude — Finanzas: tarjeta **Meta Uber del mes** (gastos − sueldo − otros ingresos = lo que tiene que cubrir Uber; muestra lo que falta, por día y por semana) + fila "Ya comprometido (tarjetas + suscripciones) / Día a día (gastos + nafta)". Uber se carga **solo en Conductor**, y se puede cargar por semana. Renombre: "Suscripciones y gastos del mes" (pestaña en `SectionLayout.tsx`, que ahora deja bajar de renglón los nombres largos).
- **Arreglos:** el mes se filtra por `YYYY-MM` en Finanzas y en el inicio (`NetBalance.tsx`): antes sumaba fechas futuras y perdía el día 1. Fechas de alta en hora AR (`src/lib/dateAR.ts`, nuevo en `main`). Suscripciones: solo activas y en valor mensual (`toMonthlyFactor` en `src/lib/data.ts`). Botones editar/borrar siempre visibles, con confirmación. Celular: sin scroll lateral (`min-w-0` en el `<main>` de `AppLayout.tsx`) y montos sin cortar.
- **Validación:** `tsc` OK; `eslint` solo marca el `as any` viejo de `Finanzas.tsx`. Probado en pantalla con sesión, en escritorio y en 375px (todas las pantallas sin scroll lateral ni texto cortado). Commit `2e6508c` en `main`, con push y **publicado en Vercel** (verificado en `cuotactrl.vercel.app`).
- **Datos:** el ingreso manual "uber" de $1.800.000 tiene fecha de diciembre: el 1/12 Tano lo borra o le corrige la fecha.
- **Próximo paso:** el 1/12 Tano borra o corrige el ingreso de $1.800.000. Después: tipo "Única vez" para gastos sueltos (antes revisar la columna `periodicidad` de `suscripciones` en Supabase), Renovar, mezclar `main` ↔ `personal`. Traspaso anterior en `docs/historial.md`. Sigue 🚨 credenciales.

## Cómo está hoy
- Funciona en producción. Funcionalidades: ver tabla de la sección 3 de `CUOTACTRL_MASTER.md`.
- Auditoría de seguridad cerrada (RLS en 12 tablas, headers, XSS, OpenAI key movida a Edge Function).

## Pendientes
- [ ] 🚨 **`CUOTACTRL_MASTER.md` tiene credenciales en texto plano y ESTÁ VERSIONADO en git** (token de Telegram, key de DeepSeek, IDs de Supabase). Rotar las claves, sacarlas del doc y reemplazarlas por "ver gestor de secretos". Ojo: siguen en el historial de git aunque se borren.
- [ ] n8n: resumen semanal por Telegram (domingos).
- [ ] n8n: recordatorios de servicios (luz, gas, agua, internet).
- [ ] Verificar si el workflow viejo de suscripciones usa un chat ID fijo y adaptarlo a multiusuario.
- [ ] Verificar alerta Telegram al 80% del presupuesto por categoría.
- [ ] Actualizar `CUOTACTRL_MASTER.md` (última actualización: julio).

### Mejoras de interfaz que pidió Tano (2026-11-04) — anotadas, sin empezar
- [ ] **Cuotas en Medios de Pago** (`src/pages/CardDetail.tsx`): botón **Pagar** visible en cada gasto, también si tiene 1 sola cuota (hoy solo se marca dentro de la flechita y no aparece con 1 cuota). Queda como "Pagado" hasta que Tano lo elimine, y se descuenta de la deuda. **Pago parcial** ("Pagado $X · Falta $Y"). **Renovar**: falta que Tano defina qué significa (¿refinanciar lo que falta en un plan nuevo?). Se puede guardar en `modificaciones_cuotas` (JSON) sin migración. Revisar que Dashboard/Finanzas descuenten igual (hoy calculan las cuotas restantes de formas distintas: `Index.tsx`, `useFinanzas.ts`, `store.tsx`).
- [ ] **Conductor — jornadas**: poder eliminar días, pero que quede el **resumen del mes** (cuánta plata hizo en el mes) aunque se borren los días. Probablemente necesite una tabla o registro de resumen mensual (migración nueva).
- [ ] **Telegram — avisos de suscripciones dejaron de llegar**: antes llegaban, ahora solo llegan los de inicio/fin de jornada. Quiere aviso cuando una suscripción está por vencer. Sospecha: el workflow de n8n de suscripciones (VPS) usa un chat ID fijo y se rompió con el bot multiusuario (ver pendiente de arriba), o está desactivado. Revisar n8n primero. **Alternativa sin n8n** (Tano la prefiere): pasarlo a Supabase con `pg_cron` + Edge Function, como ya hacen `mensaje-matutino` y `check-nocturno` en la rama `personal` (migraciones 00006/00007).
- [ ] **Telegram — aviso de cada comida** (rama `personal`): un mensaje por comida (ej. 10:00 desayuno) con lo que toca comer según el menú elegido (`src/lib/planAlimentacion.ts`) + un consejo (proteína, etc.). Mismo esquema `pg_cron` + Edge Function. Son **5 avisos** (desayuno, media mañana, almuerzo, merienda, cena); falta definir los horarios con Tano.
