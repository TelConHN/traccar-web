// Las listas largas, de a pedazos: con 500 estudiantes en pantalla a la vez, un teléfono sencillo
// se traba al abrir y al buscar.
import { useState } from 'react';
import { Button } from '@mui/material';

const PASO = 50;

///   clave: lo que está filtrado. Al cambiar, la lista vuelve a empezar.
///   Devuelve lo que se muestra y el botón para ver más (o null).
export const usePorPartes = (lista, clave = '') => {
  const [estado, setEstado] = useState({ clave, cuantos: PASO });
  const cuantos = estado.clave === clave ? estado.cuantos : PASO;
  const faltan = lista.length - cuantos;
  return {
    aLaVista: faltan > 0 ? lista.slice(0, cuantos) : lista,
    verMas:
      faltan > 0 ? (
        <Button fullWidth onClick={() => setEstado({ clave, cuantos: cuantos + PASO })}>
          Ver {Math.min(PASO, faltan)} más · faltan {faltan}
        </Button>
      ) : null,
  };
};
