// Lo que usa un recorrido, visto desde el recorrido: qué buses lo hacen y a qué hora, y quién sube
// en cada parada. Antes había que ir a «Horarios» y a «Estudiantes» y buscarlo entre todos los
// demás; acá se ve junto, y para cambiarlo se va a la sección de siempre.
//
// Solo lectura y sin consultas nuevas: usa las mismas listas de esas secciones, filtradas a las
// variantes (ida, vuelta…) de este recorrido.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import transporteApi from './api';
import rutasApi from '../rutas/api';
import { diasTexto } from './ficha';
import { rutaDe } from './secciones';
import Espera from '../servicios/Espera';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/// Pide una lista una vez por recorrido. `null` mientras carga.
const useLista = (pedir, clave) => {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    pedir()
      .then((d) => vivo && setDatos(d))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
    // `pedir` es una función nueva en cada render; lo que cambia de verdad es el recorrido.
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [clave]);
  return [datos, error];
};

/// Un bloque por variante cuando hay más de una (ida y vuelta); con una sola, sin título.
const PorVariante = ({ linea, children }) =>
  linea.variantes.map((v) => {
    const contenido = children(v);
    if (!contenido) return null;
    return (
      <Box key={v.id}>
        {linea.variantes.length > 1 && (
          <Typography
            variant="subtitle2"
            sx={{
              color: 'text.secondary',
              mb: 0.5,
            }}
          >
            {v.nombre}
          </Typography>
        )}
        {contenido}
      </Box>
    );
  });

export const HorariosDelRecorrido = ({ linea, puedeEditar }) => {
  const navigate = useNavigate();
  const [turnos, error] = useLista(transporteApi.turnos, linea.id);
  // Los nombres de los conductores vienen de Rutas (misma cuenta, misma gente). Sin ellos el
  // horario se entiende igual: solo falta quién maneja.
  const [perfil] = useLista(rutasApi.perfil, linea.id);
  const nombreConductor = (id) => perfil?.conductores?.find((c) => c.id === id)?.nombre ?? null;

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!turnos) return <Espera tarjetas={2} />;

  const ids = new Set(linea.variantes.map((v) => v.id));
  const propios = turnos.filter((t) => ids.has(t.varianteId));
  const irAHorarios = puedeEditar && (
    <Button
      variant={propios.length ? 'text' : 'contained'}
      onClick={() => navigate(rutaDe('horarios'))}
      sx={{ alignSelf: 'flex-start' }}
    >
      {propios.length ? 'Cambiar horarios' : 'Agregar un horario'}
    </Button>
  );

  if (propios.length === 0) {
    return (
      <Stack spacing={1.5}>
        <Alert severity="info">
          Ningún bus hace este recorrido todavía, así que no se vigila. Se vigila desde que tiene
          bus, conductor y hora.
        </Alert>
        {irAHorarios}
      </Stack>
    );
  }

  return (
    <Stack spacing={1.5}>
      <PorVariante linea={linea}>
        {(v) => {
          const deEsta = propios.filter((t) => t.varianteId === v.id);
          if (!deEsta.length) return null;
          return (
            <Paper variant="outlined">
              {deEsta.map((t, i) => (
                <Box
                  key={t.id}
                  sx={{ px: 1.5, py: 1, borderTop: i ? 1 : 0, borderColor: 'divider' }}
                >
                  <Typography
                    sx={{
                      fontWeight: 600,
                    }}
                  >
                    {t.horaInicio}–{t.horaFin}{' '}
                    <Typography
                      component="span"
                      sx={{
                        color: 'text.secondary',
                      }}
                    >
                      · {diasTexto(t.diasSemana)}
                    </Typography>
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'text.secondary',
                    }}
                  >
                    {t.vehiculo}
                    {t.conductorUserId
                      ? ` · ${nombreConductor(t.conductorUserId) ?? 'con conductor'}`
                      : ' · sin conductor'}
                  </Typography>
                </Box>
              ))}
            </Paper>
          );
        }}
      </PorVariante>
      {irAHorarios}
    </Stack>
  );
};

export const PasajerosDelRecorrido = ({ linea, pasajeros: palabras }) => {
  const navigate = useNavigate();
  const [lista, error] = useLista(transporteApi.pasajeros, linea.id);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!lista) return <Espera tarjetas={2} />;

  const ids = new Set(linea.variantes.map((v) => v.id));
  // Parada → nombres de quienes suben ahí. Alguien que va mañana y tarde en la misma parada
  // aparece una vez.
  const porParada = new Map();
  let personas = 0;
  lista.forEach((p) => {
    const suyas = p.asignaciones.filter((a) => ids.has(a.turno.variante.id));
    if (suyas.length) personas += 1;
    suyas.forEach((a) => {
      const g = porParada.get(a.parada.id) ?? {
        parada: a.parada,
        varianteId: a.turno.variante.id,
        nombres: new Set(),
      };
      g.nombres.add(p.nombre);
      porParada.set(a.parada.id, g);
    });
  });
  const singular = palabras.singular;
  const irAPasajeros = (
    <Button onClick={() => navigate(rutaDe('pasajeros'))} sx={{ alignSelf: 'flex-start' }}>
      {personas ? `Cambiar ${palabras.plural.toLowerCase()}` : `Ir a ${palabras.plural}`}
    </Button>
  );

  if (personas === 0) {
    return (
      <Stack spacing={1.5}>
        <Alert severity="info">
          Nadie tiene asignada una parada de este recorrido todavía. Cada {singular} se asigna a su
          horario y a la parada donde sube.
        </Alert>
        {irAPasajeros}
      </Stack>
    );
  }

  return (
    <Stack spacing={1.5}>
      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary',
        }}
      >
        {plural(personas, singular, palabras.plural.toLowerCase())} en{' '}
        {plural(porParada.size, 'parada', 'paradas')}.
      </Typography>
      <PorVariante linea={linea}>
        {(v) => {
          const grupos = [...porParada.values()]
            .filter((g) => g.varianteId === v.id)
            .sort((a, b) => a.parada.orden - b.parada.orden);
          if (!grupos.length) return null;
          return (
            <Paper variant="outlined">
              {grupos.map((g, i) => (
                <Box
                  key={g.parada.id}
                  sx={{ px: 1.5, py: 1, borderTop: i ? 1 : 0, borderColor: 'divider' }}
                >
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                    }}
                  >
                    {g.parada.orden}. {g.parada.nombre}
                  </Typography>
                  <Stack
                    direction="row"
                    spacing={0.5}
                    useFlexGap
                    sx={{
                      flexWrap: 'wrap',
                      mt: 0.5,
                    }}
                  >
                    {[...g.nombres].sort().map((n) => (
                      <Chip key={n} size="small" label={n} />
                    ))}
                  </Stack>
                </Box>
              ))}
            </Paper>
          );
        }}
      </PorVariante>
      {irAPasajeros}
    </Stack>
  );
};
