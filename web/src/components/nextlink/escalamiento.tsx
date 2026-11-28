import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { handleApiError, useLive } from '@/components/nextlink/shell';
import {
  abrirCaso, abrirCasoDemo, casoDemoAbierto, confirmarEscalamiento, consultarEscalamiento, etapaDemoActual, registrarEtapaDemo, siguienteEtapaDemo,
  type DestinoEscalamiento,
} from '@/lib/escalamiento';

const labels = { coordinacion: 'Coordinación de área', dece: 'DECE' };

export function Escalamiento({ est, casoId, grupoId, cerrado = false }: {
  est: string; casoId?: string | undefined; grupoId?: number | undefined; cerrado?: boolean;
}) {
  const { live, reloadPanel } = useLive();
  const [abiertoDemo, setAbiertoDemo] = useState(false);
  const [nuevoCaso, setNuevoCaso] = useState<string>();
  const activoId = casoId ?? nuevoCaso;
  const abierto = live ? Boolean(activoId) : abiertoDemo;
  const [etapa, setEtapa] = useState('Docente');
  const [destino, setDestino] = useState<DestinoEscalamiento | null>(null);
  const [pendiente, setPendiente] = useState<DestinoEscalamiento | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');
  const enCurso = useRef(false);

  useEffect(() => {
    let vigente = true;
    if (!live) {
      const abierto = casoDemoAbierto(est);
      const siguiente = abierto ? siguienteEtapaDemo(est) : null;
      setAbiertoDemo(abierto);
      setDestino(siguiente);
      setEtapa(siguiente === 'dece' ? labels.coordinacion : siguiente === 'coordinacion'
        ? 'Representante avisado' : abierto && etapaDemoActual(est) === 'dece' ? 'DECE' : 'Docente');
      setCargando(false);
    } else if (activoId) {
      setCargando(true);
      consultarEscalamiento(activoId, est).then(r => {
        if (!vigente) return;
        setDestino(r.disponible);
        setEtapa(r.etapa === 5 ? 'DECE' : r.disponible === 'coordinacion' ? 'Representante avisado'
          : r.etapa === 3 ? labels.coordinacion : r.etapa === 4 ? 'Representante' : r.etapa === 2 ? 'Mentoría' : 'Docente');
        if (r.despacho_pendiente) setAviso('Hay un despacho en revisión. Consulta la bitácora antes de volver a intentar.');
      }).catch(e => {
        if (vigente) setAviso(errorSeguimiento(e));
      }).finally(() => {
        if (vigente) setCargando(false);
      });
    } else {
      setCargando(false);
    }
    return () => { vigente = false; };
  }, [activoId, est, live]);

  async function iniciar() {
    if (enCurso.current || abierto) return;
    enCurso.current = true;
    setEnviando(true);
    setAviso('');
    try {
      if (!live) {
        abrirCasoDemo(est);
        setAbiertoDemo(true);
        setDestino(siguienteEtapaDemo(est));
        if (etapaDemoActual(est) === 'representante') setEtapa('Representante avisado');
      } else if (grupoId !== undefined) {
        const r = await abrirCaso(est, grupoId);
        setNuevoCaso(r.caso_id);
        await reloadPanel();
      }
    } catch (e) {
      setAviso(errorSeguimiento(e));
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  async function confirmar(etapa: DestinoEscalamiento) {
    if (enCurso.current || etapa !== destino) return;
    enCurso.current = true;
    setEnviando(true);
    setAviso('');
    try {
      if (!live) {
        registrarEtapaDemo(est, etapa);
        setDestino(siguienteEtapaDemo(est));
        setEtapa(labels[etapa]);
        setAviso(`Escalamiento simulado a ${labels[etapa]}.`);
      } else if (activoId) {
        const resultado = await confirmarEscalamiento(activoId, est, etapa);
        if (resultado.estado === 'enviado') {
          setEtapa(labels[etapa]);
          setDestino(null);
          const actualizado = await consultarEscalamiento(activoId, est);
          setDestino(actualizado.disponible);
          setAviso(`Se registró el envío a ${labels[etapa]}.`);
          await reloadPanel();
        } else {
          setAviso('El envío se simuló. El caso sigue en la misma etapa.');
        }
      }
    } catch (e) {
      setAviso(errorSeguimiento(e));
    } finally {
      setEnviando(false);
      enCurso.current = false;
    }
  }

  return <section className="detail-section">
    <h2 className="section-heading">Seguimiento del caso</h2>
    <p className="mt-3 text-sm font-medium">Estado: {abierto ? 'Caso abierto' : cerrado ? 'Caso cerrado' : 'Sin caso abierto'}</p>
    {abierto && <p className="mt-1 text-xs text-muted-foreground">Etapa actual: {etapa}</p>}
    {!abierto && (!live || grupoId !== undefined) && <Button className="mt-4" disabled={cargando || enviando} onClick={() => void iniciar()}>
      {enviando ? 'Abriendo…' : 'Abrir caso'}
    </Button>}
    {!live && <p className="mt-2 text-xs text-muted-foreground">Modo demo. Los envíos son simulados.</p>}
    {cargando && <p role="status" className="mt-3 text-xs">Comprobando el seguimiento…</p>}
    {aviso && <p role="status" className="mt-3 text-xs">{aviso}</p>}
    {abierto && !cargando && !destino && !aviso && <p className="mt-3 text-xs text-muted-foreground">
      {etapa === 'DECE' ? 'DECE es la última etapa.' : 'Para escalar a Coordinación, primero debe constar un envío al representante de este estudiante.'}
    </p>}
    {abierto && !cargando && destino && <Button className="mt-4" variant="outline" disabled={enviando} onClick={() => setPendiente(destino)}>
      {enviando ? 'Enviando…' : `Escalar a ${labels[destino]}`}
    </Button>}
    <AlertDialog open={pendiente !== null} onOpenChange={open => { if (!open) setPendiente(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Escalar a {pendiente ? labels[pendiente] : ''}?</AlertDialogTitle>
          <AlertDialogDescription>
            Confirma que revisaste el progreso de {est} después del aviso anterior y que todavía no observas mejoría.
            {pendiente === 'dece' && ' Esta es la última etapa del seguimiento.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => { if (pendiente) void confirmar(pendiente); }}>
            Confirmar que no hay mejoría
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

function errorSeguimiento(error: unknown) {
  const mensaje = handleApiError(error);
  return /^Acción no válida/i.test(mensaje)
    ? 'El servidor n8n todavía no tiene habilitada esta acción de seguimiento.'
    : mensaje;
}
