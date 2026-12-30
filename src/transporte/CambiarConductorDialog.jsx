// ¿Quién maneja este bus? Se elige a la persona y listo: sin volver a pedir recorrido, días y horas.
//
// Si el bus hace varios viajes en el día se puede cambiar solo uno —alguien cubre la tarde— o
// todos. El servidor no deja poner a la misma persona en dos buses a la misma hora.
import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material';
import transporteApi from './api';
import { diasTexto } from './ficha';
import { PasoDePractica } from '../practica/Practica';

///   bus: { nombre, turnos: [...] } o null (cerrado)
const CambiarConductorDialog = ({ bus, conductores, onCerrar, onListo }) => {
  const [elegido, setElegido] = useState('');
  const [marcados, setMarcados] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!bus) return;
    const [primero] = bus.turnos;
    setElegido(primero?.conductorUserId ? String(primero.conductorUserId) : '');
    setMarcados(bus.turnos.map((t) => t.id));
    setError('');
  }, [bus]);

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      for (const id of marcados) {
        await transporteApi.cambiarConductor(id, elegido ? Number(elegido) : null);
      }
      onCerrar();
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
      // También si falló a la mitad: los viajes que sí se cambiaron tienen que verse.
      onListo();
    }
  };

  return (
    <Dialog open={Boolean(bus)} onClose={onCerrar} fullWidth maxWidth="xs">
      <DialogTitle>¿Quién maneja {bus?.nombre}?</DialogTitle>
      <DialogContent>
        <PasoDePractica />
        {conductores.length === 0 && (
          <Alert severity="info">Todavía no hay conductores. Creá el primero y volvé acá.</Alert>
        )}
        <RadioGroup
          data-aprender="elegir-conductor"
          data-bus={bus?.turnos[0]?.traccarDeviceId}
          value={elegido}
          onChange={(e) => setElegido(e.target.value)}
        >
          {conductores.map((c) => (
            <FormControlLabel
              key={c.id}
              data-aprender={`conductor-${c.id}`}
              value={String(c.id)}
              control={<Radio />}
              label={c.nombre}
              sx={{ minHeight: 48 }}
            />
          ))}
          {conductores.length > 0 && (
            <FormControlLabel
              value=""
              control={<Radio />}
              label="Nadie por ahora"
              sx={{ minHeight: 48, color: 'text.secondary' }}
            />
          )}
        </RadioGroup>
        {bus?.turnos.length > 1 && (
          <Stack sx={{ mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              En qué viajes
            </Typography>
            {bus.turnos.map((t) => (
              <FormControlLabel
                key={t.id}
                control={
                  <Checkbox
                    checked={marcados.includes(t.id)}
                    onChange={(e) =>
                      setMarcados((m) =>
                        e.target.checked ? [...m, t.id] : m.filter((x) => x !== t.id),
                      )
                    }
                  />
                }
                label={`${t.horaInicio}–${t.horaFin} · ${t.variante.nombre} · ${diasTexto(t.diasSemana)}`}
              />
            ))}
          </Stack>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>
          Los viajes que ya se hicieron quedan a nombre de quien los manejó.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button
          data-aprender="guardar-conductor"
          variant="contained"
          onClick={guardar}
          disabled={guardando || marcados.length === 0 || conductores.length === 0}
        >
          Guardar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CambiarConductorDialog;
