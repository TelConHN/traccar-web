// Lo que se ve mientras llega la información: la silueta de lo que va a aparecer. Una barra sobre
// una pantalla vacía no dice si está cargando o si no hay nada.
import { Box, Paper, Skeleton, Stack } from '@mui/material';

const Tarjeta = () => (
  <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <Skeleton variant="circular" width={40} height={40} sx={{ flexShrink: 0 }} />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Skeleton width="55%" />
        <Skeleton width="80%" />
      </Box>
    </Stack>
  </Paper>
);

const Espera = ({ tarjetas = 3, sx }) => (
  <Stack spacing={1.5} role="status" aria-label="Cargando" sx={sx}>
    {Array.from({ length: tarjetas }, (_, i) => (
      <Tarjeta key={i} />
    ))}
  </Stack>
);

export default Espera;
