// Buses y conductores: quién maneja cada bus, y qué bus tiene cada quien.
//
// Se puede mirar por los dos lados porque se pregunta por los dos lados: «¿quién maneja el bus 3?»
// y «¿qué le toca a Juan?». Tocar a una persona abre su expediente, con los buses que manejó antes.
//
// Los conductores son la misma gente de la cuenta que en Rutas (un solo alta, un solo usuario), y
// el alta usa el mismo diálogo: si hubiera dos, tarde o temprano pedirían cosas distintas.
import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  Link,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { useEffectAsync } from '../reactHelper';
import rutasApi from '../rutas/api';
import NuevoUsuarioDialog from '../rutas/NuevoUsuarioDialog';
import { useGuia } from './GuiaPasos';
import transporteApi from './api';
import CambiarConductorDialog from './CambiarConductorDialog';
import ExpedienteConductor from './ExpedienteConductor';
import { OPERACIONES } from './operaciones';
import { IconoBus, diasTexto } from './ficha';
import Espera from '../servicios/Espera';
import { Cara } from '../servicios/panel';

const Conductores = ({ perfil, conductorId }) => {
  const { manda } = useGuia();
  const navigate = useNavigate();
  const [gente, setGente] = useState(null);
  const [turnos, setTurnos] = useState([]);
  const [ocupacion, setOcupacion] = useState([]);
  const [error, setError] = useState('');
  const [dialogo, setDialogo] = useState(null); // { usuario? }
  const [cambiando, setCambiando] = useState(null);
  const [vista, setVista] = useState('buses');
  const [version, setVersion] = useState(0);

  const palabras = OPERACIONES[perfil.operacion]?.pasajeros;
  const cargar = async () => {
    try {
      const [p, t, o] = await Promise.all([
        rutasApi.perfil(),
        transporteApi.turnos(),
        // Cuántos van en cada viaje. Solo lo ve quien administra.
        palabras && perfil.configura ? transporteApi.opcionesPasajero() : [],
      ]);
      setGente(p.conductores ?? []);
      setTurnos(t);
      setOcupacion(o);
      setError('');
    } catch (e) {
      setError(e.message);
    }
    setVersion((v) => v + 1);
  };
  useEffectAsync(cargar, [perfil?.clienteElegido?.id]);

  const puedeGestionar = perfil.gestionaUsuarios;
  const choferes = (gente ?? []).filter((c) => c.rol !== 'encargado');
  const nombreDe = (id) => gente?.find((c) => c.id === id)?.nombre ?? 'Conductor';
  const abrir = (id) => navigate(`/transporte/conductores/${id}`);

  const dialogos = (
    <>
      <NuevoUsuarioDialog
        open={Boolean(dialogo)}
        usuario={dialogo?.usuario}
        onClose={() => setDialogo(null)}
        onCreado={cargar}
      />
      <CambiarConductorDialog
        bus={cambiando}
        conductores={choferes}
        onCerrar={() => setCambiando(null)}
        onListo={cargar}
      />
    </>
  );

  if (conductorId && perfil.configura) {
    return (
      <>
        <ExpedienteConductor
          conductorId={conductorId}
          palabras={palabras}
          version={version}
          onEditar={puedeGestionar ? (usuario) => setDialogo({ usuario }) : null}
        />
        {dialogos}
      </>
    );
  }

  const tarjetaBus = (bus) => {
    const suyos = turnos.filter((t) => t.traccarDeviceId === bus.id);
    const van = ocupacion.filter((o) => o.busId === bus.id).reduce((n, o) => n + o.pasajeros, 0);
    const sinConductor = suyos.some((t) => !t.conductorUserId);
    return (
      <Paper key={bus.id} variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
          <IconoBus />
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700 }}>{bus.nombre}</Typography>
            {suyos.length === 0 && (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Todavía no tiene recorrido ni hora.
              </Typography>
            )}
            <Stack spacing={1} sx={{ mt: 0.5 }}>
              {suyos.map((t) => (
                <div key={t.id}>
                  <Typography variant="body2">
                    {t.conductorUserId ? (
                      <>
                        Lo maneja{' '}
                        {perfil.configura ? (
                          <Link
                            data-aprender={`maneja-${bus.id}`}
                            component={RouterLink}
                            to={`/transporte/conductores/${t.conductorUserId}`}
                            sx={{ fontWeight: 700 }}
                          >
                            {nombreDe(t.conductorUserId)}
                          </Link>
                        ) : (
                          <strong>{nombreDe(t.conductorUserId)}</strong>
                        )}
                      </>
                    ) : (
                      <Box component="span" sx={{ color: 'warning.main', fontWeight: 700 }}>
                        Sin conductor
                      </Box>
                    )}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {t.horaInicio}–{t.horaFin} · {t.variante.linea.nombre} · {t.variante.nombre},{' '}
                    {diasTexto(t.diasSemana)}
                  </Typography>
                </div>
              ))}
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
              {perfil.configura && suyos.length > 0 && (
                <Button
                  data-aprender={`cambiar-conductor-${bus.id}`}
                  size="small"
                  variant={sinConductor && !manda ? 'contained' : 'outlined'}
                  onClick={() => setCambiando({ nombre: bus.nombre, turnos: suyos })}
                >
                  {sinConductor ? 'Poner conductor' : 'Cambiar conductor'}
                </Button>
              )}
              {perfil.configura && suyos.length === 0 && (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => navigate('/transporte/horarios')}
                >
                  Darle recorrido y hora
                </Button>
              )}
              {palabras && perfil.configura && suyos.length > 0 && (
                <Button
                  size="small"
                  onClick={() => navigate('/transporte/pasajeros', { state: { bus: bus.id } })}
                >
                  {van === 1 ? `1 ${palabras.singular}` : `${van} ${palabras.plural.toLowerCase()}`}
                </Button>
              )}
            </Stack>
          </Box>
        </Stack>
      </Paper>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}
      >
        <div>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
            Buses y conductores
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Quién maneja cada bus. Tocá a un conductor para ver su expediente y los buses que ha
            manejado.
          </Typography>
        </div>
        {puedeGestionar && (
          <Button
            variant={gente?.length || manda ? 'outlined' : 'contained'}
            startIcon={<PersonAddIcon />}
            onClick={() => setDialogo({})}
            sx={{ flexShrink: 0 }}
          >
            Nuevo conductor
          </Button>
        )}
      </Stack>

      <ToggleButtonGroup
        exclusive
        size="small"
        value={vista}
        onChange={(_, v) => v && setVista(v)}
        sx={{ mb: 2 }}
      >
        <ToggleButton value="buses">Por bus</ToggleButton>
        <ToggleButton value="conductores">Por conductor</ToggleButton>
      </ToggleButtonGroup>

      {!gente && !error && <Espera />}
      {error && <Alert severity="error">{error}</Alert>}

      {gente && vista === 'buses' && (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              md: 'repeat(2, minmax(0, 1fr))',
              xl: 'repeat(3, minmax(0, 1fr))',
            },
          }}
        >
          {perfil.vehiculos.map(tarjetaBus)}
        </Box>
      )}

      {gente && vista === 'conductores' && gente.length === 0 && (
        <Alert severity="info">
          Todavía no hay conductores.{' '}
          {puedeGestionar
            ? 'Creá el primero y después ponelo en un bus.'
            : 'Pedile a la cuenta principal que los cree.'}
        </Alert>
      )}
      {gente && vista === 'conductores' && gente.length > 0 && (
        <List disablePadding component={Paper} variant="outlined">
          {gente.map((c, i) => {
            const suyos = turnos.filter((t) => t.conductorUserId === c.id);
            return (
              <ListItemButton
                key={c.id}
                divider={i < gente.length - 1}
                disabled={!perfil.configura}
                onClick={() => abrir(c.id)}
                sx={{ gap: 1.5, minHeight: 64, '&.Mui-disabled': { opacity: 1 } }}
              >
                <Cara persona={c} lado={40} />
                <ListItemText
                  primary={
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Typography sx={{ fontWeight: 600 }}>{c.nombre}</Typography>
                      {c.rol === 'encargado' && <Chip size="small" label="Encargado" />}
                    </Stack>
                  }
                  secondary={
                    <>
                      {suyos.length === 0
                        ? c.rol !== 'encargado' && 'No tiene bus asignado'
                        : suyos.map((t) => (
                            <div key={t.id}>
                              {t.vehiculo} · {t.horaInicio}–{t.horaFin} · {t.variante.linea.nombre}
                            </div>
                          ))}
                      {c.tarjeta && <div>Tarjeta {c.tarjeta}</div>}
                    </>
                  }
                  slotProps={{ primary: { component: 'div' }, secondary: { component: 'div' } }}
                />
                {perfil.configura && <ChevronRightIcon sx={{ color: 'text.secondary' }} />}
              </ListItemButton>
            );
          })}
        </List>
      )}
      {dialogos}
    </Box>
  );
};

export default Conductores;
