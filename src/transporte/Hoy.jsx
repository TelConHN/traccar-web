// Ahora: dónde va cada bus, en el mapa y con palabras.
//
// Arriba una sola frase dice cómo está todo. Debajo, una tarjeta por bus: cómo va, cuántos minutos
// le faltan a la próxima parada y qué hay que resolver, con lo que necesita a alguien primero. Tocar
// un bus —en el mapa o en la lista— abre sus paradas con los minutos de cada una y quién sube.
//
// Los minutos son los mismos que ven las familias en su enlace (los calcula el servidor), así la
// escuela y la familia nunca leen dos números distintos. Se refresca cada 15 s; el bus se mueve solo
// con cada posición del GPS.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Link, Typography } from '@mui/material';
import transporteApi from './api';
import rutasApi from '../rutas/api';
import { estadoParada } from '../rutas/visual';
import Espera from '../servicios/Espera';
import Tablero, { imagenDe, usePosiciones } from '../servicios/Tablero';
import {
  Avance,
  Cara,
  Caras,
  Frase,
  Paradas,
  Subtitulo,
  LineaTarjeta,
  TarjetaVehiculo,
  Volver,
} from '../servicios/panel';
import { Vehiculo } from '../servicios/dibujos';
import CambiarConductorDialog from './CambiarConductorDialog';

const REFRESCO_MS = 15_000;

const hora = (d) =>
  d ? new Date(d).toLocaleTimeString('es-HN', { hour: 'numeric', minute: '2-digit' }) : '—';

const diaDe = (s) => {
  if (s.dias === 1) return 'Mañana';
  const d = new Date(s.inicio).toLocaleDateString('es-HN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return d.charAt(0).toUpperCase() + d.slice(1);
};

/// Lo que necesita a alguien ahora, de lo más urgente a lo menos. `corto` va en la tarjeta y `frase`
/// arriba, cuando es lo único que pasa.
const PROBLEMAS = {
  revisar: {
    corto: 'Falta revisar el bus',
    frase: (b) => `Nadie confirmó que ${b} quedó vacío`,
  },
  desviado: { corto: 'Se salió del camino', frase: (b) => `${b} se salió del camino` },
  sin_datos: { corto: 'El GPS no manda señal', frase: (b) => `${b} no manda señal` },
  conductor: { corto: 'Sin conductor', frase: (b) => `A ${b} le falta conductor` },
  atrasado: { corto: 'Va atrasado', frase: (b) => `${b} va atrasado` },
};
const URGENCIA = Object.keys(PROBLEMAS);

/// «Sin señal» solo con el viaje en curso: uno que ya cerró sin datos es información para el reporte,
/// no algo que se pueda arreglar en este momento.
const problemaDe = (v, usaConductores) => {
  if (v.revision?.vencida) return 'revisar';
  if (v.situacion === 'desviado') return 'desviado';
  if (v.situacion === 'sin_datos' && v.estado === 'en_curso') return 'sin_datos';
  if (usaConductores && !v.conductorUserId && !['terminado', 'sin_datos'].includes(v.estado)) {
    return 'conductor';
  }
  return v.situacion === 'atrasado' ? 'atrasado' : null;
};

/// La parada a la que va: la de menos minutos. En un circuito, después de la última viene la primera.
const siguienteDe = (v) =>
  v.paradas.reduce(
    (mejor, p) => (p.minutos != null && (mejor == null || p.minutos < mejor.minutos) ? p : mejor),
    null,
  );

const pasada = (v, p) =>
  v.estado === 'terminado' || (v.avance != null && p.metroEnLinea <= v.avance.metro);

const estadoEnElCamino = (v, p, siguiente) => {
  if (p.id === siguiente?.id) return 'siguiente';
  if (!pasada(v, p)) return 'pendiente';
  return estadoParada(p.resultado) === 'fallo' ? 'fallo' : 'hecha';
};

const TiraDeParadas = ({ v }) => {
  const total = Math.max(1, v.variante.metros);
  const siguiente = siguienteDe(v);
  return (
    <Avance
      avance={v.avance ? Math.min(1, v.avance.metro / total) : null}
      puntos={v.paradas.map((p) => ({
        clave: p.id,
        lugar: Math.min(1, p.metroEnLinea / total),
        estado: estadoEnElCamino(v, p, siguiente),
      }))}
    />
  );
};

/// Las líneas de los recorridos que se ven, pedidas una sola vez cada una.
const useLineas = (viajes, salidas) => {
  const [lineas, setLineas] = useState({});
  const ids = [...new Set([...viajes, ...salidas].map((x) => x.linea.id))].sort().join(',');
  useEffect(() => {
    let vivo = true;
    ids
      .split(',')
      .filter(Boolean)
      .forEach((id) =>
        transporteApi
          .linea(id)
          .then((l) => vivo && setLineas((x) => ({ ...x, [id]: l })))
          // Sin el trazo el tablero sirve igual: quedan los buses y la lista.
          .catch(() => {}),
      );
    return () => {
      vivo = false;
    };
  }, [ids]);
  return lineas;
};

/// Una salida que todavía no abrió viaje: a qué hora, qué bus y qué recorrido.
const SalidaPorVenir = ({ s, sinConductor, onPoner }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1.5,
      py: 1,
      borderBottom: 1,
      borderColor: 'divider',
    }}
  >
    <Typography sx={{ fontWeight: 700, minWidth: 84, whiteSpace: 'nowrap' }}>
      {hora(s.inicio)}
    </Typography>
    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{s.vehiculo}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {s.linea.nombre} · {s.variante.nombre}
      </Typography>
      {sinConductor && (
        <Button size="small" onClick={onPoner} sx={{ ml: -0.5 }}>
          Falta conductor: ponerlo
        </Button>
      )}
    </Box>
  </Box>
);

/// Quiénes avisaron que hoy no van. La escuela lo ve y, si el aviso no era cierto, lo anula.
const HoyNoVan = ({ ausentes, onAnular }) => {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  if (!ausentes?.length) return null;
  const anular = async (id) => {
    setError('');
    try {
      await onAnular(id);
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <>
      <Subtitulo>
        {ausentes.length === 1 ? 'Hoy no va 1' : `Hoy no van ${ausentes.length}`}
      </Subtitulo>
      {error && <Alert severity="error">{error}</Alert>}
      {ausentes.map((a) => (
        <Box
          key={a.id}
          sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1.5, py: 0.75 }}
        >
          <Cara persona={a} />
          <Box sx={{ flexGrow: 1, flexBasis: 160, minWidth: 0 }}>
            <Link
              component="button"
              type="button"
              onClick={() => navigate(`/transporte/pasajeros/${a.id}`)}
              sx={{ fontWeight: 600, textAlign: 'left' }}
            >
              {a.nombre}
            </Link>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {a.horarios.join(' · ')} ·{' '}
              {a.por === 'familia' ? 'avisaron desde su enlace' : 'lo marcaron acá'}
            </Typography>
          </Box>
          {a.seAnula && (
            <Button size="small" onClick={() => anular(a.id)}>
              Sí va: anular
            </Button>
          )}
        </Box>
      ))}
    </>
  );
};

/// Cada cuánto pasan los buses de un recorrido, medido en su primera parada.
const Frecuencias = ({ frecuencias, viajes }) =>
  frecuencias
    .filter((f) => f.intervalos.length > 0 && f.promedioMin != null)
    .map((f) => (
      <Typography
        key={f.varianteId}
        variant="body2"
        color={f.amontonados ? 'warning.main' : 'text.secondary'}
        sx={{ mt: 1 }}
      >
        {viajes.find((v) => v.variante.id === f.varianteId)?.linea.nombre}: pasan cada{' '}
        {f.promedioMin} min
        {f.programadoMin ? ` (programado cada ${f.programadoMin})` : ''}
        {f.amontonados > 0 &&
          ` · ${f.amontonados} ${f.amontonados === 1 ? 'par de buses va' : 'pares de buses van'} amontonados`}
      </Typography>
    ));

/// Un bus abierto: quién lo maneja, sus paradas con los minutos y quién sube en cada una.
const DetalleBus = ({ v, problema, configura, parada, onParada, onVolver, onConductor }) => {
  const navigate = useNavigate();
  const siguiente = siguienteDe(v);
  const cambiar = configura && !['terminado', 'sin_datos'].includes(v.estado);
  return (
    <>
      <Volver onClick={onVolver} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <Vehiculo ancho={92} />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="h6"
            component="h1"
            sx={{ fontWeight: 700, lineHeight: 1.2, overflowWrap: 'anywhere' }}
          >
            {v.vehiculo}
          </Typography>
          {/* El conductor no recibe nombres: «Sin conductor» en su propio bus sería mentira. */}
          {configura && (
            <Typography sx={{ color: v.conductor ? 'text.primary' : 'warning.main' }}>
              {v.conductor ?? 'Sin conductor'}
            </Typography>
          )}
          {configura && (
            <LineaTarjeta tarjeta={v.tarjeta} quien={v.conductor} asignado={v.asignado} />
          )}
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {v.linea.nombre} · {v.variante.nombre} · {hora(v.inicio)} a {hora(v.fin)}
          </Typography>
        </Box>
      </Box>
      {problema && problema !== 'conductor' && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          {PROBLEMAS[problema].frase(v.vehiculo)}.
        </Alert>
      )}
      <Paradas
        elegida={parada}
        onElegir={onParada}
        items={v.paradas.map((p) => {
          const estado = estadoEnElCamino(v, p, siguiente);
          let detalle = 'Todavía no sale';
          if (estado === 'fallo') detalle = 'Pasó sin detenerse';
          else if (estado === 'hecha') detalle = 'Ya pasó';
          else if (p.minutos === 0) detalle = 'Llegando';
          else if (p.minutos != null) detalle = `En ${p.minutos} min`;
          else if (v.avance) detalle = 'Más adelante';
          return {
            clave: p.id,
            titulo: p.nombre,
            detalle,
            estado,
            derecha: <Caras gente={p.suben} />,
            dentro: p.suben.length > 0 && (
              <>
                {p.suben.map((g) => (
                  <Button
                    key={g.id}
                    color="inherit"
                    onClick={() => navigate(`/transporte/pasajeros/${g.id}`)}
                    sx={{ display: 'flex', gap: 1, textAlign: 'left', textTransform: 'none' }}
                  >
                    <Cara persona={g} lado={30} />
                    {g.nombre}
                  </Button>
                ))}
              </>
            ),
          };
        })}
      />
      <Box sx={{ display: 'grid', gap: 1, mt: 2 }}>
        {cambiar && (
          <Button
            size="large"
            variant={problema === 'conductor' ? 'contained' : 'outlined'}
            onClick={onConductor}
          >
            {v.conductor ? 'Cambiar conductor' : 'Poner conductor'}
          </Button>
        )}
        <Button
          data-aprender="ver-viaje"
          size="large"
          variant={problema && problema !== 'conductor' ? 'contained' : 'text'}
          onClick={() => navigate(`/transporte/viajes/${v.id}`)}
        >
          Ver todo el viaje
        </Button>
      </Box>
    </>
  );
};

const Hoy = ({ perfil, primerosPasos }) => {
  const navigate = useNavigate();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  // El bus abierto va en la dirección: así el botón de atrás del teléfono vuelve a la lista.
  const [busqueda, setBusqueda] = useSearchParams();
  // La parada tocada vale mientras se mira lo mismo: al volver atrás no queda una elegida de antes.
  const [tocada, setTocada] = useState({});
  const [cambiando, setCambiando] = useState(null); // { bus, conductores }
  const [errorConductor, setErrorConductor] = useState('');
  const { posiciones, devices } = usePosiciones();

  const cargar = useCallback(async () => {
    try {
      setDatos(await transporteApi.hoy());
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    cargar();
    const t = setInterval(cargar, REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  const viajes = useMemo(() => datos?.viajes ?? [], [datos]);
  const pendientes = useMemo(() => datos?.pendientes ?? [], [datos]);
  // La próxima de otro día, solo cuando hoy ya no anda nadie: con buses en la calle no hace falta.
  const andan = viajes.some((v) => ['programado', 'en_curso'].includes(v.estado));
  const porVenir = pendientes.length || andan || !datos?.proxima ? pendientes : [datos.proxima];
  const lineas = useLineas(viajes, porVenir);

  const abierto = viajes.find((v) => v.id === busqueda.get('bus')) ?? null;
  const vista = abierto?.id ?? 'todos';
  const parada = tocada.vista === vista ? tocada.id : null;
  const setParada = (id) => setTocada({ vista, id });
  const abrir = (id) => setBusqueda({ bus: id });
  const volver = () => setBusqueda({});

  const variantes = [
    ...new Map((abierto ? [abierto] : [...viajes, ...porVenir]).map((x) => [x.variante.id, x])),
  ].map(([id, x]) => lineas[x.linea.id]?.variantes.find((v) => v.id === id));
  const listas = variantes.filter(Boolean);
  const claveLineas = listas.map((v) => v.id).join();
  // Un arreglo nuevo en cada posición haría redibujar la línea en el mapa sin que cambie.
  const trazos = useMemo(
    () =>
      listas.map((v) => ({
        clave: v.id,
        puntos: v.geometria.map(([lat, lon]) => [lon, lat]),
      })),
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [claveLineas],
  );

  if (!datos && !error) return <Espera sx={{ p: 2 }} />;
  if (!datos)
    return (
      <Alert severity="error" sx={{ m: 2 }}>
        {error}
      </Alert>
    );

  // El viaje se abre recién a la hora de salida: sin viajes no quiere decir que falte armar algo.
  // Los primeros pasos salen solo si todavía no hay recorrido con horario.
  const prep = datos.preparacion;
  const armado = !prep || (prep.recorridos > 0 && prep.horarios > 0);
  if (viajes.length === 0 && !armado) return primerosPasos(prep);

  const usaConductores = perfil.configura && datos.conductores > 0;
  const conProblema = viajes
    .map((v) => ({ v, problema: problemaDe(v, usaConductores) }))
    .sort(
      (a, b) =>
        ((URGENCIA.indexOf(a.problema) + 100) % 100) - ((URGENCIA.indexOf(b.problema) + 100) % 100),
    );
  const atencion = conProblema.filter((x) => x.problema);
  const enCalle = conProblema.filter((x) => !x.problema && x.v.estado === 'en_curso');
  const terminados = conProblema.filter(
    (x) => !x.problema && ['terminado', 'sin_datos'].includes(x.v.estado),
  );
  const porSalir = conProblema.filter(
    (x) => !atencion.includes(x) && !enCalle.includes(x) && !terminados.includes(x),
  );

  let frase;
  if (atencion.length === 1) {
    frase = PROBLEMAS[atencion[0].problema].frase(atencion[0].v.vehiculo);
  } else if (atencion.length) frase = `${atencion.length} buses necesitan ayuda`;
  else if (enCalle.length === 1) frase = `${enCalle[0].v.vehiculo} va bien`;
  else if (enCalle.length) frase = `Los ${enCalle.length} buses van bien`;
  else if (porSalir.length || pendientes.length) frase = 'Todavía no sale ningún bus';
  else if (terminados.length) frase = 'Por hoy ya terminaron';
  else frase = 'Hoy no hay salidas';

  const anular = async (pasajeroId) => {
    await transporteApi.cambiarAusencia(pasajeroId, {
      fecha: datos.fecha,
      turnoId: null,
      noVa: false,
    });
    await cargar();
  };

  // Quién maneja se guarda en los horarios del bus: se piden recién al tocar.
  const cambiarConductor = async (deviceId, nombre, turnoId) => {
    setErrorConductor('');
    try {
      const [turnos, p] = await Promise.all([transporteApi.turnos(), rutasApi.perfil()]);
      const delBus = turnos.filter((t) => t.traccarDeviceId === deviceId);
      setCambiando({
        // Primero el del viaje que se está mirando: de ahí sale quién viene marcado.
        bus: {
          nombre,
          turnos: delBus.sort((a, b) => (b.id === turnoId) - (a.id === turnoId)),
        },
        conductores: p.conductores.filter((c) => c.rol !== 'encargado'),
      });
    } catch (e) {
      setErrorConductor(e.message);
    }
  };
  const ponerConductor = (x) => cambiarConductor(x.traccarDeviceId, x.vehiculo, x.turnoId);

  const tarjeta = ({ v, problema }, i) => {
    const sigue = siguienteDe(v);
    const primera = i === 0;
    let acciones = null;
    if (problema === 'conductor') {
      acciones = (
        <Button
          fullWidth
          variant={primera ? 'contained' : 'outlined'}
          onClick={() => ponerConductor(v)}
        >
          Poner conductor
        </Button>
      );
    } else if (problema) {
      acciones = (
        <Button
          fullWidth
          variant={primera ? 'contained' : 'outlined'}
          onClick={() => navigate(`/transporte/viajes/${v.id}`)}
        >
          Ver qué pasó
        </Button>
      );
    }
    let estado = 'Va bien';
    if (problema) estado = PROBLEMAS[problema].corto;
    else if (v.estado === 'programado') estado = `Sale a las ${hora(v.inicio)}`;
    return (
      <TarjetaVehiculo
        key={v.id}
        marca="bus-de-hoy"
        tipo="bus"
        nombre={v.vehiculo}
        tono={problema ? 'atencion' : v.estado === 'programado' ? 'gris' : 'ok'}
        estado={estado}
        grande={
          sigue &&
          (sigue.minutos === 0
            ? { numero: '', unidad: 'Llegando' }
            : { numero: sigue.minutos, unidad: 'min' })
        }
        tira={<TiraDeParadas v={v} />}
        pie={sigue ? `Sigue: ${sigue.nombre}` : v.linea.nombre}
        lineas={[
          ...(v.desviosAbiertos > 0
            ? [
                v.desviosAbiertos === 1
                  ? 'Tiene 1 desvío por revisar.'
                  : `Tiene ${v.desviosAbiertos} desvíos por revisar.`,
              ]
            : []),
          // Manda la tarjeta: si la pasó otra persona, se dice acá sin abrir el bus.
          ...(perfil.configura && v.tarjeta?.estado === 'otro'
            ? [
                `Maneja ${v.conductor ?? 'otra persona'} con su tarjeta${v.asignado ? `, no ${v.asignado}` : ''}.`,
              ]
            : []),
          ...(perfil.configura && v.tarjeta?.estado === 'desconocida'
            ? [`Se pasó una tarjeta sin registrar (${v.tarjeta.codigo}).`]
            : []),
        ]}
        onAbrir={() => abrir(v.id)}
        acciones={acciones}
      />
    );
  };

  // Una posición por bus, aunque hoy haga varios viajes: la del viaje en curso.
  const porBus = new Map();
  [...viajes].reverse().forEach((v) => porBus.set(v.traccarDeviceId, { v }));
  viajes
    .filter((v) => v.estado === 'en_curso')
    .forEach((v) => porBus.set(v.traccarDeviceId, { v }));
  porVenir.forEach((s) => {
    if (!porBus.has(s.traccarDeviceId)) porBus.set(s.traccarDeviceId, { s });
  });
  const vehiculos = [...porBus]
    .filter(([id]) => !abierto || id === abierto.traccarDeviceId)
    .map(([id, { v, s }]) => {
      const viva = posiciones[id];
      const lat = viva?.latitude ?? v?.ultimaPosicion?.lat;
      const lon = viva?.longitude ?? v?.ultimaPosicion?.lon;
      return {
        clave: v?.id ?? s.turnoId,
        nombre: v?.vehiculo ?? s.vehiculo,
        lat,
        lon,
        rumbo: viva?.course,
        ...imagenDe(devices[id], 'bus'),
        pideAyuda: Boolean(v && problemaDe(v, usaConductores)),
      };
    })
    .filter((x) => x.lat != null && x.lon != null);

  const donde = new Map(
    listas.flatMap((l) =>
      l.paradas.map((p) => [p.id, { lat: Number(p.latitud), lon: Number(p.longitud) }]),
    ),
  );
  const sigueAbierto = abierto && siguienteDe(abierto);
  const paradas = abierto
    ? abierto.paradas
        .filter((p) => donde.has(p.id))
        .map((p) => ({
          clave: p.id,
          nombre: p.nombre,
          estado: estadoEnElCamino(abierto, p, sigueAbierto),
          ...donde.get(p.id),
        }))
    : listas.flatMap((l) =>
        l.paradas.map((p) => ({
          clave: p.id,
          nombre: p.nombre,
          estado: 'pendiente',
          ...donde.get(p.id),
        })),
      );

  // Qué se encuadra: la parada tocada; si no, el bus abierto con la que le sigue; si no, todo.
  const punto = (x) => [x.lon, x.lat];
  let encuadre;
  const elegidaEn = parada && donde.get(parada);
  if (elegidaEn) {
    const { lat, lon } = elegidaEn;
    encuadre = {
      clave: `p-${parada}`,
      puntos: [
        [lon - 0.004, lat - 0.003],
        [lon + 0.004, lat + 0.003],
      ],
    };
  } else if (abierto && vehiculos.length) {
    encuadre = {
      clave: `b-${abierto.id}-${donde.size > 0}`,
      puntos: [
        ...vehiculos.map(punto),
        ...(donde.has(sigueAbierto?.id) ? [punto(donde.get(sigueAbierto.id))] : []),
      ],
    };
  } else {
    encuadre = {
      clave: `t-${claveLineas}`,
      puntos: [...trazos.flatMap((t) => t.puntos), ...vehiculos.map(punto)],
    };
  }

  const vueltas = (datos.vueltas ?? []).filter((b) => b.programadas > 1);
  const sinConductor = (s) => usaConductores && !s.conductorUserId;

  return (
    <>
      <Tablero
        vehiculos={vehiculos}
        elegido={abierto?.id}
        onElegir={(clave) => viajes.some((v) => v.id === clave) && abrir(clave)}
        lineas={trazos}
        paradas={paradas}
        paradaElegida={parada}
        onElegirParada={setParada}
        paradasDeCerca={!abierto}
        encuadre={encuadre}
        vista={vista}
      >
        {(error || errorConductor) && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error || errorConductor}
          </Alert>
        )}
        {abierto ? (
          <DetalleBus
            v={abierto}
            problema={problemaDe(abierto, usaConductores)}
            configura={perfil.configura}
            parada={parada}
            onParada={setParada}
            onVolver={volver}
            onConductor={() => ponerConductor(abierto)}
          />
        ) : (
          <>
            <Frase>{frase}</Frase>
            {[...atencion, ...enCalle, ...porSalir].map(tarjeta)}

            {porVenir.length > 0 && (
              <>
                <Subtitulo>
                  {pendientes.length > 0
                    ? 'Salen más tarde'
                    : `Próxima salida · ${diaDe(datos.proxima)}`}
                </Subtitulo>
                {porVenir.map((s) => (
                  <SalidaPorVenir
                    key={s.turnoId}
                    s={s}
                    sinConductor={sinConductor(s)}
                    onPoner={() => ponerConductor(s)}
                  />
                ))}
              </>
            )}
            {viajes.length === 0 && porVenir.length === 0 && (
              <Typography>
                {perfil.configura
                  ? 'No hay salidas en los próximos 7 días. Revisá los días y la vigencia en «Horarios».'
                  : 'Todavía no tenés buses asignados. Cuando tu encargado te ponga en un horario, lo vas a ver acá y en «Mi ruta».'}
              </Typography>
            )}

            <HoyNoVan ausentes={datos.ausentes} onAnular={anular} />

            {terminados.length > 0 && (
              <>
                <Subtitulo>
                  {terminados.length === 1 ? 'Ya terminó 1' : `Ya terminaron ${terminados.length}`}
                </Subtitulo>
                {terminados.map(({ v }) => (
                  <Button
                    key={v.id}
                    fullWidth
                    color="inherit"
                    onClick={() => navigate(`/transporte/viajes/${v.id}`)}
                    sx={{ justifyContent: 'space-between', textAlign: 'left', gap: 1 }}
                  >
                    <span>{v.vehiculo}</span>
                    <span>{v.estado === 'sin_datos' ? 'Sin señal' : hora(v.inicio)}</span>
                  </Button>
                ))}
              </>
            )}

            {vueltas.length > 0 && (
              <>
                <Subtitulo>Vueltas de hoy</Subtitulo>
                {vueltas.map((b) => (
                  <Typography key={b.vehiculo} variant="body2" sx={{ py: 0.25 }}>
                    {b.vehiculo}: {b.hechas} de {b.programadas}
                    {b.sinDatos ? ` · ${b.sinDatos} sin señal` : ''}
                  </Typography>
                ))}
              </>
            )}
            <Frecuencias frecuencias={datos.frecuencias ?? []} viajes={viajes} />
            {perfil.configura && primerosPasos(prep, true)}
          </>
        )}
      </Tablero>
      <CambiarConductorDialog
        bus={cambiando?.bus ?? null}
        conductores={cambiando?.conductores ?? []}
        onCerrar={() => setCambiando(null)}
        onListo={cargar}
      />
    </>
  );
};

export default Hoy;
