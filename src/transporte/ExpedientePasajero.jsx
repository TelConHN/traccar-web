// El expediente de un estudiante (o colaborador, o pasajero): en qué bus va y quién lo maneja, dónde
// sube, su familia, qué pasó en su parada los últimos días y qué bus tuvo antes.
//
// Se abre tocando su nombre en cualquier lado. Contesta lo que pregunta una familia por teléfono:
// «¿en qué bus va?», «¿quién lo maneja?», «¿pasó hoy por la parada?».
import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, Link, Stack, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useEffectAsync } from '../reactHelper';
import transporteApi from './api';
import { RESULTADO } from './ViajeDetalle';
import {
  Encabezado,
  FilaHistorial,
  IconoBus,
  Tarjeta,
  Tarjetas,
  diaTexto,
  diasTexto,
  horaTexto,
  momentoTexto,
} from './ficha';
import Espera from '../servicios/Espera';
import AvisarAusencia from './AvisarAusencia';

/// Qué pasó ese día en su parada. Lo que marcó el conductor manda sobre lo que vio el GPS: que el
/// bus haya parado no quiere decir que la persona haya subido.
const loQuePaso = (v) => {
  if (v.abordaje === 'subio') return { texto: 'Subió', color: 'success' };
  if (v.noVa) return { texto: 'No iba: ya estaba avisado', color: 'default' };
  if (v.abordaje === 'no_vino') return { texto: 'No vino', color: 'warning' };
  if (v.resultado === 'se_detuvo') {
    return { texto: 'El bus paró en su parada', color: 'default' };
  }
  return RESULTADO[v.resultado] ?? { texto: v.resultado, color: 'default' };
};

const ExpedientePasajero = ({ pasajeroId, palabras, version, onEditar, onBaja }) => {
  const navigate = useNavigate();
  const [ficha, setFicha] = useState(null);
  const [error, setError] = useState('');

  const cargar = async () => {
    try {
      setFicha(await transporteApi.expedientePasajero(pasajeroId));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };
  // `version` cambia al guardar la edición: vuelve a pedir el expediente.
  useEffectAsync(cargar, [pasajeroId, version]);

  const volver = () => navigate('/transporte/pasajeros');
  if (!ficha) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Encabezado volver={palabras.plural} onVolver={volver} titulo="" />
        {error ? <Alert severity="error">{error}</Alert> : <Espera />}
      </Box>
    );
  }

  const personas = ficha.contacto.personas ?? [];
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100 }}>
      <Encabezado
        volver={palabras.plural}
        onVolver={volver}
        titulo={ficha.nombre}
        persona={ficha}
        detalle={[
          ficha.grupo?.nombre,
          `registrado el ${new Date(ficha.desde).toLocaleDateString('es-HN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        acciones={
          <>
            <Button color="error" startIcon={<DeleteIcon />} onClick={() => onBaja(ficha)}>
              Dar de baja
            </Button>
            <Button variant="contained" startIcon={<EditIcon />} onClick={() => onEditar(ficha.id)}>
              Editar
            </Button>
          </>
        }
      />
      {error && <Alert severity="error">{error}</Alert>}

      <Tarjetas>
        <Tarjeta titulo="En qué bus va">
          {ficha.viajaEn.length === 0 ? (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={() => onEditar(ficha.id)}>
                  Elegir bus
                </Button>
              }
            >
              Todavía no tiene bus.
            </Alert>
          ) : (
            <Stack spacing={2}>
              {ficha.viajaEn.map((t) => (
                <Stack key={t.id} direction="row" spacing={1.5}>
                  <IconoBus />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700 }}>{t.bus}</Typography>
                    <Typography variant="body2">
                      Sube en <strong>{t.parada.nombre}</strong>
                    </Typography>
                    <Typography variant="body2">
                      Lo maneja{' '}
                      {t.conductorId ? (
                        <Link
                          component={RouterLink}
                          to={`/transporte/conductores/${t.conductorId}`}
                        >
                          {t.conductor}
                        </Link>
                      ) : (
                        <Box component="span" sx={{ color: 'warning.main' }}>
                          nadie todavía
                        </Box>
                      )}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {t.linea} · {t.variante} · {t.horaInicio}–{t.horaFin},{' '}
                      {diasTexto(t.diasSemana)}
                    </Typography>
                  </Box>
                </Stack>
              ))}
            </Stack>
          )}
        </Tarjeta>

        <Tarjeta titulo={palabras.quien === 'familia' ? 'Su familia' : 'Su contacto'}>
          {personas.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              No hay ningún contacto cargado.
            </Typography>
          )}
          <Stack spacing={1}>
            {personas.map((x) => (
              <div key={`${x.nombre}${x.telefono}${x.correo}`}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {x.nombre}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {x.telefono && (
                    <Link href={`tel:${x.telefono.replace(/[^\d+]/g, '')}`}>{x.telefono}</Link>
                  )}
                  {x.telefono && x.correo && ' · '}
                  {x.correo}
                  {!x.telefono && !x.correo && 'Sin teléfono ni correo'}
                </Typography>
              </div>
            ))}
          </Stack>
          {ficha.hermanos.length > 0 && (
            <Typography variant="body2" sx={{ mt: 1.5 }}>
              Comparte contacto con{' '}
              {ficha.hermanos.map((h, i) => (
                <span key={h.id}>
                  {i > 0 && ', '}
                  <Link component={RouterLink} to={`/transporte/pasajeros/${h.id}`}>
                    {h.nombre}
                  </Link>
                </span>
              ))}
              .
            </Typography>
          )}
          <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="body2">
              {!ficha.enlace && 'Todavía no tiene el enlace para seguir el bus.'}
              {ficha.enlace &&
                (ficha.enlace.usos > 0
                  ? `Tiene su enlace y lo abrió por última vez el ${momentoTexto(ficha.enlace.ultimoUsoEn)}.`
                  : 'Tiene su enlace, pero todavía no lo abrió.')}
            </Typography>
            <Button
              size="small"
              onClick={() => navigate('/transporte/compartir')}
              sx={{ ml: -0.5, mt: 0.5 }}
            >
              {ficha.enlace ? 'Ver enlaces' : 'Mandarle el enlace'}
            </Button>
          </Box>
        </Tarjeta>

        <Tarjeta
          titulo="Días que no va"
          detalle={
            ficha.viajaEn.length > 0
              ? 'Lo puede avisar desde su enlace, o lo marcás vos si te llaman por teléfono.'
              : 'Primero hay que elegirle un bus.'
          }
        >
          <AvisarAusencia
            dias={ficha.diasDeViaje}
            nombre={ficha.nombre}
            onCambiar={async (cambio) => {
              await transporteApi.cambiarAusencia(ficha.id, cambio);
              await cargar();
            }}
          />
          <Box sx={{ mt: 1.5 }}>
            {ficha.ausencias.map((a) => (
              <FilaHistorial
                key={a.id}
                cuando={diaTexto(a.fecha)}
                titulo={a.horario}
                detalle={`${a.por ? `Lo marcó ${a.por}` : 'Lo avisaron desde su enlace'}${
                  a.anulada
                    ? ` · ${a.anulada === 'familia' ? 'lo deshicieron desde el enlace' : 'se anuló acá'}`
                    : ''
                }`}
                derecha={<Chip size="small" label={a.anulada ? 'Sí va' : 'No va'} />}
              />
            ))}
          </Box>
        </Tarjeta>

        <Tarjeta
          titulo="Últimos viajes"
          detalle={`Los de los últimos ${ficha.dias} días. Tocá uno para verlo en el mapa.`}
        >
          {ficha.viajes.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Todavía no hay viajes: aparecen solos cuando el bus sale.
            </Typography>
          )}
          {ficha.viajes.map((v) => {
            const paso = loQuePaso(v);
            return (
              <FilaHistorial
                key={v.id}
                cuando={diaTexto(v.fecha)}
                titulo={`${v.bus}${v.conductor ? ` · ${v.conductor}` : ''}`}
                detalle={`${v.parada}${v.horaPaso ? ` · ${horaTexto(v.horaPaso)}` : ''}`}
                derecha={<Chip size="small" label={paso.texto} color={paso.color} />}
                onClick={() => navigate(`/transporte/viajes/${v.id}`)}
              />
            );
          })}
        </Tarjeta>

        <Tarjeta titulo="Cambios de bus" detalle="Cada vez que se le cambió el bus o la parada.">
          {ficha.cambios.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Nunca se le cambió.
            </Typography>
          )}
          {ficha.cambios.map((c) => (
            <FilaHistorial
              key={c.id}
              cuando={diaTexto(new Date(c.creadoEn).toLocaleDateString('en-CA'))}
              titulo={
                <>
                  <div>Ahora: {c.despues.length ? c.despues.join(' y ') : 'sin bus'}</div>
                  <Box sx={{ color: 'text.secondary' }}>
                    Antes: {c.antes.length ? c.antes.join(' y ') : 'sin bus'}
                  </Box>
                </>
              }
              detalle={`Lo cambió ${c.por}`}
            />
          ))}
        </Tarjeta>
      </Tarjetas>
    </Box>
  );
};

export default ExpedientePasajero;
