# Estado del proyecto

## 🔁 Último traspaso
- **Fecha / IA:** 2027-01-02 · Codex, rama `personal`.
- **Hecho:** restaurada la navegación reducida de `main` (`2e6508c`): Dashboard, Finanzas, Metas y Conductor, Alimentación.
- **Hecho:** Finanzas y Metas quedaron agrupadas con pestañas; se quitó el acceso visible a HackTheBox, Metas Diarias, Plan Semanal y Objetivos.
- **Validación:** `npm run build` pasó correctamente.
- **Validación:** el bundle local ya no contiene las rutas ni etiquetas de los módulos excluidos.
- **Respaldo:** cambios locales previos guardados en `/tmp/my-card-control-backup-20270102/local-changes.patch`.
- **Pendiente:** no se hizo commit ni publicación; la versión reducida todavía debe revisarse visualmente y luego publicarse con autorización.
- **Próximo paso:** abrir la aplicación reducida, confirmar el menú y recién después preparar commit/deploy.
- **Archivos tocados:** `src/App.tsx`, `src/components/AppLayout.tsx`, `src/components/SectionLayout.tsx`, `ESTADO_PROYECTO.md`.
