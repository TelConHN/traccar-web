// El expediente de un conductor de Transporte: qué buses maneja hoy, cuáles manejó, cuándo se los
// cambiaron y cómo le fue. Es la hermana de la ficha de Rutas, que habla de entregas.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import { useEffectAsync } from '../reactHelper';
import transporteApi from './api';
import {
  Encabezado,
  FilaHistorial,
  IconoBus,
  Tarjeta,
  Tarjetas,
  diaTexto,
  diasTexto,
} from './ficha';
import Espera from '../servicios/Espera';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/// Qué le pasó a esta persona con ese cambio, en una frase.
const fraseDe = (c) => {
  if (c.tipo === 'otro_bus') return `Pasó de ${c.busAntes} a ${c.busDespues}`;
  if (c.tipo === 'asignado') {
    return `Empezó a manejar ${c.busDespues}${c.conductorAntes ? `, en lugar de ${c.conductorAntes}` : ''}`;
  }
  return `Dejó ${c.busAntes}${c.conductorDespues ? `; ahora lo maneja ${c.conductorDespues}` : ''}`;
};

const novedades = (v) =>
  [
    v.desvios && plural(v.desvios, 'desvío', 'desvíos'),
    v.saltadas && plural(v.saltadas, 'parada saltada', 'paradas saltadas'),
    v.excesos && plural(v.excesos, 'exceso de velocidad', 'excesos de velocidad'),
  ].filter(Boolean);

const ExpedienteConductor = ({ conductorId, palabras, version, onEditar }) => {
  const navigate = useNavigate();
  const [ficha, setFicha] = useState(null);
  const [error, setError] = useState('');

  useEffectAsync(async () => {
    try {
      setFicha(await transporteApi.expedienteConductor(conductorId));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [conductorId, version]);

  const volver = () => navigate('/transporte/conductores');
  if (!ficha) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Encabezado volver="Buses y conductores" onVolver={volver} titulo="" />
        {error ? <Alert severity="error">{error}</Alert> : <Espera />}
      </Box>
    );
  }

  const { conductor, cifras } = ficha;
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100 }}>
      <Encabezado
        volver="Buses y conductores"
        onVolver={volver}
        titulo={conductor.nombre}
        persona={{ id: conductor.id ?? conductorId, nombre: conductor.nombre }}
        detalle={[
          conductor.rol === 'encargado' ? 'Encargado' : 'Conductor',
          conductor.entra && conductor.sale && `trabaja de ${conductor.entra} a ${conductor.sale}`,
          conductor.correo,
        ]
          .filter(Boolean)
          .join(' · ')}
        acciones={
          onEditar && (
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={() => onEditar(conductor)}
            >
              Editar
            </Button>
          )
        }
      />
      {error && <Alert severity="error">{error}</Alert>}

      <Tarjetas>
        <Tarjeta titulo="Qué bus maneja">
          {ficha.horarios.length === 0 ? (
            <Alert
              severity="info"
              action={
                <Button color="inherit" size="small" onClick={volver}>
                  Ponerlo en un bus
                </Button>
              }
            >
              Hoy no tiene bus asignado.
            </Alert>
          ) : (
            <Stack spacing={2}>
              {ficha.horarios.map((t) => (
                <Stack key={t.id} direction="row" spacing={1.5}>
                  <IconoBus />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700 }}>{t.bus}</Typography>
                    <Typography variant="body2">
                      {t.linea} · {t.variante}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {t.horaInicio}–{t.horaFin}, {diasTexto(t.diasSemana)}
                      {palabras &&
                        ` · lleva ${plural(t.pasajeros, palabras.singular, palabras.plural.toLowerCase())}`}
                    </Typography>
                  </Box>
                </Stack>
              ))}
            </Stack>
          )}
        </Tarjeta>

        <Tarjeta titulo={`Cómo le fue en ${ficha.dias} días`}>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            }}
          >
            {[
              [
                cifras.enCurso
                  ? `Viajes terminados · ${cifras.enCurso} en la calle`
                  : 'Viajes terminados',
                cifras.viajes,
                false,
              ],
              ['Desvíos sin resolver', cifras.desvios, true],
              ['Paradas saltadas', cifras.saltadas, true],
              ['Excesos de velocidad', cifras.excesos, true],
            ].map(([texto, n, malo]) => (
              <div key={texto}>
                <Typography
                  sx={{
                    fontSize: '1.75rem',
                    fontWeight: 700,
                    lineHeight: 1.2,
                    color: malo && n > 0 ? 'warning.main' : 'text.primary',
                  }}
                >
                  {n}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {texto}
                </Typography>
              </div>
            ))}
          </Box>
        </Tarjeta>

        <Tarjeta
          titulo="Buses que ha manejado"
          detalle={`Con viajes en los últimos ${ficha.dias} días.`}
        >
          {ficha.buses.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Todavía no hizo ningún viaje.
            </Typography>
          )}
          {ficha.buses.map((b) => (
            <FilaHistorial
              key={b.busId}
              cuando={plural(b.viajes, 'viaje', 'viajes')}
              titulo={<strong>{b.bus}</strong>}
              detalle={
                b.primera === b.ultima
                  ? diaTexto(b.ultima)
                  : `del ${diaTexto(b.primera)} al ${diaTexto(b.ultima)}`
              }
            />
          ))}
        </Tarjeta>

        <Tarjeta
          titulo="Cambios de bus"
          detalle="Cuándo se le dio, se le cambió o se le quitó un bus."
        >
          {ficha.cambios.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Sin cambios anotados. Se guardan desde que existe este expediente.
            </Typography>
          )}
          {ficha.cambios.map((c) => (
            <FilaHistorial
              key={c.id}
              cuando={diaTexto(new Date(c.creadoEn).toLocaleDateString('en-CA'))}
              titulo={fraseDe(c)}
              detalle={`${c.recorrido} · ${c.horaInicio} · lo cambió ${c.por}`}
            />
          ))}
        </Tarjeta>

        <Tarjeta titulo="Sus viajes" detalle="Tocá uno para verlo en el mapa." ancha>
          {ficha.viajes.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Aparecen solos cuando el bus sale.
            </Typography>
          )}
          {ficha.viajes.map((v) => {
            const mal = novedades(v);
            let resultado = { texto: 'Sin novedades', color: 'success' };
            if (v.estado === 'en_curso') resultado = { texto: 'En camino', color: 'primary' };
            else if (v.estado === 'sin_datos')
              resultado = { texto: 'El GPS no mandó datos', color: 'default' };
            if (mal.length) resultado = { texto: mal.join(' · '), color: 'warning' };
            return (
              <FilaHistorial
                key={v.id}
                cuando={diaTexto(v.fecha)}
                titulo={<strong>{v.bus}</strong>}
                detalle={`${v.linea} · ${v.variante} · ${v.horaInicio}`}
                derecha={<Chip size="small" label={resultado.texto} color={resultado.color} />}
                onClick={() => navigate(`/transporte/viajes/${v.id}`)}
              />
            );
          })}
        </Tarjeta>
      </Tarjetas>
    </Box>
  );
};

export default ExpedienteConductor;
