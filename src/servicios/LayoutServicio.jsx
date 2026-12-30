// El marco común de Rutas y Transporte: un solo menú, siempre a la vista.
//
// Son cuatro puertas y un «+» para hacer algo. En la computadora van en una columna angosta a la
// izquierda; en el teléfono, en una barra abajo, donde llega el pulgar. Antes el teléfono tenía dos
// menús a la vez —la fila de secciones arriba y la barra de Traccar abajo— y en la primera había
// que deslizar para descubrir la mitad de las secciones.
import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  ButtonBase,
  Chip,
  IconButton,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { Link } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import SettingsIcon from '@mui/icons-material/Settings';
import HelpOutlinedIcon from '@mui/icons-material/HelpOutlined';
import BackIcon from '../common/components/BackIcon';
import TemaServicio from './TemaServicio';
import CualUso from './CualUso';
import QueHacer from './QueHacer';
import useServicios from './useServicios';

const NOMBRE = { transporte: 'Transporte', rutas: 'Rutas' };
const ACOSTADO = '@media (orientation: landscape) and (max-height: 500px)';

/// Una puerta: ícono y nombre. La abierta lleva el ícono sobre amarillo y el nombre en negrita, no
/// solo otro color.
const Puerta = ({ titulo, icono, ruta, elegida, pendientes, abajo }) => (
  <ButtonBase
    component={Link}
    to={ruta}
    aria-current={elegida ? 'page' : undefined}
    sx={{
      display: 'flex',
      flexDirection: 'column',
      gap: 0.25,
      color: elegida ? 'text.primary' : 'text.secondary',
      ...(abajo
        ? {
            flex: '1 1 0',
            minWidth: 0,
            height: '100%',
            [ACOSTADO]: { flexDirection: 'row', gap: 0.75 },
          }
        : { width: '100%', height: 72, flexShrink: 0 }),
      '&:hover .icono': { bgcolor: elegida ? 'marca.main' : 'action.hover' },
    }}
  >
    <Box
      className="icono"
      sx={{
        display: 'grid',
        placeItems: 'center',
        width: 52,
        height: 30,
        borderRadius: 4,
        bgcolor: elegida ? 'marca.main' : 'transparent',
        color: elegida ? 'marca.contrastText' : 'inherit',
      }}
    >
      <Badge
        badgeContent={pendientes}
        color="error"
        max={99}
        sx={{ '& .MuiBadge-badge': { right: -3, top: -2 } }}
      >
        {icono}
      </Badge>
    </Box>
    <Box
      component="span"
      sx={{
        fontSize: '0.8125rem',
        lineHeight: 1.2,
        fontWeight: elegida ? 700 : 500,
        textAlign: 'center',
        '@media (max-width: 359px)': { fontSize: '0.6875rem' },
      }}
    >
      {titulo}
    </Box>
  </ButtonBase>
);

const BotonMas = ({ onClick }) => (
  <ButtonBase
    onClick={onClick}
    aria-label="¿Qué necesitás? Agregar o cambiar algo"
    data-tour="mas"
    data-aprender="mas"
    sx={{
      width: 52,
      height: 52,
      borderRadius: '50%',
      flexShrink: 0,
      mx: 0.5,
      bgcolor: 'marca.main',
      color: 'marca.contrastText',
      boxShadow: 3,
      [ACOSTADO]: { width: 42, height: 42 },
      '&:hover': { filter: 'brightness(.94)' },
    }}
  >
    <AddIcon sx={{ fontSize: 30 }} />
  </ButtonBase>
);

/// Pasar de un servicio al otro. Quien tiene uno solo ve su nombre, no un botón que no cambia nada.
const Servicios = ({ servicio }) => {
  const tiene = useServicios();
  if (!tiene.transporte || !tiene.rutas) {
    return (
      <Typography variant="h6" component="p" noWrap sx={{ flexGrow: { xs: 1, md: 0 } }}>
        {NOMBRE[servicio]}
      </Typography>
    );
  }
  return (
    <Box
      component="nav"
      aria-label="Servicio"
      sx={{
        display: 'flex',
        flexGrow: { xs: 1, md: 0 },
        p: 0.5,
        borderRadius: 6,
        bgcolor: 'action.hover',
      }}
    >
      {['transporte', 'rutas'].map((s) => {
        const elegido = s === servicio;
        const Icono = s === 'rutas' ? LocalShippingIcon : DirectionsBusIcon;
        return (
          <ButtonBase
            key={s}
            component={Link}
            to={`/${s}`}
            aria-current={elegido ? 'true' : undefined}
            sx={{
              flex: 1,
              gap: 0.75,
              minHeight: 40,
              px: { xs: 1, md: 2 },
              borderRadius: 5,
              fontSize: '0.9375rem',
              fontWeight: elegido ? 700 : 500,
              color: elegido ? 'text.primary' : 'text.secondary',
              bgcolor: elegido ? 'background.paper' : 'transparent',
              boxShadow: elegido ? 1 : 0,
              '& svg': { fontSize: 20 },
              '&::after': { content: '""', position: 'absolute', inset: '-4px 0' },
            }}
          >
            <Icono />
            {NOMBRE[s]}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

///   puertas: [{ titulo, ruta, icono, elegida, pendientes }]
///   ajustes: { ruta, elegida } o null · tareas: lo del «+», o null si no puede cambiar nada
///   selector: la barra del administrador para elegir cliente
///   onAprender: abrir la práctica, solo para administradores · franja: la de la práctica, siempre a
///   la vista: va fuera de lo que se desplaza
const LayoutServicio = ({
  servicio,
  puertas,
  ajustes,
  tareas,
  demo,
  onIntroduccion,
  selector,
  onAprender,
  franja,
  children,
}) => {
  const telefono = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const [mas, setMas] = useState(false);
  const [cual, setCual] = useState(false);

  const conTareas = Boolean(tareas?.length);
  const ayudas = [
    onAprender && { texto: 'Aprender', onClick: onAprender },
    { texto: '¿Rutas o Transporte?', onClick: () => setCual(true) },
    onIntroduccion && { texto: 'Ver introducción', onClick: onIntroduccion },
  ].filter(Boolean);
  // El «+» al medio de las puertas, a la misma distancia de los dos pulgares.
  const medio = Math.ceil(puertas.length / 2);

  return (
    <TemaServicio>
      <Box sx={{ height: '100%', display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
        {!telefono && (
          <Box
            component="nav"
            aria-label="Secciones"
            data-tour="menu"
            sx={{
              width: 104,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 0.5,
              py: 1,
              overflowY: 'auto',
              bgcolor: 'background.paper',
              borderRight: 1,
              borderColor: 'divider',
              '@media print': { display: 'none' },
            }}
          >
            <Puerta titulo="Mapa" icono={<BackIcon />} ruta="/" />
            {conTareas && (
              <Box sx={{ py: 1 }}>
                <BotonMas onClick={() => setMas(true)} />
              </Box>
            )}
            {puertas.map((p) => (
              <Puerta key={p.ruta} {...p} />
            ))}
            {ajustes && (
              <Box sx={{ mt: 'auto', width: '100%' }}>
                <Puerta titulo="Ajustes" icono={<SettingsIcon />} {...ajustes} />
              </Box>
            )}
          </Box>
        )}

        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box
            component="header"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexShrink: 0,
              minHeight: 56,
              px: { xs: 0.75, md: 2 },
              bgcolor: 'background.paper',
              borderBottom: 1,
              borderColor: 'divider',
              '@media print': { display: 'none' },
            }}
          >
            {telefono && (
              <IconButton component={Link} to="/" aria-label="Volver al mapa" color="inherit">
                <BackIcon />
              </IconButton>
            )}
            <Servicios servicio={servicio} />
            {demo && !telefono && (
              <Chip size="small" label="Demo: los vehículos se mueven solos" sx={{ ml: 1 }} />
            )}
            {telefono ? (
              <>
                {ajustes && (
                  <IconButton
                    component={Link}
                    to={ajustes.ruta}
                    aria-label="Ajustes"
                    color={ajustes.elegida ? 'primary' : 'inherit'}
                  >
                    <SettingsIcon />
                  </IconButton>
                )}
                {!ajustes && (
                  <IconButton onClick={() => setMas(true)} aria-label="Ayuda" color="inherit">
                    <HelpOutlinedIcon />
                  </IconButton>
                )}
              </>
            ) : (
              <Box sx={{ ml: 'auto', display: 'flex' }}>
                {ayudas.map((a) => (
                  <Button key={a.texto} size="small" onClick={a.onClick}>
                    {a.texto}
                  </Button>
                ))}
              </Box>
            )}
          </Box>
          {franja}

          <Box
            sx={{
              flexGrow: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
            }}
          >
            {selector}
            {demo && telefono && (
              <Typography
                variant="caption"
                sx={{
                  flexShrink: 0,
                  py: 0.25,
                  px: 1,
                  textAlign: 'center',
                  color: 'text.secondary',
                  bgcolor: 'action.hover',
                  [ACOSTADO]: { display: 'none' },
                }}
              >
                Demo: los vehículos se mueven solos
              </Typography>
            )}
            {children}
          </Box>
        </Box>

        {telefono && puertas.length > 1 && (
          <Box
            component="nav"
            aria-label="Secciones"
            data-tour="secciones-movil"
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexShrink: 0,
              boxSizing: 'content-box',
              height: 64,
              pb: 'env(safe-area-inset-bottom)',
              zIndex: 4,
              bgcolor: 'background.paper',
              borderTop: 1,
              borderColor: 'divider',
              [ACOSTADO]: { height: 48 },
              '@media print': { display: 'none' },
            }}
          >
            {puertas.slice(0, medio).map((p) => (
              <Puerta key={p.ruta} {...p} abajo />
            ))}
            {conTareas && <BotonMas onClick={() => setMas(true)} />}
            {puertas.slice(medio).map((p) => (
              <Puerta key={p.ruta} {...p} abajo />
            ))}
          </Box>
        )}
      </Box>
      <QueHacer
        abierto={mas}
        onCerrar={() => setMas(false)}
        tareas={tareas ?? []}
        ayudas={ayudas}
      />
      <CualUso servicio={servicio} abierto={cual} onCerrar={() => setCual(false)} />
    </TemaServicio>
  );
};

export default LayoutServicio;
