// Para qué es Rutas y para qué es Transporte, mirándolo: el bus que da siempre la misma vuelta y el
// camión que el lunes va a unos lugares y el martes a otros. Los dos hablan de vehículos que paran
// en lugares, y quien contrata los dos no tiene por qué adivinar en cuál va cada cosa.
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { EscenaCambia, EscenaFija } from './dibujos';
import useServicios from './useServicios';

const SERVICIOS = [
  {
    clave: 'transporte',
    nombre: 'Transporte',
    Escena: EscenaFija,
    frase: 'Movés gente',
    corto: 'El mismo camino todos los días.',
    ejemplos: 'Bus escolar, personal de una empresa, línea pública, shuttle de hotel.',
  },
  {
    clave: 'rutas',
    nombre: 'Rutas',
    Escena: EscenaCambia,
    frase: 'Hacés entregas o visitas',
    corto: 'Direcciones distintas cada día.',
    ejemplos: 'Reparto de mercadería, mensajería, técnicos que visitan clientes.',
  },
];

const CualUso = ({ servicio, abierto, onCerrar }) => {
  const navigate = useNavigate();
  const tiene = useServicios();
  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="md">
      <DialogTitle>¿Qué movés?</DialogTitle>
      <DialogContent>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          {SERVICIOS.map((s) => (
            <ButtonBase
              key={s.clave}
              // Solo se va al que tiene: el botón no puede llevar a una pantalla que dice que no.
              disabled={!tiene[s.clave]}
              onClick={() => {
                onCerrar();
                if (s.clave !== servicio) navigate(`/${s.clave}`);
              }}
              sx={{
                display: 'block',
                textAlign: 'left',
                borderRadius: 3,
                overflow: 'hidden',
                border: 3,
                borderColor: s.clave === servicio ? 'marca.main' : 'divider',
              }}
            >
              <s.Escena />
              <Box sx={{ p: 2 }}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {s.nombre}
                </Typography>
                <Typography variant="h6" component="h3" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  {s.frase}
                </Typography>
                <Typography sx={{ mt: 0.5 }}>{s.corto}</Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
                  {s.ejemplos}
                </Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
};

export default CualUso;
