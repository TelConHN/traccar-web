// Un enlace que funciona ahora. Lo que importa es cuánto le queda: va en grande y con una barra que
// se vacía, y se pone naranja cuando está por terminar.
import { Box, Button, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import { falta, fechaHora, nombreDe } from '../common/shareFormat';

const restante = ({ created, expiration }) => {
  const inicio = new Date(created).getTime();
  const fin = new Date(expiration).getTime();
  if (!created || fin <= inicio) return null;
  return Math.min(100, Math.max(0, ((fin - Date.now()) / (fin - inicio)) * 100));
};

const ActiveShareCard = ({ share, onMandar, onQuitar }) => {
  const porcentaje = restante(share);
  const porTerminar = porcentaje !== null && porcentaje < 15;

  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      {porcentaje !== null && (
        <LinearProgress
          variant="determinate"
          value={porcentaje}
          color={porTerminar ? 'warning' : 'success'}
          aria-label="Tiempo que le queda"
          sx={{ height: 6 }}
        />
      )}
      <Box sx={{ p: 2 }}>
        <Stack
          direction="row"
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
              {nombreDe(share)}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Hasta el {fechaHora(share.expiration)}
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
            <Typography variant="caption" component="div" color="textSecondary">
              Le queda
            </Typography>
            <Typography
              variant="h6"
              component="div"
              color={porTerminar ? 'warning.main' : 'success.main'}
              sx={{ lineHeight: 1.2 }}
            >
              {falta(share.expiration)}
            </Typography>
          </Box>
        </Stack>
        {share.emails.length > 0 && (
          <Typography variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
            Enviado a {share.emails.join(', ')}
          </Typography>
        )}
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <Button fullWidth variant="contained" startIcon={<SendIcon />} onClick={onMandar}>
            Mandar
          </Button>
          <Button
            fullWidth
            variant="outlined"
            color="error"
            startIcon={<LinkOffIcon />}
            onClick={onQuitar}
          >
            Quitar
          </Button>
        </Stack>
      </Box>
    </Paper>
  );
};

export default ActiveShareCard;
