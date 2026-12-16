import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useAsyncTask } from '../../reactHelper';

export const esCorreo = (texto) => /^[^\s@,;]+@[^\s@,;]+\.[A-Za-z]{2,}$/.test(texto || '');

// Las cuentas que dependen de ésta: [{ name, email }]. Si no se pueden leer queda vacío: igual se
// puede escribir el correo a mano.
export default () => {
  const userId = useSelector((state) => state.session.user.id);
  const [personas, setPersonas] = useState([]);

  useAsyncTask(
    async ({ signal }) => {
      const response = await fetch(`api/users?userId=${userId}&excludeAttributes=true`, { signal });
      if (response.ok) {
        const users = await response.json();
        setPersonas(
          users
            .filter((u) => !u.temporary && !u.disabled && u.id !== userId && esCorreo(u.email))
            .map(({ name, email }) => ({ name, email })),
        );
      }
    },
    [userId],
  );

  return personas;
};
