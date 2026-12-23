// Equipos GPS: si el GPS de cada bus reporta con la frecuencia necesaria, y qué se puede
// evaluar por eso. Se mide cada día con las posiciones reales del bus (TRANSPORTE.md §2).
//
// El nivel de intervalo que se le pidió al equipo y si lo aplicó viven en el panel admin
// (Configuración → Intervalo de equipos): este servicio no lee la zona de facturación a
// propósito, así que acá se dice y se manda ahí.
import { useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  Paper,
  Stack,
  useMediaQuery,
} from '@mui/material';
import { useEffectAsync } from '../reactHelper';
import { APTITUD } from './ViajeDetalle';
import transporteApi from './api';
import Espera from '../servicios/Espera';

const Equipos = ({ perfil }) => {
  const telefono = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const [equipos, setEquipos] = useState(null);
  const [error, setError] = useState('');

  useEffectAsync(async () => {
    try {
      setEquipos(await transporteApi.equipos());
    } catch (e) {
      setError(e.message);
    }
  }, [perfil?.clienteElegido?.id]);

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Typography
        variant="h5"
        component="h1"
        sx={{
          fontWeight: 600,
        }}
      >
        Equipos GPS
      </Typography>
      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary',
          mb: 2,
        }}
      >
        Si el GPS de cada bus manda su posición con la frecuencia que hace falta para avisarte. Si
        uno sale en naranja varios días seguidos, escribinos: hay que revisarlo.
      </Typography>
      {!equipos && !error && <Espera />}
      {error && <Alert severity="error">{error}</Alert>}
      {equipos && telefono && (
        <Stack spacing={1.5}>
          {equipos.map((e) => (
            <Paper key={e.traccarDeviceId} variant="outlined" sx={{ p: 1.5 }}>
              <Stack
                direction="row"
                useFlexGap
                sx={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  columnGap: 1,
                  rowGap: 0.5,
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                  }}
                >
                  {e.nombre}
                </Typography>
                {e.aptitud && (
                  <Chip
                    size="small"
                    color={APTITUD[e.aptitud.nivel]?.color}
                    label={APTITUD[e.aptitud.nivel]?.texto ?? e.aptitud.nivel}
                  />
                )}
              </Stack>
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                  mt: 0.5,
                }}
              >
                {e.aptitud
                  ? `Reporta cada ${e.aptitud.medianaSeg} s · ${e.turnos} ${e.turnos === 1 ? 'horario' : 'horarios'}`
                  : `Todavía sin medir (se mide al correr un horario) · ${e.turnos} ${e.turnos === 1 ? 'horario' : 'horarios'}`}
              </Typography>
            </Paper>
          ))}
        </Stack>
      )}
      {equipos && !telefono && (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Bus</TableCell>
              <TableCell>¿Funciona bien?</TableCell>
              <TableCell align="right">Manda su posición cada</TableCell>
              <TableCell align="right">Horarios</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {equipos.map((e) => (
              <TableRow key={e.traccarDeviceId} hover>
                <TableCell>{e.nombre}</TableCell>
                <TableCell>
                  {e.aptitud ? (
                    <Chip
                      size="small"
                      color={APTITUD[e.aptitud.nivel]?.color}
                      label={APTITUD[e.aptitud.nivel]?.texto ?? e.aptitud.nivel}
                    />
                  ) : (
                    <Typography
                      variant="caption"
                      sx={{
                        color: 'text.secondary',
                      }}
                    >
                      Todavía sin medir (se mide al correr un horario)
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right">{e.aptitud ? `${e.aptitud.medianaSeg} s` : '—'}</TableCell>
                <TableCell align="right">{e.turnos}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
};

export default Equipos;
