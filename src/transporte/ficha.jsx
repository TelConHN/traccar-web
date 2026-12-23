// Lo que comparten los dos expedientes (pasajero y conductor): el encabezado con «volver», las
// tarjetas, la fila de un horario y cómo se escriben los días y las fechas.
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Vehiculo } from '../servicios/dibujos';
import { Cara } from '../servicios/panel';

const NOMBRE_DIA = { 1: 'lun', 2: 'mar', 3: 'mié', 4: 'jue', 5: 'vie', 6: 'sáb', 7: 'dom' };

/// Los días como se leen: «lun a vie», «lun, mié, vie», «todos los días».
export const diasTexto = (dias) => {
  const d = [...dias].sort();
  if (d.length === 7) return 'todos los días';
  if (d.join() === '1,2,3,4,5') return 'lun a vie';
  return d.map((x) => NOMBRE_DIA[x]).join(', ');
};

/// «2026-12-18» → «vie, 18 dic». A mediodía: a medianoche UTC en Honduras todavía es el día antes.
export const diaTexto = (f) =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-HN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

export const momentoTexto = (iso) =>
  new Date(iso).toLocaleString('es-HN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const horaTexto = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }) : '—';

/// El mismo bus dibujado de «Ahora»: donde está, se habla de un bus.
export const IconoBus = ({ size = 40 }) => <Vehiculo gente={2} ancho={size * 1.5} />;

/// `persona`: si es de alguien, su cara al lado del nombre (la misma de «Ahora»).
export const Encabezado = ({ volver, onVolver, titulo, detalle, acciones, persona }) => (
  <Box sx={{ mb: 2 }}>
    <Button size="small" startIcon={<ArrowBackIcon />} onClick={onVolver} sx={{ ml: -0.5, mb: 1 }}>
      {volver}
    </Button>
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
        {persona && titulo && <Cara persona={persona} lado={52} />}
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="h5"
            component="h1"
            sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}
          >
            {titulo}
          </Typography>
          {detalle && <Typography sx={{ color: 'text.secondary' }}>{detalle}</Typography>}
        </Box>
      </Stack>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', flexShrink: 0 }}>
        {acciones}
      </Stack>
    </Stack>
  </Box>
);

/// Dos columnas en la computadora, una en el teléfono.
export const Tarjetas = ({ children }) => (
  <Box
    sx={{
      display: 'grid',
      gap: 2,
      alignItems: 'start',
      gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
    }}
  >
    {children}
  </Box>
);

export const Tarjeta = ({ titulo, detalle, ancha, children }) => (
  <Paper
    variant="outlined"
    component="section"
    sx={{ p: 2, ...(ancha && { gridColumn: { md: '1 / -1' } }) }}
  >
    <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
      {titulo}
    </Typography>
    {detalle && (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {detalle}
      </Typography>
    )}
    <Box sx={{ mt: 1.5 }}>{children}</Box>
  </Paper>
);

/// Una línea del historial: la fecha a la izquierda y lo que pasó al lado.
export const FilaHistorial = ({ cuando, titulo, detalle, derecha, onClick }) => (
  <Stack
    direction="row"
    spacing={1.5}
    {...(onClick && { component: 'button', type: 'button', onClick })}
    sx={{
      width: '100%',
      py: 1,
      px: 0,
      border: 0,
      borderTop: 1,
      borderColor: 'divider',
      background: 'none',
      color: 'inherit',
      font: 'inherit',
      textAlign: 'left',
      alignItems: 'flex-start',
      '&:first-of-type': { borderTop: 0 },
      ...(onClick && { cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }),
    }}
  >
    <Typography variant="body2" sx={{ color: 'text.secondary', width: 92, flexShrink: 0 }}>
      {cuando}
    </Typography>
    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
      <Typography variant="body2" component="div" sx={{ overflowWrap: 'anywhere' }}>
        {titulo}
      </Typography>
      {detalle && (
        <Typography variant="caption" component="div" sx={{ color: 'text.secondary' }}>
          {detalle}
        </Typography>
      )}
    </Box>
    {derecha}
  </Stack>
);
