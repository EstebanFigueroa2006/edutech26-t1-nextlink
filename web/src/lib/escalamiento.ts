import { callApi } from '@/lib/nextlink';

export type DestinoEscalamiento = 'coordinacion' | 'dece';
type EtapaDemo = 'representante' | DestinoEscalamiento;

export function abrirCaso(est: string, grupoId: number) {
  return callApi<{ caso_id: string }>('abrir_caso', { est, grupo_id: grupoId });
}

export function consultarEscalamiento(casoId: string, est: string) {
  return callApi<{ disponible: DestinoEscalamiento | null; etapa: number | null; despacho_pendiente: boolean }>(
    'estado_escalamiento', { caso_id: casoId, est },
  );
}

export function confirmarEscalamiento(casoId: string, est: string, destino: DestinoEscalamiento) {
  return callApi<{ estado: 'enviado' | 'simulado' }>('escalar', {
    caso_id: casoId, est, destino, confirmado: true, sin_mejoria: true,
  });
}

const claveDemo = (est: string) => 'nextlink.demo.escalamiento.' + est;

export function registrarEtapaDemo(est: string, etapa: EtapaDemo) {
  const clave = claveDemo(est);
  if (etapa === 'representante' && sessionStorage.getItem(clave)) return;
  sessionStorage.setItem(clave, etapa);
}

export function etapaDemoActual(est: string) {
  return sessionStorage.getItem(claveDemo(est));
}

export function siguienteEtapaDemo(est: string): DestinoEscalamiento | null {
  const etapa = etapaDemoActual(est);
  return etapa === 'representante' ? 'coordinacion' : etapa === 'coordinacion' ? 'dece' : null;
}

export function casoDemoAbierto(est: string) {
  return sessionStorage.getItem(claveDemo(est) + '.abierto') === 'true';
}

export function abrirCasoDemo(est: string) {
  sessionStorage.setItem(claveDemo(est) + '.abierto', 'true');
}
