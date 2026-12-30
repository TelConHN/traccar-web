// «¿Qué necesitás?»: lo que abre el botón «+». Las tareas de siempre, cada una con su dibujo.
//
// El menú está ordenado por cosas (recorridos, estudiantes, avisos) y quien entra piensa en lo que
// tiene que resolver: «faltó el chofer», «entró un niño nuevo». Acá se toca la tarea y lleva
// directo. En el teléfono sube desde abajo, donde ya está el pulgar.
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  Drawer,
  IconButton,
  Typography,
  useMediaQuery,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { DibujoTarea } from './dibujos';
import { PasoDePractica } from '../practica/Practica';

///   tareas: [{ dibujo, titulo, onClick, marca }] · ayudas: [{ texto, onClick }]
const QueHacer = ({ abierto, onCerrar, tareas, ayudas }) => {
  const telefono = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const luego = (accion) => () => {
    onCerrar();
    accion();
  };
  const cuerpo = (
    <Box sx={{ p: { xs: 2, md: 3 }, pt: { xs: 1.5, md: 2 }, overflowY: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Typography variant="h5" component="h2" id="que-hacer" sx={{ fontWeight: 700 }}>
          {tareas.length ? '¿Qué necesitás?' : 'Ayuda'}
        </Typography>
        <IconButton onClick={onCerrar} aria-label="Cerrar" edge="end">
          <CloseIcon />
        </IconButton>
      </Box>
      <PasoDePractica />
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          '[role=status] + &': { mt: 1.5 },
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          '@media (orientation: landscape) and (max-height: 500px)': {
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          },
        }}
      >
        {tareas.map((t) => (
          <ButtonBase
            key={t.titulo}
            data-aprender={t.marca}
            onClick={luego(t.onClick)}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-start',
              gap: 1,
              p: 1.5,
              borderRadius: 3,
              bgcolor: 'action.hover',
              border: 2,
              borderColor: 'transparent',
              '&:hover': { borderColor: 'marca.main' },
            }}
          >
            <DibujoTarea cual={t.dibujo} />
            <Typography sx={{ fontWeight: 700, lineHeight: 1.25, textAlign: 'center' }}>
              {t.titulo}
            </Typography>
          </ButtonBase>
        ))}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', mt: 1.5 }}>
        {ayudas.map((a) => (
          <Button key={a.texto} onClick={luego(a.onClick)}>
            {a.texto}
          </Button>
        ))}
      </Box>
    </Box>
  );

  if (!telefono) {
    return (
      <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="sm" aria-labelledby="que-hacer">
        {cuerpo}
      </Dialog>
    );
  }
  return (
    <Drawer
      anchor="bottom"
      open={abierto}
      onClose={onCerrar}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-labelledby': 'que-hacer',
          sx: { borderRadius: '20px 20px 0 0', maxHeight: '92dvh' },
        },
      }}
    >
      {cuerpo}
    </Drawer>
  );
};

export default QueHacer;
