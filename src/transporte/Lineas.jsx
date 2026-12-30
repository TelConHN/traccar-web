// La lista de recorridos de la cuenta, con buscador. Desde acá se abre uno o se graba otro.
// Cada uno con su forma en chiquito: se reconoce el recorrido antes de leer el nombre.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, ButtonBase, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useEffectAsync } from '../reactHelper';
import transporteApi from './api';
import Espera from '../servicios/Espera';
import { DibujoTarea } from '../servicios/dibujos';
import { Silueta } from '../servicios/panel';

const km = (m) => `${(m / 1000).toFixed(1)} km`;

const Lineas = ({ puedeEditar, descripcion }) => {
  const navigate = useNavigate();
  const [lineas, setLineas] = useState(null);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');

  useEffectAsync(async () => {
    try {
      setLineas(await transporteApi.lineas());
    } catch (e) {
      setError(e.message);
    }
  }, []);

  const filtradas = (lineas ?? []).filter((l) =>
    l.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()),
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <div>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {lineas?.length
              ? `${lineas.length} ${lineas.length === 1 ? 'recorrido' : 'recorridos'}`
              : 'Recorridos'}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {descripcion}
          </Typography>
        </div>
        {puedeEditar && lineas?.length > 0 && (
          <Button
            data-aprender="boton-nuevo-recorrido"
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/transporte/recorridos/nueva')}
            sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
          >
            Nuevo recorrido
          </Button>
        )}
      </Stack>

      {!lineas && !error && <Espera />}
      {error && <Alert severity="error">{error}</Alert>}

      {lineas && lineas.length > 3 && (
        <TextField
          size="small"
          fullWidth
          placeholder="Buscar por nombre"
          slotProps={{ htmlInput: { 'aria-label': 'Buscar por nombre' } }}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          sx={{ mb: 1.5 }}
        />
      )}

      {lineas && lineas.length === 0 && (
        <Stack spacing={1.5} sx={{ alignItems: 'center', textAlign: 'center', p: 3, mt: 1 }}>
          <Box sx={{ width: 180, maxWidth: '60%' }}>
            <DibujoTarea cual="camino" />
          </Box>
          <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
            Todavía no hay recorridos
          </Typography>
          <Typography sx={{ color: 'text.secondary', maxWidth: 460 }}>
            El primero sale de un viaje que el bus ya hizo: elegís el bus y el día, y el sistema
            saca el recorrido y propone las paradas. No hay que dibujar nada.
          </Typography>
          {puedeEditar && (
            <Button variant="contained" onClick={() => navigate('/transporte/recorridos/nueva')}>
              Crear el primer recorrido
            </Button>
          )}
        </Stack>
      )}

      {lineas && lineas.length > 0 && filtradas.length === 0 && (
        <Typography variant="body2" sx={{ color: 'text.secondary', p: 1 }}>
          Ningún recorrido con ese nombre.
        </Typography>
      )}

      {filtradas.length > 0 && (
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            m: 0,
            p: 0,
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
          }}
        >
          {filtradas.map((l) => {
            const principal = l.variantes[0];
            return (
              <Box component="li" key={l.id}>
                <ButtonBase
                  onClick={() => navigate(`/transporte/recorridos/${l.id}`)}
                  sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1.5,
                    textAlign: 'left',
                    borderRadius: 3,
                    border: 2,
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                    '&:hover': { borderColor: 'text.secondary' },
                  }}
                >
                  <Silueta puntos={principal?.silueta} />
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                      {l.nombre}
                    </Typography>
                    {l.variantes.map((v) => (
                      <Typography
                        key={v.id}
                        variant="body2"
                        sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                      >
                        {l.variantes.length > 1 && `${v.nombre} · `}
                        {km(v.metros)} · {v.paradas} {v.paradas === 1 ? 'parada' : 'paradas'}
                      </Typography>
                    ))}
                  </Box>
                  <ChevronRightIcon sx={{ color: 'text.secondary', flexShrink: 0 }} />
                </ButtonBase>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

export default Lineas;
