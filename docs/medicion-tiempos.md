# Resultados medidos: NextLink (28-nov-2026, ~13:10)

**Condiciones de la prueba**
- Web del repo de Esteban (commit 2df9a1d), corriendo en local en modo desarrollo.
- Backend real: n8n Cloud y Azure SQL.
- Sesión de DOC-01, con datos sintéticos del dataset oficial.

| Qué hace el docente | Qué se midió | Resultado |
|---|---|---|
| Abre **Hoy**: ve los 6 cursos, los 120 estudiantes y quiénes están bajo 7 (28 en atención), con sus plazos | Desde que carga la página hasta que aparecen los conteos, 2 cargas | **5,3 s y 5,7 s** |
| Pide a la IA que prepare **planes y mensajes** para sus 3 estudiantes más críticos | Desde el clic en "Preparar borradores con IA" hasta "3 borradores nuevos listos" | **43 s para 3, ≈14 s por estudiante** |
| Descarga el **informe para coordinación** (6 cursos, 354 líneas) | Desde el clic hasta que el archivo .txt está listo | **0,03 s** (30 ms) |
| El mismo informe, solo la generación | Mediana de 50 corridas en vitest, 120 estudiantes | **0,32 ms** |

**No se midió aquí:**
- El tiempo que el docente dedica a **leer y aprobar** cada borrador. Depende de la persona; se puede cronometrar en el ensayo.
- **El tiempo a mano.** Eso se mide con `HOJA-DE-TIEMPOS.md` (cronómetro, 1 curso), y después se proyecta a 6 cursos.

**Para la demo:** la revisión con IA tarda ≈45 s, no 20–30 s. Hay que lanzarla **antes** de empezar a hablar, al inicio, para que esté lista cuando llegue el paso de Por aprobar.

**Nota:** esta prueba dejó 3 borradores nuevos en Por aprobar. No se envió nada.
