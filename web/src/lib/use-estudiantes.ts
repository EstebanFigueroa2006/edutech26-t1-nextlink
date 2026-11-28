// Vista compartida de TODOS los estudiantes del docente (Hoy, la lista de Estudiantes y la ficha usan lo mismo).
// Datos: casos y grupos de api.Panel, notas de api.NotasDocente y envíos aprobados de la acción historial (n8n).
// La descarga vive en el contexto del shell (useLive): al cambiar de vista no se vuelve a pedir nada.
import { useLive } from '@/components/nextlink/shell';
import { construirEstudiantes, destinatarioLabels, type Clasificacion, type Envio, type EstudianteResumen } from '@/lib/nextlink';

export type EstudianteVista = EstudianteResumen & { ultimoEnvio?: Envio };

export function useEstudiantes() {
  const { panel, loading, error, reloadPanel, notas, notasLoading, notasError, envios, historialListo, reloadNotas } = useLive();
  const casos = panel?.casos ?? []; const grupos = panel?.grupos ?? [];
  // Mensajes ya aprobados y enviados: el docente actuó, el estudiante pasa a seguimiento.
  const ultimoEnvio = new Map<string, Envio>();
  for (const v of envios) if (['enviado', 'simulado'].includes(v.estado) && (!ultimoEnvio.has(v.est) || String(v.fecha) > String(ultimoEnvio.get(v.est)!.fecha))) ultimoEnvio.set(v.est, v);
  const estudiantes: EstudianteVista[] = construirEstudiantes(grupos, notas, casos).map(e => {
    const v = ultimoEnvio.get(e.est);
    if (!v) return e;
    return e.estado === 'attention'
      ? { ...e, ultimoEnvio: v, estado: 'following' as Clasificacion, motivo: `Mensaje enviado a ${(destinatarioLabels[v.destinatario] ?? v.destinatario).toLowerCase()} con tu aprobación · ${e.motivo}` }
      : { ...e, ultimoEnvio: v };
  });
  const reintentar = () => { reloadNotas(); void reloadPanel(); };
  // Solo se muestran números cuando llegaron las tres fuentes: casos, notas e historial (sin parpadeo 5 → 35 → 29).
  const cargando = (loading && !panel) || (!!panel && (notasLoading || !historialListo));
  return { panel, grupos, casos, estudiantes, cargando, error, notasError, reintentar };
}
