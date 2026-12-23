// «Hoy no va»: elegir el día y el viaje, confirmar, y poder deshacerlo hasta que pase el bus.
//
// La usan la familia, en la página de su enlace, y la escuela, en el expediente. Es la misma
// pantalla a propósito: cuando una familia llama por teléfono, los dos miran lo mismo.
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import EventBusyIcon from '@mui/icons-material/EventBusy';

/// «Hoy», «Mañana», «mié, 23 dic».
const nombreDia = (d) => {
  if (d.dias === 0) return 'Hoy';
  if (d.dias === 1) return 'Mañana';
  const texto = new Date(`${d.fecha}T12:00:00-06:00`).toLocaleDateString('es-HN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Tegucigalpa',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const viajeTexto = (v) => `${v.sentido} de las ${v.hora}`;

const Opcion = ({ elegida, onClick, children }) => (
  <Button
    variant={elegida ? 'contained' : 'outlined'}
    aria-pressed={elegida}
    onClick={onClick}
    sx={{ minHeight: 48, textTransform: 'none' }}
  >
    {children}
  </Button>
);

const Pregunta = ({ titulo, children }) => (
  <Box role="group" aria-label={titulo}>
    <Typography sx={{ fontWeight: 600, mb: 1 }}>{titulo}</Typography>
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      {children}
    </Stack>
  </Box>
);

/**
 *   dias      — lo que manda el servidor: `[{ fecha, dias, viajes: [{ turnoId, hora, sentido, noVa, paso }] }]`.
 *   onCambiar — `({ fecha, turnoId, noVa }) => Promise`; si falla, el mensaje se muestra acá.
 *   yo        — quien lee es quien viaja («Hoy no voy»), y no su familia.
 */
const AvisarAusencia = ({ dias, nombre, yo = false, onCambiar }) => {
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(null);
  const [turnoId, setTurnoId] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  const libres = dias
    .map((d) => ({ ...d, viajes: d.viajes.filter((v) => !v.paso && !v.noVa) }))
    .filter((d) => d.viajes.length > 0);
  const avisados = dias.filter((d) => d.viajes.some((v) => v.noVa));
  const va = yo ? 'voy' : 'va';
  const elegido = libres.find((d) => d.fecha === fecha) ?? libres[0];
  const viaje = elegido?.viajes.find((v) => v.turnoId === turnoId);

  const cambiar = async (datos) => {
    setOcupado(true);
    setError('');
    try {
      await onCambiar(datos);
      setAbierto(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const abrir = () => {
    setFecha(null);
    setTurnoId(null);
    setError('');
    setAbierto(true);
  };

  if (dias.length === 0) return null;
  return (
    <Stack spacing={1}>
      {avisados.map((d) => {
        const noVa = d.viajes.filter((v) => v.noVa);
        const seDeshace = noVa.some((v) => !v.paso);
        return (
          <Alert
            key={d.fecha}
            severity="info"
            icon={<EventBusyIcon />}
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            action={
              seDeshace && (
                <Button
                  color="inherit"
                  disabled={ocupado}
                  onClick={() => cambiar({ fecha: d.fecha, turnoId: null, noVa: false })}
                >
                  Deshacer
                </Button>
              )
            }
          >
            <strong>
              {nombreDia(d)} no {va}
            </strong>
            {d.viajes.length > 1 &&
              (noVa.length === d.viajes.length
                ? ', en todo el día'
                : `: ${noVa.map(viajeTexto).join(', ')}`)}
            . {seDeshace ? 'El conductor lo ve en su lista.' : 'El bus ya pasó.'}
          </Alert>
        );
      })}
      {error && !abierto && <Alert severity="error">{error}</Alert>}
      {libres.length > 0 && (
        <Button
          variant="outlined"
          startIcon={<EventBusyIcon />}
          onClick={abrir}
          sx={{ minHeight: 48, alignSelf: { sm: 'flex-start' } }}
        >
          {avisados.length > 0
            ? 'Avisar otro día'
            : libres[0].dias === 0
              ? `Hoy no ${va}`
              : `Avisar que no ${va}`}
        </Button>
      )}

      <Dialog open={abierto} onClose={() => setAbierto(false)} fullWidth maxWidth="xs">
        <DialogTitle>{yo ? 'Avisar que no vas' : `Avisar que ${nombre} no va`}</DialogTitle>
        {elegido && (
          <DialogContent>
            <Stack spacing={2.5}>
              <Pregunta titulo="¿Qué día?">
                {libres.map((d) => (
                  <Opcion
                    key={d.fecha}
                    elegida={d.fecha === elegido.fecha}
                    onClick={() => {
                      setFecha(d.fecha);
                      setTurnoId(null);
                    }}
                  >
                    {nombreDia(d)}
                  </Opcion>
                ))}
              </Pregunta>
              {elegido.viajes.length > 1 && (
                <Pregunta titulo="¿Qué viaje?">
                  <Opcion elegida={!viaje} onClick={() => setTurnoId(null)}>
                    Todo el día
                  </Opcion>
                  {elegido.viajes.map((v) => (
                    <Opcion
                      key={v.turnoId}
                      elegida={v.turnoId === viaje?.turnoId}
                      onClick={() => setTurnoId(v.turnoId)}
                    >
                      {viajeTexto(v)}
                    </Opcion>
                  ))}
                </Pregunta>
              )}
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                El conductor lo ve en su lista. Se puede deshacer hasta que el bus pase por la
                parada.
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setAbierto(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={ocupado || !elegido}
            onClick={() =>
              cambiar({ fecha: elegido.fecha, turnoId: viaje?.turnoId ?? null, noVa: true })
            }
          >
            {elegido ? `Avisar: ${nombreDia(elegido).toLowerCase()} no ${va}` : 'Avisar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

export default AvisarAusencia;
