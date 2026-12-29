// Lo que se hace con muchas personas a la vez: cambiar de grupo, de bus o dar de baja. Es lo que hace
// falta al cambiar de año, y una por una con cientos de estudiantes no lo termina nadie.
import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import transporteApi from './api';

const POR_NOMBRE = 'por-nombre';

const VariosPasajeros = ({
  elegidos,
  filtrados,
  palabras,
  grupos,
  opciones,
  confirmar,
  onElegir,
  onCerrar,
  onListo,
}) => {
  const [dialogo, setDialogo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const n = elegidos.length;
  const cuantos = `${n} ${(n === 1 ? palabras.singular : palabras.plural).toLowerCase()}`;
  const todos = filtrados.length > 0 && filtrados.every((p) => elegidos.includes(p));

  const mandar = async (datos, texto) => {
    setGuardando(true);
    setError('');
    try {
      const r = await transporteApi.pasajerosEnLote({ ids: elegidos.map((p) => p.id), ...datos });
      setDialogo(null);
      onListo(texto(r.hechos), r.pendientes);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const darDeBaja = async () => {
    const ok = await confirmar({
      titulo: `Dar de baja a ${cuantos}`,
      detalle: `Dejan de aparecer en la lista y en la del conductor, y su enlace para seguir el bus se corta al instante.`,
      accion: `Dar de baja a ${n}`,
    });
    if (ok) mandar({ accion: 'baja' }, (h) => `Listo: ${h} de baja.`);
  };

  // De qué horarios se los puede sacar: solo los que alguno de los elegidos tiene.
  const suyos = opciones.filter((o) =>
    elegidos.some((p) => p.asignaciones.some((a) => a.turnoId === o.id)),
  );
  const sinBus = elegidos.some((p) => p.asignaciones.length === 0);
  const abrirHorario = () =>
    setDialogo({
      tipo: 'horario',
      desde: suyos.length === 1 && !sinBus ? suyos[0].id : '',
      hacia: '',
      parada: POR_NOMBRE,
    });
  const hacia = opciones.find((o) => o.id === dialogo?.hacia);
  // Quien no tenía bus no tiene una parada que buscar en el horario nuevo.
  const faltaParada = dialogo?.desde === 'ninguno' && dialogo?.parada === POR_NOMBRE;

  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5, position: 'sticky', top: 0, zIndex: 2 }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography sx={{ fontWeight: 700, mr: 1 }} aria-live="polite">
          {n === 0 ? 'Marcá a quiénes' : `${cuantos}`}
        </Typography>
        <Button disabled={!filtrados.length} onClick={() => onElegir(todos ? [] : filtrados)}>
          {todos
            ? 'Quitar la marca'
            : filtrados.length === 1
              ? 'Marcar al de la lista'
              : `Marcar a los ${filtrados.length} de la lista`}
        </Button>
        <Button
          variant="outlined"
          disabled={!n || guardando}
          onClick={() => setDialogo({ tipo: 'grupo', grupo: '' })}
        >
          Cambiar de grupo
        </Button>
        <Button
          variant="outlined"
          disabled={!n || guardando || !opciones.length}
          onClick={abrirHorario}
        >
          Cambiar de bus
        </Button>
        <Button variant="outlined" color="error" disabled={!n || guardando} onClick={darDeBaja}>
          Dar de baja
        </Button>
        <Button onClick={onCerrar}>Terminar</Button>
      </Stack>
      {error && !dialogo && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}

      <Dialog open={Boolean(dialogo)} onClose={() => setDialogo(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {dialogo?.tipo === 'grupo' ? 'Cambiar de grupo' : 'Cambiar de bus'} · {cuantos}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dialogo?.tipo === 'grupo' && (
              <TextField
                select
                label="Grupo nuevo"
                value={dialogo.grupo}
                onChange={(e) => setDialogo({ ...dialogo, grupo: e.target.value })}
              >
                {grupos.map((g) => (
                  <MenuItem key={g.id} value={g.id}>
                    {g.nombre}
                  </MenuItem>
                ))}
                <MenuItem value="ninguno">Sin grupo</MenuItem>
              </TextField>
            )}
            {dialogo?.tipo === 'horario' && (
              <>
                <TextField
                  select
                  label="Horario que dejan"
                  value={dialogo.desde}
                  onChange={(e) => setDialogo({ ...dialogo, desde: e.target.value })}
                >
                  {suyos.map((o) => (
                    <MenuItem key={o.id} value={o.id}>
                      {o.bus} · {o.nombre}
                    </MenuItem>
                  ))}
                  <MenuItem value="ninguno">Ninguno: solo agregar el nuevo</MenuItem>
                </TextField>
                <TextField
                  select
                  label="Horario nuevo"
                  value={dialogo.hacia}
                  onChange={(e) =>
                    setDialogo({ ...dialogo, hacia: e.target.value, parada: POR_NOMBRE })
                  }
                >
                  {opciones
                    .filter((o) => o.id !== dialogo.desde)
                    .map((o) => (
                      <MenuItem key={o.id} value={o.id}>
                        {o.bus} · {o.nombre}
                      </MenuItem>
                    ))}
                </TextField>
                {hacia && (
                  <TextField
                    select
                    label="Dónde suben"
                    value={dialogo.parada}
                    onChange={(e) => setDialogo({ ...dialogo, parada: e.target.value })}
                    helperText={
                      faltaParada
                        ? 'Elegí la parada: no dejan ningún horario del que tomarla.'
                        : dialogo.parada === POR_NOMBRE
                          ? 'A quien le quede a más de 500 m no se le cambia nada y te decimos quién es.'
                          : 'Todos los marcados suben en esta parada.'
                    }
                  >
                    <MenuItem value={POR_NOMBRE}>
                      En la misma parada de ahora, o la más cercana
                    </MenuItem>
                    {hacia.paradas.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.nombre}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </>
            )}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogo(null)}>Cancelar</Button>
          {dialogo?.tipo === 'grupo' ? (
            <Button
              variant="contained"
              disabled={guardando || !dialogo.grupo}
              onClick={() =>
                mandar(
                  { accion: 'grupo', grupoId: dialogo.grupo === 'ninguno' ? null : dialogo.grupo },
                  (h) => `Listo: ${h} ${h === 1 ? 'cambió' : 'cambiaron'} de grupo.`,
                )
              }
            >
              Cambiar
            </Button>
          ) : (
            <Button
              variant="contained"
              disabled={guardando || !dialogo?.desde || !dialogo?.hacia || faltaParada}
              onClick={() =>
                mandar(
                  {
                    accion: 'horario',
                    desdeTurnoId: dialogo.desde === 'ninguno' ? null : dialogo.desde,
                    haciaTurnoId: dialogo.hacia,
                    paradaId: dialogo.parada === POR_NOMBRE ? null : dialogo.parada,
                  },
                  (h) => `Listo: ${h} ${h === 1 ? 'cambió' : 'cambiaron'} de bus.`,
                )
              }
            >
              Cambiar
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default VariosPasajeros;
