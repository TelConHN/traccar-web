// La guía de primeros pasos, arriba de cada sección mientras falte algo por armar.
//
// Los pasos se hacen en secciones distintas. Antes, al guardar el recorrido, la pantalla se quedaba
// en el recorrido y nada decía que faltaba ponerle bus y hora: había que volver a «Ahora» y buscar el
// siguiente. Ahora la guía va con la persona: dice en qué paso está y, al terminarlo, trae el botón
// del que sigue.
//
// Lo hecho se cuenta de los datos (`preparacion` de GET /hoy), no de una bandera: si se borra el
// único horario, el paso vuelve a aparecer.
import { createContext, use, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Button, Stack, Typography } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { PasosAsistente } from '../rutas/visual';
import { OPERACIONES } from './operaciones';
import { rutaDe, seccionDe } from './secciones';
import transporteApi from './api';

/// Lo que muestra la guía, para las secciones: con `manda`, el botón amarillo es el de la guía y el
/// de la sección pasa a borde. `preparacion` dice cuánto hay armado (ver GET /hoy).
export const GuiaContext = createContext({ manda: false, preparacion: null });
export const useGuia = () => use(GuiaContext);

export const pasoHecho = (paso, preparacion) => (preparacion?.[paso.mide ?? paso.seccion] ?? 0) > 0;

/// Ir a hacer un paso: `nuevo` le dice a la sección que abra el formulario de una vez.
export const irAlPaso = (navigate, paso) =>
  navigate(paso.directo ?? rutaDe(paso.seccion), { state: { nuevo: true } });

const GuiaPasos = ({ operacion, onEstado }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [preparacion, setPreparacion] = useState(null);
  // Vio pasos pendientes en esta visita: al completar el último se le dice que terminó. A quien
  // ya tenía todo armado no se le muestra nada.
  const [acompana, setAcompana] = useState(false);

  const { pasos } = OPERACIONES[operacion];
  useEffect(() => {
    let vivo = true;
    const mirar = async () => {
      try {
        const { preparacion: p } = await transporteApi.hoy();
        if (!vivo || !p) return;
        setPreparacion(p);
        if (pasos.some((x) => !pasoHecho(x, p))) setAcompana(true);
      } catch {
        // Sin la guía la sección sirve igual.
      }
    };
    mirar();
    window.addEventListener('transporte:cambio', mirar);
    return () => {
      vivo = false;
      window.removeEventListener('transporte:cambio', mirar);
    };
  }, [pasos]);

  const i = pasos.findIndex((p) => !pasoHecho(p, preparacion));
  const termino = i < 0;
  const paso = pasos[i];
  const enElPaso = !termino && seccionDe(pathname).clave === paso?.seccion;
  // Armando el recorrido ya hay una barra de pasos propia: dos seguidas no se entienden.
  const armando = pathname.startsWith('/transporte/recorridos/nueva');
  // Solo «manda» mientras pide ir a otro paso: al terminar, «Ver mis buses» no compite con nada.
  const manda = Boolean(preparacion && acompana && !armando && !enElPaso && !termino);
  useEffect(() => {
    onEstado?.({ manda, preparacion });
  }, [onEstado, manda, preparacion]);
  useEffect(() => () => onEstado?.({ manda: false, preparacion: null }), [onEstado]);

  if (!preparacion || !acompana) return null;
  const anterior = i > 0 ? pasos[i - 1] : null;

  let titulo = termino ? 'Todo listo' : paso.titulo;
  if (enElPaso) titulo = `Paso ${i + 1} de ${pasos.length}: ${paso.titulo.toLowerCase()}`;
  else if (anterior) titulo = `Listo. Ahora: ${paso.titulo.toLowerCase()}`;
  const detalle = termino
    ? 'Desde ahora, en «Ahora» ves por dónde va cada bus y qué necesita atención.'
    : paso.detalle;

  if (armando) {
    if (!enElPaso) return null;
    return (
      <Typography
        variant="body2"
        sx={{
          flexShrink: 0,
          px: 2,
          py: 1,
          color: 'text.secondary',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        Paso {i + 1} de {pasos.length} para empezar. Después: {pasos[i + 1]?.corto.toLowerCase()}.
      </Typography>
    );
  }

  return (
    <Box
      component="section"
      aria-label="Primeros pasos"
      sx={{
        flexShrink: 0,
        px: { xs: 2, md: 3 },
        pt: 2,
        pb: 1.5,
        bgcolor: 'action.hover',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <PasosAsistente pasos={pasos.map((p) => p.corto)} actual={termino ? pasos.length : i} />
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{
          alignItems: { xs: 'stretch', sm: 'center' },
          justifyContent: 'space-between',
          mt: 1.5,
        }}
      >
        <Box role="status">
          <Typography sx={{ fontWeight: 700 }}>{titulo}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 640 }}>
            {detalle}
          </Typography>
        </Box>
        {!enElPaso && (
          <Button
            variant="contained"
            endIcon={<ArrowForwardIcon />}
            onClick={() => (termino ? navigate('/transporte') : irAlPaso(navigate, paso))}
            sx={{ flexShrink: 0 }}
          >
            {termino ? 'Ver mis buses' : 'Seguir'}
          </Button>
        )}
      </Stack>
    </Box>
  );
};

export default GuiaPasos;
