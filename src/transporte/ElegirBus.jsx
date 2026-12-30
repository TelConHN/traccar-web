// En qué bus va y dónde sube. Se pregunta en el orden en que lo piensa una persona: el bus, el
// viaje si ese bus hace más de uno, y la parada.
//
// Antes se elegía un «horario» —«06:00–07:30 · Ruta 3 · Ida»— y el bus no aparecía en ningún lado:
// se guardaba a un estudiante sin saber en cuál iba.
import { Box, IconButton, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { diasTexto } from './ficha';

export const SIN_BUS = { turnoId: '', paradaId: '' };

///   valor: { turnoId, paradaId }
///   opciones: los viajes de la cuenta, cada uno con su bus, conductor, horario y paradas
const ElegirBus = ({ valor, opciones, palabras, onCambio, onQuitar }) => {
  const elegida = opciones.find((o) => o.id === valor.turnoId);
  const busId = elegida?.busId ?? '';
  const delBus = opciones.filter((o) => o.busId === busId);
  const buses = [...new Map(opciones.map((o) => [o.busId, o])).values()].sort((a, b) =>
    a.bus.localeCompare(b.bus, 'es', { numeric: true }),
  );
  const vanEn = (id) => opciones.filter((o) => o.busId === id).reduce((n, o) => n + o.pasajeros, 0);
  const cuantos = (id) => {
    const n = vanEn(id);
    return n === 1 ? `va 1 ${palabras.singular}` : `van ${n} ${palabras.plural.toLowerCase()}`;
  };

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <TextField
            data-aprender="bus"
            select
            fullWidth
            size="small"
            label="Bus"
            value={busId}
            onChange={(e) => {
              const primera = opciones.find((o) => o.busId === e.target.value);
              onCambio({ turnoId: primera.id, paradaId: '' });
            }}
            slotProps={{
              select: { renderValue: (id) => buses.find((b) => b.busId === id)?.bus },
            }}
          >
            {buses.map((b) => (
              <MenuItem key={b.busId} value={b.busId}>
                <Box sx={{ minWidth: 0, whiteSpace: 'normal' }}>
                  <Typography sx={{ fontWeight: 600 }}>{b.bus}</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {b.conductor ? `Lo maneja ${b.conductor}` : 'Sin conductor'} ·{' '}
                    {cuantos(b.busId)}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </TextField>
          <IconButton onClick={onQuitar} aria-label="Quitar este bus">
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Stack>

        {elegida && (
          <>
            {delBus.length > 1 ? (
              <TextField
                select
                size="small"
                label="Viaje"
                value={valor.turnoId}
                onChange={(e) => onCambio({ turnoId: e.target.value, paradaId: '' })}
              >
                {delBus.map((o) => (
                  <MenuItem key={o.id} value={o.id} sx={{ whiteSpace: 'normal' }}>
                    {o.horaInicio}–{o.horaFin} · {o.recorrido}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {delBus.length === 1 &&
                `${elegida.recorrido} · ${elegida.horaInicio}–${elegida.horaFin}, `}
              {diasTexto(elegida.diasSemana)} ·{' '}
              {elegida.conductor ? `lo maneja ${elegida.conductor}` : 'sin conductor todavía'}
            </Typography>
            <TextField
              data-aprender="parada"
              select
              size="small"
              label="Parada donde sube"
              value={valor.paradaId}
              onChange={(e) => onCambio({ ...valor, paradaId: e.target.value })}
            >
              {elegida.paradas.map((p) => (
                <MenuItem key={p.id} value={p.id} sx={{ whiteSpace: 'normal' }}>
                  {p.orden}. {p.nombre}
                </MenuItem>
              ))}
            </TextField>
          </>
        )}
      </Stack>
    </Paper>
  );
};

export default ElegirBus;
