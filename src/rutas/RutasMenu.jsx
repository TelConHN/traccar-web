// Las puertas de Rutas y las pestañas de «Rutas». El menú lo dibuja LayoutServicio, igual que el de
// Transporte.
//
// Los nombres dicen para qué sirve cada una. «Nueva ruta» no es una puerta: es algo que se hace, y
// está en el «+». Las direcciones no cambian, así los enlaces guardados siguen sirviendo.
import { useState, useEffect, useCallback } from 'react';
import { Tab, Tabs } from '@mui/material';
import RouteIcon from '@mui/icons-material/Route';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import PeopleIcon from '@mui/icons-material/People';
import NotificationsIcon from '@mui/icons-material/Notifications';
import { Link, useLocation } from 'react-router-dom';
import rutasApi from './api';

/// `guardadas`: cuántas rutas para repetir hay. Sin ninguna, la puerta «Rutas» abre el historial.
export const useSeccionesRutas = (guardadas) => {
  const { pathname } = useLocation();

  // Cuántos avisos sin leer. Se vuelve a mirar cada minuto y al cambiar de sección, así el
  // número baja apenas se leen en «Avisos» sin recargar la página.
  const [noLeidas, setNoLeidas] = useState(0);
  const contar = useCallback(async () => {
    try {
      const { noLeidas: n } = await rutasApi.notificaciones({
        soloNoLeidas: true,
        soloRutas: true,
        limite: 1,
      });
      setNoLeidas(n);
    } catch {
      // Sin el número el menú sigue sirviendo: no vale la pena mostrar un error por esto.
    }
  }, []);
  useEffect(() => {
    contar();
    const t = setInterval(contar, 60_000);
    return () => clearInterval(t);
  }, [contar, pathname]);

  const conductores = pathname.startsWith('/rutas/usuarios');
  return [
    {
      titulo: 'Ahora',
      ruta: '/rutas',
      icono: <LocalShippingIcon />,
      elegida: pathname === '/rutas',
    },
    {
      titulo: 'Rutas',
      ruta: guardadas ? '/rutas/guardadas' : '/rutas/cargadas',
      icono: <RouteIcon />,
      // Todo lo demás es de rutas: guardadas, historial, una nueva o el detalle de una.
      elegida: pathname !== '/rutas' && pathname !== '/rutas/avisos' && !conductores,
    },
    {
      titulo: 'Conductores',
      ruta: '/rutas/usuarios',
      icono: <PeopleIcon />,
      elegida: conductores,
    },
    {
      titulo: 'Avisos',
      ruta: '/rutas/avisos',
      icono: <NotificationsIcon />,
      elegida: pathname === '/rutas/avisos',
      pendientes: noLeidas,
    },
  ];
};

/// Lo que comparte la puerta «Rutas»: las que se repiten y las que ya tienen fecha.
export const PestanasRutas = () => {
  const { pathname } = useLocation();
  const abierta = ['/rutas/guardadas', '/rutas/cargadas'].find((r) => pathname.startsWith(r));
  if (!abierta) return null;
  return (
    <Tabs
      value={abierta}
      sx={{ flexShrink: 0, px: { xs: 1, md: 2 }, borderBottom: 1, borderColor: 'divider' }}
    >
      <Tab value="/rutas/guardadas" label="Para repetir" component={Link} to="/rutas/guardadas" />
      <Tab value="/rutas/cargadas" label="Historial" component={Link} to="/rutas/cargadas" />
    </Tabs>
  );
};
