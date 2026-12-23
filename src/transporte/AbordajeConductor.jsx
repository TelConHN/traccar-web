// En «Mi ruta», dentro de un viaje en curso: quién sube en cada parada y los botones «Subió» /
// «No vino». El servidor solo lo acepta con el GPS del bus en esa parada, y lo dice si no.
import { useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useEffectAsync } from '../reactHelper';
import transporteApi from './api';
import { Cara } from '../servicios/panel';

/// `marca` = la cuenta usa la marca de abordaje. Sin ella se ve la lista, sin los botones.
const AbordajeConductor = ({ viajeId, paradas, marca }) => {
  const [lista, setLista] = useState([]);
  const [error, setError] = useState('');

  const cargar = async () => {
    try {
      setLista(await transporteApi.abordaje(viajeId));
    } catch {
      setLista([]);
    }
  };
  // `paradas` se renueva cada 30 s en «Mi ruta»: con eso aparece solo quien avisó que no va.
  useEffectAsync(cargar, [viajeId, paradas]);

  const marcar = async (pasajeroId, estado) => {
    setError('');
    try {
      await transporteApi.marcarAbordaje(viajeId, pasajeroId, estado);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  if (lista.length === 0) return null;
  // La próxima parada con gente sin marcar va primero: es la que el conductor necesita ya.
  const conGente = paradas.filter((p) => lista.some((x) => x.paradaId === p.id));

  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      {error && (
        <Alert severity="warning" onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {conGente.map((p) => (
        <div key={p.id}>
          <Typography
            variant="caption"
            sx={{
              color: 'text.secondary',
            }}
          >
            {p.orden}. {p.nombre}
          </Typography>
          {lista
            .filter((x) => x.paradaId === p.id)
            .map((x) => (
              <Stack
                key={x.pasajeroId}
                direction="row"
                spacing={1}
                sx={{
                  alignItems: 'center',
                  py: 0.25,
                }}
              >
                <Cara persona={{ id: x.pasajeroId, nombre: x.nombre }} lado={32} />
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography
                    variant="body2"
                    sx={x.noVa && !x.estado ? { textDecoration: 'line-through' } : undefined}
                  >
                    {x.nombre}
                  </Typography>
                  {x.noVa && (
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {x.noVa === 'familia' ? 'No va hoy, ya avisaron' : 'No va hoy'}
                    </Typography>
                  )}
                </Box>
                {/* Si igual aparece en la parada, el conductor lo marca «Subió» como siempre. */}
                {marca && (
                  <>
                    <Button
                      size="small"
                      variant={x.estado === 'subio' ? 'contained' : 'outlined'}
                      color="success"
                      onClick={() => marcar(x.pasajeroId, 'subio')}
                    >
                      Subió
                    </Button>
                    <Button
                      size="small"
                      variant={x.estado === 'no_vino' ? 'contained' : 'outlined'}
                      color="warning"
                      onClick={() => marcar(x.pasajeroId, 'no_vino')}
                    >
                      No vino
                    </Button>
                  </>
                )}
              </Stack>
            ))}
        </div>
      ))}
    </Stack>
  );
};

export default AbordajeConductor;
