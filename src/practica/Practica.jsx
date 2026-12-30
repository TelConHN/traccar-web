// Lo que se ve de «Aprender»: la franja de arriba con la lección, el anillo que marca dónde tocar y
// la invitación en las pantallas vacías.
//
// No usa TourGuiado porque ese explica y bloquea la pantalla; acá la persona tiene que tocar lo de
// verdad. Por eso el anillo no atrapa toques y las instrucciones van en la franja, que ocupa su
// propio lugar y no tapa nada.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Portal,
  Stack,
  Typography,
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import CheckIcon from '@mui/icons-material/Check';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { LECCIONES, leccionDe } from './lecciones';
import {
  anotar,
  empezarLeccion,
  enServicio,
  entrar,
  leerPractica,
  mostrarPaso,
  pedirSalida,
  reiniciar,
  salir as apagar,
  terminarLeccion,
  usePractica,
} from './estado';

const CADA_MS = 250;
const MARGEN = 5;
/// Cuánto se insiste en dejar a la vista lo que hay que tocar: la pantalla termina de cargar y se
/// acomoda. Pasado eso, la persona se desplaza como quiera.
const TRAER_MS = 1500;

/// La empresa de ejemplo de cada servicio y dónde se puede practicar.
const EMPRESA = {
  transporte: 'una escuela inventada',
  rutas: 'una empresa de reparto inventada',
};
const SECCIONES = {
  transporte: '«Ahora», «Estudiantes», «Enlaces», «Recorridos», «Horarios» y «Buses y conductores»',
  rutas: '«Ahora», «Rutas» y «Conductores»',
};

/// Para la página de cada servicio: si se está practicando, y una clave distinta para la pantalla de
/// verdad y la de práctica. Con ella, al entrar, salir o empezar de nuevo se monta otra desde cero y
/// no queda en pantalla nada de la anterior.
export const usePaginaDePractica = (servicio) => {
  const { activa, servicio: cual, saliendo, version } = usePractica();
  const { pathname } = useLocation();
  const practica = activa && cual === servicio;

  useEffect(() => {
    if (practica && saliendo && pathname === `/${servicio}`) apagar();
  }, [practica, saliendo, pathname, servicio]);
  // Irse del servicio termina la práctica.
  useEffect(
    () => () => {
      if (!enServicio(servicio)) apagar();
    },
    [servicio],
  );

  return { practica, clave: practica ? `practica-${version}` : 'real' };
};

export const useAprender = (servicio) => {
  const navigate = useNavigate();
  return () => {
    entrar(servicio);
    navigate(`/${servicio}`);
  };
};

/// Para las pantallas donde un administrador no tiene nada que tocar.
export const InvitacionAprender = ({ servicio }) => {
  const aprender = useAprender(servicio);
  return (
    <Paper variant="outlined" sx={{ m: 2, p: 2.5, maxWidth: 640 }}>
      <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
        ¿Querés aprender a usarlo?
      </Typography>
      <Typography sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
        Practicá con {EMPRESA[servicio]}, en estas mismas pantallas y paso a paso. No hace falta
        ningún cliente y nada de lo que hagas se guarda.
      </Typography>
      <Button variant="contained" startIcon={<SchoolIcon />} onClick={aprender}>
        Aprender practicando
      </Button>
    </Paper>
  );
};

export const FueraDePractica = ({ servicio }) => (
  <Alert severity="info" sx={{ m: 2 }}>
    Esta sección todavía no está en la práctica. Podés practicar en {SECCIONES[servicio]}.
  </Alert>
);

const Instruccion = ({ paso }) => (
  <>
    <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
      {paso.titulo} · paso {paso.numero} de {paso.total}
    </Typography>
    <Typography sx={{ fontWeight: 600, lineHeight: 1.35 }}>{paso.texto}</Typography>
  </>
);

/// La instrucción dentro de un formulario, que cubre la franja. Fuera de la práctica no es nada.
export const PasoDePractica = () => {
  const { activa, paso } = usePractica();
  if (!activa || !paso) return null;
  return (
    <Box
      role="status"
      sx={{
        p: 1.5,
        borderRadius: 2,
        borderLeft: 6,
        borderColor: 'marca.main',
        bgcolor: 'action.hover',
      }}
    >
      <Instruccion paso={paso} />
    </Box>
  );
};

/// En lugar del botón de WhatsApp, que es un enlace de verdad: practicando no se abre nada, se
/// muestra el mensaje que saldría.
export const EnviarDePrueba = ({ texto }) => {
  const [visto, setVisto] = useState(false);
  if (visto) {
    return (
      <Alert severity="success" icon={<WhatsAppIcon />}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          Así le llegaría. No se mandó nada.
        </Typography>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {texto}
        </Typography>
      </Alert>
    );
  }
  return (
    <Button
      data-aprender="whatsapp-prueba"
      variant="contained"
      size="large"
      startIcon={<WhatsAppIcon />}
      onClick={() => {
        setVisto(true);
        anotar({ whatsapp: true });
      }}
    >
      Enviar por WhatsApp
    </Button>
  );
};

/// La lección que sigue y, en un menú, todas con las que ya hizo.
const ElegirLeccion = ({ lecciones, leccion, terminadas, onEmpezar }) => {
  const [ancla, setAncla] = useState(null);
  const desde = lecciones.indexOf(leccion) + 1;
  const sigue = [...lecciones.slice(desde), ...lecciones.slice(0, desde)].find(
    (l) => !terminadas.includes(l.clave),
  );
  return (
    <>
      {sigue && (
        <Button variant="contained" size="small" onClick={() => onEmpezar(sigue)}>
          {leccion ? 'Siguiente' : 'Empezar'}: {sigue.titulo}
        </Button>
      )}
      <Button variant="outlined" size="small" onClick={(e) => setAncla(e.currentTarget)}>
        Ver las {lecciones.length} lecciones
      </Button>
      <Menu anchorEl={ancla} open={Boolean(ancla)} onClose={() => setAncla(null)}>
        {lecciones.map((l, i) => (
          <MenuItem
            key={l.clave}
            onClick={() => {
              setAncla(null);
              onEmpezar(l);
            }}
            sx={{ minHeight: 44, whiteSpace: 'normal' }}
          >
            <ListItemIcon>
              {terminadas.includes(l.clave) ? (
                <CheckIcon color="success" titleAccess="Hecha" />
              ) : (
                <Typography>{i + 1}</Typography>
              )}
            </ListItemIcon>
            {l.titulo}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

/// ¿Se puede tocar? No, si hay un formulario o un menú abierto encima que no es el suyo.
const alcanzable = (elemento) => {
  const encima = [...document.querySelectorAll('.MuiModal-root')].at(-1);
  return !encima || encima.contains(elemento);
};

/// La parte de la pantalla donde se puede ver: lo que se desplaza queda por debajo del encabezado, de
/// la franja y del menú del teléfono, y ahí el anillo marcaría otra cosa.
const zonaVisible = (elemento) => {
  let caja = elemento.parentElement;
  while (caja && !/auto|scroll/.test(getComputedStyle(caja).overflowY)) caja = caja.parentElement;
  const r = caja?.getBoundingClientRect();
  return {
    arriba: Math.max(0, r?.top ?? 0),
    abajo: Math.min(window.innerHeight, r?.bottom ?? window.innerHeight),
  };
};

/// Mira la pantalla un par de veces por segundo: en qué paso va y dónde está lo que hay que tocar.
const useSeguimiento = (leccion, terminada) => {
  const [aro, setAro] = useState(null);
  useEffect(() => {
    if (!leccion || terminada) {
      setAro(null);
      return undefined;
    }
    let mostrado = null;
    let traido = null;
    const mirar = () => {
      const ctx = { ruta: window.location.pathname, hechos: leerPractica().hechos };
      const i = leccion.pasos.findIndex((p) => !p.hecho(ctx));
      if (i < 0) {
        terminarLeccion(leccion.clave);
        return;
      }
      const { texto, objetivo } = leccion.pasos[i];
      const dice = typeof texto === 'function' ? texto(ctx) : texto;
      if (mostrado !== dice) {
        mostrado = dice;
        mostrarPaso({
          titulo: leccion.titulo,
          numero: i + 1,
          total: leccion.pasos.length,
          texto: dice,
        });
      }
      const elemento = objetivo(ctx);
      if (!elemento || !alcanzable(elemento)) {
        setAro(null);
        return;
      }
      const { arriba, abajo } = zonaVisible(elemento);
      if (traido?.elemento !== elemento) traido = { elemento, hasta: Date.now() + TRAER_MS };
      if (Date.now() < traido.hasta) {
        const antes = elemento.getBoundingClientRect();
        if (antes.top < arriba || antes.bottom > abajo)
          elemento.scrollIntoView({ block: 'center' });
      }
      const r = elemento.getBoundingClientRect();
      const top = Math.max(arriba, r.top - MARGEN);
      const height = Math.min(abajo, r.bottom + MARGEN) - top;
      if (height < MARGEN * 3) {
        setAro(null);
        return;
      }
      setAro((a) =>
        a?.top === top && a.left === r.left && a.width === r.width && a.height === height
          ? a
          : { top, left: r.left, width: r.width, height },
      );
    };
    mirar();
    const reloj = window.setInterval(mirar, CADA_MS);
    window.addEventListener('scroll', mirar, true);
    window.addEventListener('resize', mirar);
    return () => {
      window.clearInterval(reloj);
      window.removeEventListener('scroll', mirar, true);
      window.removeEventListener('resize', mirar);
    };
  }, [leccion, terminada]);
  return aro;
};

const Aro = ({ aro }) => (
  <Portal>
    <Box
      aria-hidden
      sx={{
        position: 'fixed',
        top: aro.top,
        left: Math.max(2, aro.left - MARGEN),
        width: aro.width + MARGEN * 2,
        height: aro.height,
        maxWidth: `calc(100vw - ${Math.max(2, aro.left - MARGEN) + 2}px)`,
        boxSizing: 'border-box',
        border: 4,
        borderColor: 'marca.main',
        outline: '2px solid rgba(0,0,0,.65)',
        borderRadius: 2,
        zIndex: (theme) => theme.zIndex.modal + 1,
        pointerEvents: 'none',
      }}
    />
  </Portal>
);

export const FranjaPractica = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { servicio, leccion: clave, terminada, terminadas, paso } = usePractica();
  const leccion = leccionDe(servicio, clave);
  const aro = useSeguimiento(leccion, terminada);

  const empezar = (l) => {
    // Repetida, o con la empresa como la dejó otra lección, los pasos ya no calzarían.
    if (l.limpia || leccion?.limpia || terminadas.includes(l.clave)) reiniciar();
    empezarLeccion(l.clave);
    navigate(l.inicio);
  };
  const deNuevo = () => {
    reiniciar();
    navigate(leccion?.inicio ?? `/${servicio}`);
  };
  const salir = () => {
    pedirSalida();
    navigate(`/${servicio}`);
  };
  const enSuLugar = leccion?.lugar
    ? leccion.lugar.test(pathname)
    : pathname.startsWith(leccion?.inicio);
  const perdida = leccion && !terminada && !enSuLugar;

  return (
    <Box
      component="section"
      aria-label="Práctica"
      sx={{ flexShrink: 0, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
    >
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          px: { xs: 1.5, md: 2 },
          bgcolor: 'marca.main',
          color: 'marca.contrastText',
        }}
      >
        <Typography variant="body2" sx={{ flexGrow: 1, fontWeight: 700 }}>
          Estás practicando: nada se guarda
        </Typography>
        <Button color="inherit" size="small" onClick={deNuevo}>
          Empezar de nuevo
        </Button>
        <Button color="inherit" size="small" onClick={salir}>
          Salir
        </Button>
      </Stack>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ px: { xs: 1.5, md: 2 }, py: 1, alignItems: { sm: 'center' } }}
      >
        <Box role="status" sx={{ flexGrow: 1, minWidth: 0 }}>
          {!leccion && (
            <Typography sx={{ fontWeight: 600 }}>
              Es {EMPRESA[servicio]}. ¿Qué querés aprender?
            </Typography>
          )}
          {leccion && terminada && (
            <>
              <Typography sx={{ fontWeight: 700 }}>¡Listo!</Typography>
              <Typography variant="body2">{leccion.final}</Typography>
            </>
          )}
          {leccion && !terminada && perdida && (
            <Typography sx={{ fontWeight: 600 }}>
              Saliste de la lección «{leccion.titulo}». Podés mirar con calma y volver cuando
              quieras.
            </Typography>
          )}
          {leccion && !terminada && !perdida && paso && <Instruccion paso={paso} />}
        </Box>
        {(!leccion || terminada || perdida) && (
          <Stack
            direction={{ xs: 'row', sm: 'column', md: 'row' }}
            spacing={1}
            useFlexGap
            sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' }, flexShrink: 0 }}
          >
            {perdida ? (
              <Button variant="contained" size="small" onClick={() => navigate(leccion.inicio)}>
                Volver a la lección
              </Button>
            ) : (
              <ElegirLeccion
                lecciones={LECCIONES[servicio]}
                leccion={leccion}
                terminadas={terminadas}
                onEmpezar={empezar}
              />
            )}
          </Stack>
        )}
      </Stack>
      {aro && !perdida && <Aro aro={aro} />}
    </Box>
  );
};
