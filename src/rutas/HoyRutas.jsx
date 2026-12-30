// Ahora: lo que pasa con las rutas de hoy, en el mapa y con palabras.
//
// Arriba una sola frase dice cómo está todo. Debajo, una tarjeta por ruta: primero la que necesita
// ayuda —una entrega que no se pudo, un atraso, una llegada sin confirmar—, después las que faltan
// enviar y las que van bien. Tocar una, en el mapa o en la lista, abre sus paradas. Sin rutas,
// ofrece mandar una o repetir una guardada: una pantalla vacía no le dice a nadie qué hacer.
//
// Usa la misma lista de GET /jornadas que «Historial», filtrada a hoy, y se refresca cada 30 s; el
// vehículo se mueve solo con cada posición del GPS. Lo que cuenta como «necesita ayuda» es lo mismo
// que el filtro «Solo las que van mal».
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Typography } from '@mui/material';
import RouteIcon from '@mui/icons-material/Route';
import PrimerosPasos, { tituloDePasos } from '../servicios/PrimerosPasos';
import Espera from '../servicios/Espera';
import Tablero, { imagenDe, usePosiciones } from '../servicios/Tablero';
import {
  Avance,
  Frase,
  LineaTarjeta,
  Paradas,
  Subtitulo,
  TarjetaVehiculo,
  Volver,
} from '../servicios/panel';
import { Vehiculo } from '../servicios/dibujos';
import rutasApi from './api';
import { estadoParada } from './visual';

const REFRESCO_MS = 30_000;

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-HN', { hour: 'numeric', minute: '2-digit' }) : '—';

const hoyLocal = () => new Date().toLocaleDateString('en-CA');

/// Por qué una ruta despachada necesita que alguien la mire, en frases cortas. Vacío = va bien.
const motivos = (r) => {
  const lista = (r.noEntregadas ?? []).map(
    (p) => `No se pudo entregar en ${p.nombre}${p.motivo ? `: ${p.motivo}` : ''}`,
  );
  if (r.conAtraso > 0) lista.push(`Va ${r.atrasoMaximoMinutos} min atrasada`);
  else if (r.vencida) lista.push('Va atrasada: ya tenía que haber llegado a la siguiente parada');
  if (r.sinConfirmar > 0) {
    lista.push(
      r.sinConfirmar === 1
        ? '1 parada sin confirmar: llegó, pero nadie marcó qué pasó'
        : `${r.sinConfirmar} paradas sin confirmar: llegó, pero nadie marcó qué pasó`,
    );
  }
  return lista;
};

/// Las paradas en el orden en que se visitan.
const enOrden = (j) => [...j.paradas].sort((a, b) => a.orden - b.orden);

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/// Las paradas para la tira, en orden. La salida cuenta como hecha en cuanto alguna parada de
/// después tiene algo: el GPS no siempre registra la salida de la bodega.
const paradasTira = (j) => {
  const estados = j.estado === 'borrador' ? [] : (j.resumen?.estados ?? []);
  const lista = enOrden(j).map((p, i) => ({
    nombre: p.punto.nombre,
    estado: estadoParada(estados[i]),
  }));
  if (lista.length && lista.slice(1).some((p) => p.estado !== 'pendiente')) {
    lista[0] = { ...lista[0], estado: 'hecha' };
  }
  return lista;
};

/// Cómo va, en pocas palabras y con su tono: lo que va a la derecha del nombre.
const estadoDe = (j) => {
  const r = j.resumen ?? {};
  const salida = hora(enOrden(j)[0]?.horaEstimada);
  if (j.estado === 'borrador') return { tono: 'gris', texto: 'Sin enviar' };
  const fallidas = (r.noEntregadas ?? []).length;
  if (fallidas)
    return { tono: 'atencion', texto: plural(fallidas, 'sin entregar', 'sin entregar') };
  if (r.conAtraso > 0) return { tono: 'atencion', texto: `${r.atrasoMaximoMinutos} min tarde` };
  if (r.vencida) return { tono: 'atencion', texto: 'Va tarde' };
  if (r.sinConfirmar > 0) return { tono: 'atencion', texto: 'Falta confirmar' };
  if (!(r.estados ?? []).some((e) => e && e !== 'pendiente')) {
    return { tono: 'gris', texto: `Sale ${salida}` };
  }
  return { tono: 'ok', texto: 'A tiempo' };
};

/// Hacia dónde va ahora, en una frase. Nula si todavía no salió o ya pasó por todas.
const haciaDonde = (j) => {
  const estados = j.resumen?.estados ?? [];
  const orden = enOrden(j);
  if (!estados.some((e) => e && e !== 'pendiente')) return null;
  const i = orden.findIndex((p, k) => k > 0 && (estados[k] ?? 'pendiente') === 'pendiente');
  if (i < 0) return null;
  return `Va hacia ${orden[i].punto.nombre}. Llega ${hora(orden[i].horaEstimada)}`;
};

/// Quien maneja él mismo puede saltar el paso del conductor. Se recuerda en este navegador y por
/// cuenta: no es un dato de la cuenta, es que esta persona ya lo leyó.
const claveSalto = (cuenta) => `rutas.primerosPasos.sinConductor.${cuenta}`;

/// Los pasos de una cuenta que empieza: quién maneja, la primera ruta y enviarla. Null si no
/// hay nada que guiar (todavía no se sabe, o la cuenta ya envió una ruta).
const pasosDe = ({
  preparacion: p,
  gestionaUsuarios,
  saltoConductor,
  onNuevoConductor,
  onNueva,
  onSaltar,
  onEnviar,
}) => {
  if (!p || p.enviadas > 0) return null;
  const pasos = [];
  // Un encargado no da de alta a nadie: para él este paso no existe.
  if (gestionaUsuarios) {
    pasos.push({
      clave: 'conductor',
      titulo: 'Agregá a tu conductor',
      detalle:
        'Con su correo y una contraseña entra desde su teléfono y ve sus paradas en orden. Si manejás vos, saltá este paso.',
      listo: p.conductores > 0 || saltoConductor,
      accion: { texto: 'Agregar conductor', onClick: onNuevoConductor },
      saltar: { texto: 'Manejo yo / lo hago después', onClick: onSaltar },
    });
  }
  pasos.push(
    {
      clave: 'ruta',
      titulo: 'Armá tu primera ruta',
      detalle:
        'Marcás en el mapa de dónde sale y a dónde va. El sistema ordena las paradas y calcula a qué hora llega a cada una.',
      listo: p.rutas > 0,
      accion: { texto: 'Armar la ruta', onClick: onNueva },
    },
    {
      clave: 'enviar',
      titulo: 'Enviásela al conductor',
      detalle:
        'Le aparece en su teléfono con las paradas en orden. Desde ese momento ves acá por dónde va y qué entregó.',
      listo: false,
      accion: { texto: 'Ver la ruta para enviarla', onClick: onEnviar },
    },
  );
  return pasos;
};

/// Las paradas con su estado: hecha, falló, la que sigue o pendiente.
const paradasDe = (j) => {
  const estados = paradasTira(j).map((p) => p.estado);
  const salio = estados.some((e) => e !== 'pendiente');
  const sigue = salio ? estados.findIndex((e, i) => i > 0 && e === 'pendiente') : -1;
  return enOrden(j).map((p, i) => ({ ...p, estado: i === sigue ? 'siguiente' : estados[i] }));
};

const nombreDeRuta = (j, nombreConductor) =>
  j.nombre || `Ruta de ${nombreConductor(j.conductorUserId)}`;

/// El camino por calle de cada ruta, pedido una sola vez. Con muchas en la calle se dibujan las
/// primeras; al abrir una, siempre la suya.
const MAX_TRAZOS = 12;
const useTrazos = (rutas) => {
  const [trazos, setTrazos] = useState({});
  const ids = rutas.map((j) => j.id).join(',');
  useEffect(() => {
    let vivo = true;
    ids
      .split(',')
      .filter(Boolean)
      .forEach((id) =>
        rutasApi
          .trazo(id)
          .then(
            (t) =>
              vivo &&
              setTrazos((x) => ({
                ...x,
                [id]: t.coordenadas.map((c) => [Number(c.longitud), Number(c.latitud)]),
              })),
          )
          // Sin el camino quedan los lugares y el vehículo: el tablero sirve igual.
          .catch(() => {}),
      );
    return () => {
      vivo = false;
    };
  }, [ids]);
  return trazos;
};

/// Una ruta abierta: quién la lleva, adónde va y qué pasó en cada lugar.
const DetalleRuta = ({
  j,
  nombre,
  vehiculo,
  conductor,
  tarjeta,
  parada,
  onParada,
  onVolver,
  enviar,
}) => {
  const navigate = useNavigate();
  const fallidas = new Map(
    (j.resumen?.noEntregadas ?? []).map((p) => [p.nombre, p.motivo ?? null]),
  );
  const lineas = j.estado === 'borrador' ? [] : motivos(j.resumen ?? {});
  return (
    <>
      <Volver onClick={onVolver} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <Vehiculo tipo="camion" ancho={92} />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="h6"
            component="h1"
            sx={{ fontWeight: 700, lineHeight: 1.2, overflowWrap: 'anywhere' }}
          >
            {nombre}
          </Typography>
          <Typography>{conductor}</Typography>
          {tarjeta}
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {vehiculo}
          </Typography>
        </Box>
      </Box>
      {lineas.length > 0 && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          {lineas.map((l) => (
            <div key={l}>{l}.</div>
          ))}
        </Alert>
      )}
      <Paradas
        elegida={parada}
        onElegir={onParada}
        items={paradasDe(j).map((p, i) => {
          let detalle = `Llega ${hora(p.horaEstimada)}`;
          if (i === 0) detalle = `Salida · ${hora(p.horaEstimada)}`;
          else if (p.estado === 'hecha') detalle = 'Listo';
          else if (p.estado === 'fallo') {
            detalle = fallidas.get(p.punto.nombre) ?? 'No se pudo entregar';
          } else if (p.estado === 'siguiente') {
            detalle = `Va para acá. Llega ${hora(p.horaEstimada)}`;
          }
          return { clave: p.id, titulo: p.punto.nombre, detalle, estado: p.estado };
        })}
      />
      <Box sx={{ display: 'grid', gap: 1, mt: 2 }}>
        {enviar}
        <Button
          size="large"
          variant={enviar ? 'text' : 'contained'}
          onClick={() => navigate(`/rutas/${j.id}`)}
        >
          Ver la ruta completa
        </Button>
      </Box>
    </>
  );
};

const HoyRutas = ({
  preparacion,
  gestionaUsuarios,
  cuenta,
  onNuevoConductor,
  vehiculos: flota,
  nombreVehiculo,
  nombreConductor,
  plantillas,
  puedeActuar,
  onNueva,
  onUsar,
  onCambio,
}) => {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [truncado, setTruncado] = useState(false);
  const [error, setError] = useState('');
  // La ruta abierta va en la dirección: así el botón de atrás del teléfono vuelve a la lista.
  const [busqueda, setBusqueda] = useSearchParams();
  // La parada tocada vale mientras se mira lo mismo: al volver atrás no queda una elegida de antes.
  const [tocada, setTocada] = useState({});
  const { posiciones, devices } = usePosiciones();

  const cargar = useCallback(async () => {
    try {
      const r = await rutasApi.jornadas({ fecha: hoyLocal(), orden: 'fecha_asc', porPagina: 100 });
      setItems(r.items);
      setTruncado(r.total > r.items.length);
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

  const despachar = async (j) => {
    try {
      await rutasApi.despachar(j.id);
      await cargar();
      onCambio?.();
    } catch (e) {
      setError(e.message);
    }
  };

  const [saltoConductor, setSaltoConductor] = useState(
    () => localStorage.getItem(claveSalto(cuenta)) === '1',
  );

  const lista = items ?? [];
  const atencion = [];
  const porEnviar = [];
  const enCalle = [];
  const terminadas = [];
  lista.forEach((j) => {
    if (j.estado === 'borrador') porEnviar.push(j);
    else if (j.estado === 'despachada' && motivos(j.resumen).length) atencion.push(j);
    else if (j.estado === 'despachada') enCalle.push(j);
    else terminadas.push(j);
  });

  const abierta = lista.find((j) => j.id === busqueda.get('ruta')) ?? null;
  const vista = abierta?.id ?? 'todas';
  const parada = tocada.vista === vista ? tocada.id : null;
  const setParada = (id) => setTocada({ vista, id });
  const activas = [...atencion, ...enCalle];
  const dibujadas = abierta ? [abierta] : activas.slice(0, MAX_TRAZOS);
  const todosLosTrazos = useTrazos(dibujadas);
  const claveTrazos = dibujadas.map((j) => `${j.id}${todosLosTrazos[j.id] ? '' : '…'}`).join();
  // Un arreglo nuevo en cada posición haría redibujar la línea en el mapa sin que cambie.
  const trazos = useMemo(
    () =>
      dibujadas
        .filter((j) => todosLosTrazos[j.id])
        .map((j) => ({ clave: j.id, puntos: todosLosTrazos[j.id] })),
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [claveTrazos],
  );

  if (!items && !error) return <Espera sx={{ p: 2 }} />;

  const abrir = (id) => setBusqueda({ ruta: id });

  // La que falta enviar: la de hoy si está en la lista; si no, cualquiera en el historial.
  const pasos =
    puedeActuar &&
    pasosDe({
      preparacion,
      gestionaUsuarios,
      saltoConductor,
      onNuevoConductor,
      onNueva,
      onSaltar: () => {
        localStorage.setItem(claveSalto(cuenta), '1');
        setSaltoConductor(true);
      },
      onEnviar: () => {
        const borrador = lista.find((j) => j.estado === 'borrador');
        navigate(borrador ? `/rutas/${borrador.id}` : '/rutas/cargadas?estado=borrador');
      },
    });
  const primerosPasos = (compacta) =>
    pasos && (
      <PrimerosPasos
        compacta={compacta}
        icono={<RouteIcon />}
        etiqueta="Rutas"
        titulo={tituloDePasos(pasos, 'Empecemos por tu primera ruta')}
        texto={`En ${pasos.length} pasos le mandás la ruta al conductor y ves desde acá qué entregó y a qué hora.`}
        pasos={pasos}
      />
    );
  if (items && lista.length === 0 && pasos) return primerosPasos(false);

  const botonEnviar = (j, principal) =>
    puedeActuar && (
      <Button fullWidth variant={principal ? 'contained' : 'outlined'} onClick={() => despachar(j)}>
        {j.conductorUserId ? 'Enviar al conductor' : 'Activar la ruta'}
      </Button>
    );

  const tarjeta = (j, i) => {
    const pide = atencion.includes(j);
    const borrador = j.estado === 'borrador';
    const est = estadoDe(j);
    const ps = paradasDe(j);
    const hechas = ps.slice(1).filter((p) => p.estado === 'hecha').length;
    const pasadas = ps.filter((p) => ['hecha', 'fallo'].includes(p.estado)).length;
    const tramos = Math.max(1, ps.length - 1);
    let avance = null;
    if (pasadas > 0) avance = pasadas > tramos ? 1 : (pasadas - 0.5) / tramos;
    let acciones = null;
    if (borrador) acciones = botonEnviar(j, i === 0);
    else if (pide) {
      acciones = (
        <Button
          fullWidth
          data-aprender="ver-que-paso"
          variant={i === 0 ? 'contained' : 'outlined'}
          onClick={() => navigate(`/rutas/${j.id}`)}
        >
          Ver qué pasó
        </Button>
      );
    }
    return (
      <TarjetaVehiculo
        key={j.id}
        tipo="camion"
        nombre={nombreDeRuta(j, nombreConductor)}
        // Manda la tarjeta: si la pasó otra persona, se nombra a quien maneja de verdad.
        detalle={`${nombreVehiculo(j.traccarDeviceId)} · ${nombreConductor(
          j.tarjeta?.estado === 'otro' ? j.tarjeta.conductorId : j.conductorUserId,
        )}`}
        tono={est.tono}
        estado={est.texto}
        grande={
          borrador
            ? { numero: tramos, unidad: tramos === 1 ? 'lugar' : 'lugares' }
            : { numero: hechas, unidad: `de ${tramos}` }
        }
        tira={
          <Avance
            avance={avance}
            puntos={ps.map((p, k) => ({ clave: p.id, lugar: k / tramos, estado: p.estado }))}
          />
        }
        lineas={[
          ...(pide ? motivos(j.resumen ?? {}).map((t) => `${t}.`) : []),
          ...(j.tarjeta?.estado === 'otro'
            ? [`Maneja con su tarjeta, no ${nombreConductor(j.conductorUserId)}.`]
            : []),
          ...(j.tarjeta?.estado === 'desconocida'
            ? [`Se pasó una tarjeta sin registrar (${j.tarjeta.codigo}).`]
            : []),
        ]}
        pie={
          borrador ? `Sale ${hora(ps[0]?.horaEstimada)}. El conductor no la tiene.` : haciaDonde(j)
        }
        onAbrir={() => abrir(j.id)}
        acciones={acciones}
      />
    );
  };

  let frase;
  if (atencion.length === 1) {
    frase = `«${nombreDeRuta(atencion[0], nombreConductor)}» necesita ayuda`;
  } else if (atencion.length) frase = `${atencion.length} rutas necesitan ayuda`;
  else if (enCalle.length === 1) {
    frase = `${nombreVehiculo(enCalle[0].traccarDeviceId)} va bien`;
  } else if (enCalle.length) frase = `Las ${enCalle.length} rutas van bien`;
  else if (porEnviar.length)
    frase = plural(porEnviar.length, 'ruta por enviar', 'rutas por enviar');
  else if (terminadas.length) frase = 'Por hoy ya terminaron';
  else frase = 'Hoy no hay rutas todavía';

  // En el mapa, los vehículos que andan con una ruta; sin ninguna en la calle, toda la flota, para
  // saber dónde está cada uno antes de mandar la primera.
  const enRuta = new Map(dibujadas.map((j) => [j.traccarDeviceId, j]));
  const ids = enRuta.size ? [...enRuta.keys()] : flota.map((v) => v.id);
  const vehiculos = ids
    .filter((id) => posiciones[id])
    .map((id) => {
      const j = enRuta.get(id);
      return {
        clave: j?.id ?? `v-${id}`,
        nombre: nombreVehiculo(id),
        lat: posiciones[id].latitude,
        lon: posiciones[id].longitude,
        rumbo: posiciones[id].course,
        ...imagenDe(devices[id], 'truck'),
        pideAyuda: atencion.includes(j),
      };
    });
  const paradas = dibujadas.flatMap((j) =>
    paradasDe(j).map((p) => ({
      clave: p.id,
      nombre: p.punto.nombre,
      estado: p.estado,
      lat: Number(p.punto.latitud),
      lon: Number(p.punto.longitud),
    })),
  );

  const elegida = paradas.find((p) => p.clave === parada);
  const encuadre = elegida
    ? {
        clave: `p-${parada}`,
        puntos: [
          [elegida.lon - 0.004, elegida.lat - 0.003],
          [elegida.lon + 0.004, elegida.lat + 0.003],
        ],
      }
    : {
        clave: `r-${abierta?.id ?? 'todas'}-${claveTrazos}`,
        puntos: [
          ...trazos.flatMap((t) => t.puntos),
          ...paradas.map((p) => [p.lon, p.lat]),
          ...vehiculos.map((v) => [v.lon, v.lat]),
        ],
      };

  const guardadas = [...(plantillas ?? [])].sort((a, b) => b.usos - a.usos).slice(0, 5);

  return (
    <Tablero
      vehiculos={vehiculos}
      elegido={abierta?.id}
      onElegir={(clave) => lista.some((j) => j.id === clave) && abrir(clave)}
      lineas={trazos}
      paradas={paradas}
      paradaElegida={parada}
      onElegirParada={setParada}
      encuadre={encuadre}
      vista={vista}
    >
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {abierta ? (
        <DetalleRuta
          j={abierta}
          nombre={nombreDeRuta(abierta, nombreConductor)}
          vehiculo={nombreVehiculo(abierta.traccarDeviceId)}
          conductor={nombreConductor(
            abierta.tarjeta?.estado === 'otro'
              ? abierta.tarjeta.conductorId
              : abierta.conductorUserId,
          )}
          tarjeta={
            <LineaTarjeta
              tarjeta={abierta.tarjeta}
              quien={nombreConductor(abierta.tarjeta?.conductorId)}
              asignado={nombreConductor(abierta.conductorUserId)}
            />
          }
          parada={parada}
          onParada={setParada}
          onVolver={() => setBusqueda({})}
          enviar={abierta.estado === 'borrador' ? botonEnviar(abierta, true) : null}
        />
      ) : (
        <>
          <Frase>{frase}</Frase>
          {truncado && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Hoy hay más de 100 rutas: acá se ven las primeras. Todas están en «Historial».
            </Alert>
          )}
          {[...atencion, ...porEnviar, ...enCalle].map(tarjeta)}

          {lista.length === 0 && puedeActuar && (
            <Button fullWidth size="large" variant="contained" onClick={onNueva}>
              Mandar una ruta
            </Button>
          )}
          {lista.length === 0 && puedeActuar && guardadas.length > 0 && (
            <>
              <Subtitulo>O repetí una que ya tenés</Subtitulo>
              {guardadas.map((pl) => (
                <Box
                  key={pl.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    py: 1,
                    borderBottom: 1,
                    borderColor: 'divider',
                  }}
                >
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                      {pl.nombre}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {plural(pl.puntos.length, 'parada', 'paradas')}
                    </Typography>
                  </Box>
                  <Button variant="outlined" onClick={() => onUsar(pl)}>
                    Usar
                  </Button>
                </Box>
              ))}
            </>
          )}

          {terminadas.length > 0 && (
            <Button
              fullWidth
              color="inherit"
              onClick={() => navigate(`/rutas/cargadas?desde=${hoyLocal()}&hasta=${hoyLocal()}`)}
              sx={{ justifyContent: 'space-between', mt: 1 }}
            >
              <span>{plural(terminadas.length, 'terminada hoy', 'terminadas hoy')}</span>
              <span>Ver cómo les fue</span>
            </Button>
          )}
          {primerosPasos(true)}
        </>
      )}
    </Tablero>
  );
};

export default HoyRutas;
