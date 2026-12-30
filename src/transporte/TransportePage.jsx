// Transporte: supervisión de recorridos fijos para cualquier cliente — escuelas, empresas que
// llevan a su personal, rutas públicas, turismo.
//
// Es otro servicio que Rutas —otro ícono, otro menú, otras palabras— aunque por dentro comparta la
// sesión y el servidor. Cada sección tiene su propia dirección (`/transporte/recorridos`, …) y
// la página decide qué mostrar leyendo esa dirección, igual que el menú de la izquierda.
//
// El recorrido de quien entra por primera vez:
//   1. ¿Qué transporte manejás? — una sola pregunta, con cuatro tarjetas.
//   2. Primeros pasos — con las palabras de su operación («estudiantes», «colaboradores»…).
// Nunca una pantalla vacía: quien entra tiene que saber qué hacer primero, no adivinarlo.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import ConstructionIcon from '@mui/icons-material/Construction';
import SchoolIcon from '@mui/icons-material/School';
import FactoryIcon from '@mui/icons-material/Factory';
import DepartureBoardIcon from '@mui/icons-material/DepartureBoard';
import LuggageIcon from '@mui/icons-material/Luggage';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import LayoutServicio from '../servicios/LayoutServicio';
import { useEffectAsync } from '../reactHelper';
import { useAdministrator } from '../common/util/permissions';
import SelectorCliente from '../servicios/SelectorCliente';
import { useClienteAdmin } from '../servicios/clienteAdmin';
import { PestanasDePuerta, useSeccionesTransporte } from './TransporteMenu';
import GuiaPasos, { GuiaContext, irAlPaso, pasoHecho } from './GuiaPasos';
import PrimerosPasos, { tituloDePasos } from '../servicios/PrimerosPasos';
import { whatsappTelcon } from '../servicios/contacto';
import Lineas from './Lineas';
import NuevaLinea from './NuevaLinea';
import LineaDetalle from './LineaDetalle';
import Hoy from './Hoy';
import Turnos from './Turnos';
import Alertas from './Alertas';
import ViajeDetalle from './ViajeDetalle';
import Equipos from './Equipos';
import Reportes from './Reportes';
import Pasajeros from './Pasajeros';
import Compartir from './Compartir';
import Abordaje from './Abordaje';
import Conductores from './Conductores';
import transporteApi from './api';
import TourGuiado, { useTour } from '../servicios/TourGuiado';
import { pasosTransporte } from '../servicios/pasosTour';
import { OPERACIONES, ORDEN_OPERACIONES } from './operaciones';
import { existeSeccion, puedeVer, seccionDe, seccionesVisibles } from './secciones';
import Espera from '../servicios/Espera';
import {
  FranjaPractica,
  FueraDePractica,
  InvitacionAprender,
  useAprender,
  usePaginaDePractica,
} from '../practica/Practica';

const ICONO_OPERACION = {
  escolar: <SchoolIcon />,
  personal: <FactoryIcon />,
  linea: <DepartureBoardIcon />,
  otro: <LuggageIcon />,
};

/// La única pregunta antes de empezar. Se elige una tarjeta y se confirma con un botón: tocar una
/// tarjeta por error no puede cambiarle las pantallas a toda la cuenta.
const EleccionOperacion = ({ actual, onGuardada, esCambio, demo }) => {
  const [elegida, setElegida] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const { operacion, resembrada } = await transporteApi.configurar(elegida);
      onGuardada(operacion, resembrada);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 820 }}>
      <Typography
        variant="h5"
        component="h1"
        sx={{
          fontWeight: 600,
        }}
      >
        {esCambio ? 'Tipo de transporte' : '¿Qué transporte manejás?'}
      </Typography>
      <Typography
        sx={{
          color: 'text.secondary',
          mt: 0.5,
          mb: 2.5,
        }}
      >
        {/* En una demo el tipo decide lo que se ve —el recorrido, los pasajeros, el nombre de los
            buses—, así que cambiarlo la vuelve a armar. En una cuenta de verdad no se toca nada
            de lo que el cliente cargó: solo cambian las palabras y las secciones. */}
        {!esCambio
          ? 'Así te mostramos las palabras y los pasos que te sirven. Lo podés cambiar después en Configuración.'
          : demo
            ? 'Esta es una demo: al cambiarlo se vuelve a armar con ese tipo de transporte — el recorrido, los pasajeros de ejemplo y el nombre de los buses. Tarda unos segundos.'
            : 'Cambiarlo cambia las palabras y las secciones para toda la cuenta. Tus recorridos y horarios no se tocan.'}
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        {ORDEN_OPERACIONES.map((clave) => {
          const op = OPERACIONES[clave];
          const seleccionada = elegida === clave;
          return (
            <Card
              key={clave}
              variant="outlined"
              sx={{
                borderWidth: 2,
                borderColor: seleccionada ? 'primary.main' : 'divider',
              }}
            >
              <CardActionArea
                onClick={() => setElegida(clave)}
                aria-pressed={seleccionada}
                sx={{ p: 2, height: '100%', alignItems: 'flex-start' }}
              >
                <Stack
                  direction="row"
                  spacing={1.5}
                  sx={{
                    alignItems: 'flex-start',
                  }}
                >
                  <Avatar
                    sx={{
                      bgcolor: seleccionada ? 'primary.main' : 'action.selected',
                      color: seleccionada ? 'primary.contrastText' : 'text.primary',
                    }}
                  >
                    {ICONO_OPERACION[clave]}
                  </Avatar>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{
                        alignItems: 'center',
                      }}
                    >
                      <Typography
                        sx={{
                          fontWeight: 600,
                        }}
                      >
                        {op.nombre}
                      </Typography>
                      {seleccionada && <CheckCircleIcon color="primary" fontSize="small" />}
                    </Stack>
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'text.secondary',
                        mt: 0.25,
                      }}
                    >
                      {op.resumen}
                    </Typography>
                  </Box>
                </Stack>
              </CardActionArea>
            </Card>
          );
        })}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}

      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          alignItems: 'center',
          mt: 2.5,
        }}
      >
        <Button
          variant="contained"
          disabled={!elegida || elegida === actual || guardando}
          onClick={guardar}
        >
          {guardando && demo && esCambio
            ? 'Armando la demo…'
            : esCambio
              ? 'Guardar cambio'
              : 'Continuar'}
        </Button>
        {!elegida && (
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
            }}
          >
            Elegí una opción para seguir.
          </Typography>
        )}
      </Stack>
    </Box>
  );
};

/// `preparacion` dice cuántos recorridos, horarios, pasajeros y enlaces hay (ver GET /hoy): lo
/// hecho queda marcado y el botón grande es siempre el del primer paso que falta. Compacta, es
/// una sola tarjeta con ese paso, para cuando los buses ya salen pero falta algo opcional.
const PrimerosPasosTransporte = ({ perfil, preparacion, compacta }) => {
  const navigate = useNavigate();
  const op = OPERACIONES[perfil.operacion];
  const buses = perfil.vehiculos;
  const pasos = op.pasos.map((paso) => ({
    clave: paso.titulo,
    titulo: paso.titulo,
    detalle: paso.detalle,
    listo: pasoHecho(paso, preparacion),
    accion: { texto: 'Empezar', onClick: () => irAlPaso(navigate, paso) },
  }));
  const hechos = pasos.filter((x) => x.listo).length;
  return (
    <PrimerosPasos
      compacta={compacta}
      icono={<DirectionsBusIcon />}
      etiqueta={op.nombre}
      titulo={tituloDePasos(pasos, 'Empecemos por tu primer recorrido')}
      texto={
        hechos === 0
          ? `En ${pasos.length} pasos ${op.promesa}`
          : `Llevás ${hechos} de ${pasos.length}. Podés salir y seguir después.`
      }
      // Los buses con el servicio, con nombre: confirma que el contrato quedó bien antes de empezar
      // a armar nada, y evita el «¿y dónde está mi bus?» del primer día.
      extra={
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{
            flexWrap: 'wrap',
            mb: 3,
          }}
        >
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
              alignSelf: 'center',
            }}
          >
            {buses.length === 1
              ? '1 bus con el servicio:'
              : `${buses.length} buses con el servicio:`}
          </Typography>
          {buses.map((b) => (
            <Chip key={b.id} size="small" icon={<DirectionsBusIcon />} label={b.nombre} />
          ))}
        </Stack>
      }
      pasos={pasos}
    />
  );
};

/// Alertas y reportes salen de los viajes, y sin horario no hay ninguno: en vez de filtros sobre una
/// lista vacía, se dice qué va a aparecer y cuándo. El botón para seguir lo trae la guía de arriba.
const SinViajesTodavia = ({ titulo, texto }) => (
  <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 640 }}>
    <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
      {titulo}
    </Typography>
    <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>{texto}</Typography>
  </Box>
);

/// Al cliente sin tipo de transporte le falta un paso que hace TelConHN. Antes solo leía «estamos
/// terminando» y quedaba sin nada que hacer: ahora sabe qué falta y tiene cómo pedirlo.
const FaltaElTipo = () => (
  <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 640 }}>
    <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
      Falta un paso de nuestra parte
    </Typography>
    <Typography sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
      Tenemos que marcar qué transporte manejás —escolar, de personal, ruta pública o turismo— para
      mostrarte las palabras y los pasos que te sirven. Escribinos y lo dejamos listo.
    </Typography>
    <Button
      variant="contained"
      startIcon={<WhatsAppIcon />}
      href={whatsappTelcon(
        'Hola, quiero empezar a usar Transporte en mi cuenta. Falta marcar qué tipo de transporte manejo.',
      )}
      target="_blank"
      rel="noopener noreferrer"
    >
      Escribir a TelConHN
    </Button>
  </Box>
);

/// Una sección que todavía no tiene contenido dice qué va a haber ahí, en vez de mostrar una tabla
/// sin filas.
const SeccionVacia = ({ seccion }) => (
  <Stack
    spacing={1.5}
    sx={{
      alignItems: 'center',
      textAlign: 'center',
      p: 4,
      maxWidth: 520,
      mx: 'auto',
      mt: 4,
    }}
  >
    <Avatar sx={{ width: 56, height: 56, bgcolor: 'action.selected', color: 'text.secondary' }}>
      <ConstructionIcon />
    </Avatar>
    <Typography variant="h6" component="h1">
      {seccion.titulo}
    </Typography>
    <Typography
      sx={{
        color: 'text.secondary',
      }}
    >
      {seccion.descripcion}
    </Typography>
    <Chip size="small" label="En construcción" variant="outlined" />
  </Stack>
);

/// Lo que ya contesta la empresa de ejemplo de «Aprender» (ver practica/mundo.js).
const EN_PRACTICA = new Set([
  'hoy',
  'recorridos',
  'horarios',
  'pasajeros',
  'conductores',
  'compartir',
]);

const Transporte = ({ practica }) => {
  const { pathname } = useLocation();
  // Lo que sigue a la sección en la dirección: `/transporte/recorridos/nueva` o el id de uno.
  const subruta = pathname.split('/')[3] ?? null;
  // `/transporte/viajes/:id` no es una sección del menú: es el detalle al que llevan «Hoy», las
  // alertas y los reportes. Se resuelve antes que la sección para que el menú marque «Hoy».
  const viajeId = pathname.startsWith('/transporte/viajes/') ? subruta : null;
  const navigate = useNavigate();
  const admin = useAdministrator();
  // Transporte es entero de UNA cuenta —su tipo de operación, sus recorridos, su gente—: un
  // administrador tiene que elegir el cliente antes de ver o configurar nada.
  const clienteElegido = useClienteAdmin();
  const clienteId = admin && !practica ? (clienteElegido?.id ?? null) : null;
  const requiereCliente = admin && !clienteId && !practica;
  const aprender = useAprender('transporte');
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState('');

  // `recarga` fuerza volver a pedir el perfil sin cambiar de cliente: después de rearmar una demo
  // cambian hasta los nombres de los buses, y lo que quedó en pantalla ya no es lo que hay.
  const [recarga, setRecarga] = useState(0);
  // Lo que dice la guía de primeros pasos: si muestra su botón y cuánto hay armado. Las secciones
  // lo leen para no poner otro botón amarillo al lado del suyo.
  const [guia, setGuia] = useState({ manda: false, preparacion: null });

  useEffectAsync(async () => {
    setPerfil(null);
    setError('');
    try {
      setPerfil(await transporteApi.perfil());
    } catch (e) {
      setError(e.message);
    }
  }, [clienteId, recarga]);

  const operacion = perfil?.operacion ?? null;
  const pedida = seccionDe(pathname);
  // Con el título en las palabras de la cuenta («Estudiantes», «Colaboradores»…).
  const seccion =
    seccionesVisibles(operacion)
      .flat()
      .find((s) => s.clave === pedida.clave) ?? pedida;
  const sinServicio = perfil && perfil.vehiculos.length === 0;

  // A «Hoy» cuando la sección pedida no existe para esta cuenta —una ruta pública que llega a
  // «Pasajeros» por un enlace copiado— o cuando todavía falta elegir el tipo de operación. Se
  // cambia la dirección y no solo lo que se dibuja, para que el menú marque dónde está.
  useEffect(() => {
    if (!perfil || pedida.clave === 'hoy' || viajeId) return;
    if (
      requiereCliente ||
      sinServicio ||
      !operacion ||
      !existeSeccion(pedida, operacion) ||
      !puedeVer(pedida.clave, perfil.configura)
    ) {
      navigate('/transporte', { replace: true });
    }
  }, [perfil, operacion, pedida, navigate, sinServicio, requiereCliente, viajeId]);

  const { puertas, ajustes } = useSeccionesTransporte(
    sinServicio || requiereCliente ? null : operacion,
    perfil?.configura,
  );

  // Lo que se hace desde el «+», con las palabras de la operación.
  const gente = OPERACIONES[operacion]?.pasajeros;
  const tareas =
    operacion && perfil.configura && !sinServicio && !requiereCliente
      ? [
          gente && {
            dibujo: 'persona',
            titulo: `Agregar un ${gente.singular}`,
            onClick: () => navigate('/transporte/pasajeros', { state: { nuevo: true } }),
          },
          {
            dibujo: 'conductor',
            titulo: 'Cambiar quién maneja',
            onClick: () => navigate('/transporte/conductores'),
          },
          {
            dibujo: 'telefono',
            titulo: gente
              ? `Que ${gente.quienes === 'familias' ? 'las' : 'los'} ${gente.quienes} vean el bus`
              : 'Publicar por dónde va el bus',
            onClick: () => navigate('/transporte/compartir'),
          },
          {
            dibujo: 'camino',
            titulo: 'Crear un recorrido',
            onClick: () => navigate('/transporte/recorridos/nueva'),
          },
        ].filter(Boolean)
      : null;

  const guardada = (nueva, resembrada) => {
    if (resembrada) setRecarga((n) => n + 1);
    else setPerfil((p) => ({ ...p, operacion: nueva }));
  };

  // Introducción guiada: sola la primera vez que la persona entra con el tipo de transporte ya
  // elegido (antes solo hay una pregunta, no hay nada que recorrer).
  const tour = useTour(
    'transporte',
    Boolean(perfil && operacion && !sinServicio && !requiereCliente && !practica),
  );

  let contenido = null;
  if (perfil && !sinServicio && requiereCliente) {
    contenido = (
      <>
        <Alert severity="info" sx={{ m: 2 }}>
          Elegí un cliente arriba para ver o configurar su Transporte. Lo que configures queda a
          nombre de ese cliente y él lo ve como suyo.
        </Alert>
        <InvitacionAprender servicio="transporte" />
      </>
    );
  } else if (perfil && !sinServicio) {
    if (!operacion) {
      contenido = admin ? (
        // Con clave por cliente: cambiar de cliente no arrastra la tarjeta marcada del anterior.
        <EleccionOperacion key={clienteId ?? 'propia'} actual={null} onGuardada={guardada} />
      ) : (
        <FaltaElTipo />
      );
    } else if (practica && !viajeId && !EN_PRACTICA.has(pedida.clave)) {
      contenido = <FueraDePractica servicio="transporte" />;
    } else if (viajeId) {
      contenido = <ViajeDetalle key={viajeId} viajeId={viajeId} puedeEditar={perfil.configura} />;
    } else if (pedida.clave === 'hoy') {
      // Con viajes de hoy, la tira de cada recorrido; sin recorrido con horario, los primeros
      // pasos. Hoy decide cuál con lo que le contesta el servidor.
      contenido = (
        <Hoy
          key={clienteId ?? 'propia'}
          perfil={perfil}
          primerosPasos={(preparacion, compacta) => (
            <PrimerosPasosTransporte
              perfil={perfil}
              preparacion={preparacion}
              compacta={compacta}
            />
          )}
        />
      );
    } else if (pedida.clave === 'horarios') {
      contenido = <Turnos key={clienteId ?? 'propia'} perfil={perfil} />;
    } else if (
      (pedida.clave === 'alertas' || pedida.clave === 'reportes') &&
      perfil.configura &&
      guia.preparacion?.horarios === 0
    ) {
      contenido =
        pedida.clave === 'alertas' ? (
          <SinViajesTodavia
            titulo="Todavía no hay nada que vigilar"
            texto="Las alertas aparecen cuando un bus hace su recorrido en su horario: si se desvía, si pasa una parada de largo o si va más rápido de lo permitido. Primero hace falta un recorrido con bus y hora."
          />
        ) : (
          <SinViajesTodavia
            titulo="Todavía no hay viajes"
            texto="Acá vas a ver cómo cumplió cada recorrido, cada bus y cada conductor, para exportar o imprimir. Los reportes empiezan con el primer viaje de un horario."
          />
        );
    } else if (pedida.clave === 'alertas' && perfil.configura) {
      contenido = <Alertas key={clienteId ?? 'propia'} puedeEditar={perfil.configura} />;
    } else if (pedida.clave === 'equipos' && perfil.configura) {
      contenido = <Equipos key={clienteId ?? 'propia'} perfil={perfil} />;
    } else if (pedida.clave === 'reportes' && perfil.configura) {
      contenido = <Reportes key={clienteId ?? 'propia'} perfil={perfil} />;
    } else if (pedida.clave === 'conductores') {
      contenido = <Conductores key={clienteId ?? 'propia'} perfil={perfil} conductorId={subruta} />;
    } else if (pedida.clave === 'pasajeros' && perfil.configura) {
      contenido = (
        <Pasajeros key={clienteId ?? 'propia'} operacion={operacion} pasajeroId={subruta} />
      );
    } else if (pedida.clave === 'compartir' && perfil.configura) {
      contenido = <Compartir key={clienteId ?? 'propia'} operacion={operacion} />;
    } else if (pedida.clave === 'configuracion' && perfil.configura) {
      contenido = (
        <>
          {admin ? (
            <EleccionOperacion
              key={`${clienteId ?? 'propia'}-${operacion}`}
              actual={operacion}
              onGuardada={guardada}
              esCambio
              demo={perfil.demo}
            />
          ) : (
            <Alert severity="info" sx={{ m: 2 }}>
              Tu servicio es <strong>{OPERACIONES[operacion]?.nombre}</strong>. Lo configura
              TelConHN: si tu operación cambió, escribinos y lo ajustamos.
            </Alert>
          )}
          {operacion !== 'linea' && (
            <Abordaje
              perfil={perfil}
              onCambio={(cambio) => setPerfil((p) => ({ ...p, ...cambio }))}
            />
          )}
        </>
      );
    } else if (pedida.clave === 'recorridos') {
      // Un conductor mira los recorridos pero no los cambia (el servidor también lo impide).
      const puedeEditar = perfil.configura;
      if (subruta === 'nueva' && puedeEditar) {
        contenido = (
          <NuevaLinea
            key={clienteId ?? 'propia'}
            vehiculos={perfil.vehiculos}
            operacion={operacion}
          />
        );
      } else if (subruta) {
        contenido = (
          <LineaDetalle
            key={subruta}
            lineaId={subruta}
            puedeEditar={puedeEditar}
            operacion={operacion}
            limitador={perfil.limitador === true}
          />
        );
      } else {
        contenido = (
          <Lineas
            key={clienteId ?? 'propia'}
            puedeEditar={puedeEditar}
            descripcion={seccion.descripcion}
          />
        );
      }
    } else {
      contenido = <SeccionVacia seccion={seccion} />;
    }
  }

  return (
    <LayoutServicio
      servicio="transporte"
      // Sin vehículos con el servicio el menú queda solo con «Ahora», que es donde se explica cómo
      // activarlo: una lista de secciones donde no se puede hacer nada invita a recorrerlas.
      puertas={puertas}
      ajustes={ajustes}
      tareas={tareas}
      demo={perfil?.demo}
      onIntroduccion={
        perfil && operacion && !sinServicio && !requiereCliente && !practica ? tour.abrir : null
      }
      onAprender={admin && !practica ? aprender : null}
      franja={practica && <FranjaPractica />}
      selector={
        admin && !practica && <SelectorCliente servicio="transporte" cliente={clienteElegido} />
      }
    >
      <TourGuiado
        abierto={tour.abierto}
        onCerrar={tour.cerrar}
        pasos={pasosTransporte({ operacion, demo: perfil?.demo })}
      />
      {!perfil && !error && <Espera sx={{ p: 2 }} />}
      {error && (
        <Alert severity="error" sx={{ m: 2 }}>
          {error}
        </Alert>
      )}
      {/* El administrador ve el módulo aunque ningún vehículo lo tenga: a él no le sirve
          «escribinos», le sirve saber dónde se activa. */}
      {sinServicio &&
        (admin ? (
          <>
            <Alert severity="info" sx={{ m: 2 }}>
              {clienteId
                ? `${clienteElegido.nombre} no tiene Transporte activado en ningún vehículo.`
                : 'Ningún vehículo tiene Transporte activado todavía.'}{' '}
              Se activa desde el panel admin, agregando el plan «Transporte» al contrato del
              cliente: el servicio se enciende solo en los vehículos de ese contrato.
            </Alert>
            <InvitacionAprender servicio="transporte" />
          </>
        ) : (
          <Alert severity="info" sx={{ m: 2 }}>
            Ninguno de tus vehículos tiene contratado el servicio de Transporte. Escribinos para
            activarlo.
          </Alert>
        ))}
      {/* En el teléfono baja toda la página de una vez, sin una barra dentro de otra. */}
      <Box
        data-tour="contenido"
        sx={{
          flexGrow: 1,
          minHeight: { xs: 'auto', md: 0 },
          flexShrink: { xs: 0, md: 1 },
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {perfil && operacion && !sinServicio && !requiereCliente && !viajeId && (
          <>
            {!subruta && <PestanasDePuerta operacion={operacion} configura={perfil.configura} />}
            {perfil.configura && pedida.clave !== 'hoy' && (
              <GuiaPasos key={clienteId ?? 'propia'} operacion={operacion} onEstado={setGuia} />
            )}
          </>
        )}
        <GuiaContext
          value={perfil?.configura && pedida.clave !== 'hoy' ? guia : { ...guia, manda: false }}
        >
          {contenido}
        </GuiaContext>
      </Box>
    </LayoutServicio>
  );
};

const TransportePage = () => {
  const { practica, clave } = usePaginaDePractica('transporte');
  return <Transporte key={clave} practica={practica} />;
};

export default TransportePage;
