// Las puertas de Transporte (ver `puertasDe` en secciones.js) y las pestañas de lo que comparte
// puerta. El menú lo dibuja LayoutServicio, igual que el de Rutas.
//
// Mientras la cuenta no eligió su tipo de operación solo existe «Ahora»: la única decisión pendiente
// está ahí, y un menú lleno de secciones invita a saltársela.
import { Tab, Tabs } from '@mui/material';
import TimelineIcon from '@mui/icons-material/Timeline';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import GroupsIcon from '@mui/icons-material/Groups';
import SchoolIcon from '@mui/icons-material/School';
import ShareLocationIcon from '@mui/icons-material/ShareLocation';
import NotificationsIcon from '@mui/icons-material/Notifications';
import { Link, useLocation } from 'react-router-dom';
import { puertasDe, seccionDe } from './secciones';

const iconoPasajeros = (operacion) => {
  if (operacion === 'escolar') return <SchoolIcon />;
  return operacion === 'linea' ? <ShareLocationIcon /> : <GroupsIcon />;
};

const iconoDe = (clave, operacion) =>
  ({
    hoy: <DirectionsBusIcon />,
    pasajeros: iconoPasajeros(operacion),
    recorridos: <TimelineIcon />,
    reportes: <NotificationsIcon />,
  })[clave];

/// Las puertas del menú y, aparte, los ajustes, que van en el engranaje.
export const useSeccionesTransporte = (operacion, configura) => {
  const { pathname } = useLocation();
  const abierta = seccionDe(pathname).clave;
  const todas = operacion ? puertasDe(operacion, configura) : puertasDe(null, false).slice(0, 1);
  const elegida = (p) => p.secciones.some((s) => s.clave === abierta);
  const ajustes = todas.find((p) => p.clave === 'configuracion');
  return {
    puertas: todas
      .filter((p) => p !== ajustes)
      .map((p) => ({
        titulo: p.titulo,
        ruta: p.ruta,
        icono: iconoDe(p.clave, operacion),
        elegida: elegida(p),
      })),
    ajustes: ajustes ? { ruta: ajustes.ruta, elegida: elegida(ajustes) } : null,
  };
};

/// Lo que comparte puerta, en pestañas arriba del contenido. Con una sola sección no hay pestañas.
export const PestanasDePuerta = ({ operacion, configura }) => {
  const { pathname } = useLocation();
  const abierta = seccionDe(pathname).clave;
  const puerta = puertasDe(operacion, configura).find((p) =>
    p.secciones.some((s) => s.clave === abierta),
  );
  if (!puerta || puerta.secciones.length < 2) return null;
  return (
    <Tabs
      value={abierta}
      variant="scrollable"
      scrollButtons={false}
      sx={{ flexShrink: 0, px: { xs: 1, md: 2 }, borderBottom: 1, borderColor: 'divider' }}
    >
      {puerta.secciones.map((s) => (
        <Tab key={s.clave} value={s.clave} label={s.titulo} component={Link} to={s.ruta} />
      ))}
    </Tabs>
  );
};
