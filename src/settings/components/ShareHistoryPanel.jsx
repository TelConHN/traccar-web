// Lista de enlaces compartidos con filtros y descarga. Se usa en Compartir (un vehículo) y en el
// reporte (todos). Van también los activos: para averiguar a quién se le mandó no hay que buscar en
// dos listas. Lo filtrado es lo que se descarga.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import TableChartIcon from '@mui/icons-material/TableChart';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ScheduleIcon from '@mui/icons-material/Schedule';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import { useCatch } from '../../reactHelper';
import {
  ESTADOS,
  SIN_FILTROS,
  claveDe,
  describirFiltros,
  fechaHora,
  filtrar,
  mesDe,
  nombreDe,
  nombreMes,
} from '../common/shareFormat';
import { descargarExcel, descargarPdf } from '../common/shareExport';

const POR_PAGINA = 10;

const aspecto = {
  active: { color: 'success', icon: <CheckCircleIcon /> },
  expired: { color: 'default', icon: <ScheduleIcon /> },
  removed: { color: 'error', icon: <LinkOffIcon /> },
};

const distintos = (valores) =>
  [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

const textoFinal = (share) => {
  if (share.status === 'active') return `Funciona hasta el ${fechaHora(share.expiration)}`;
  if (share.removed) return `Se quitó el ${fechaHora(share.removed)}`;
  if (share.status === 'removed') return 'Se quitó antes de vencer';
  return share.expiration ? `Venció el ${fechaHora(share.expiration)}` : 'Ya no funciona';
};

const Desplegable = ({ label, value, onChange, opciones }) => (
  <TextField
    select
    label={label}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
  >
    <MenuItem value="">Todos</MenuItem>
    {opciones.map(([clave, texto]) => (
      <MenuItem key={clave} value={clave}>
        {texto}
      </MenuItem>
    ))}
  </TextField>
);

// `personas`: [{ email, name }] de las cuentas enlazadas.
// `conVehiculo`, `conCuenta`: de qué vehículo es y quién lo compartió (en el reporte).
const ShareHistoryPanel = ({
  shares,
  titulo,
  personas,
  conVehiculo = false,
  conCuenta = false,
}) => {
  const userName = useSelector((state) => state.session.user.name);

  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [menu, setMenu] = useState(null);
  const [descargando, setDescargando] = useState(false);

  const cambiar = (cambio) => {
    setFiltros((actual) => ({ ...actual, ...cambio }));
    setVisibles(POR_PAGINA);
  };

  const nombres = new Map(personas.map((p) => [p.email.toLowerCase(), p.name]));
  const correos = distintos(shares.flatMap((share) => share.emails));
  const meses = distintos(shares.map(mesDe)).reverse();
  const encontrados = filtrar(shares, filtros, nombres);
  const hayFiltros = Object.values(filtros).some(Boolean);

  const descargar = useCatch(async (accion) => {
    setMenu(null);
    setDescargando(true);
    try {
      await accion({
        titulo,
        filtros: describirFiltros(filtros),
        generadoPor: userName,
        generadoEl: new Date(),
        shares: encontrados,
        conVehiculo,
        conCuenta,
      });
    } finally {
      setDescargando(false);
    }
  });

  if (!shares.length) {
    return (
      <Alert severity="info">
        Todavía no hay enlaces compartidos. Aquí quedará a quién se le mandó cada uno.
      </Alert>
    );
  }

  return (
    <Stack spacing={2}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))',
          gap: 1.5,
        }}
      >
        {conVehiculo && (
          <Autocomplete
            options={distintos(shares.map((share) => share.objectName))}
            value={filtros.vehiculo || null}
            onChange={(_, vehiculo) => cambiar({ vehiculo: vehiculo || '' })}
            noOptionsText="No se encontró"
            renderInput={(params) => <TextField {...params} label="Vehículo o grupo" />}
          />
        )}
        {conCuenta && (
          <Autocomplete
            options={distintos(shares.map((share) => share.ownerName))}
            value={filtros.cuenta || null}
            onChange={(_, cuenta) => cambiar({ cuenta: cuenta || '' })}
            noOptionsText="No se encontró"
            renderInput={(params) => <TextField {...params} label="Compartido por" />}
          />
        )}
        <Autocomplete
          freeSolo
          options={correos}
          inputValue={filtros.texto}
          onInputChange={(_, texto) => cambiar({ texto })}
          filterOptions={(lista, { inputValue }) => {
            const buscado = inputValue.trim().toLowerCase();
            return lista.filter((correo) =>
              `${correo} ${nombres.get(correo.toLowerCase()) || ''}`
                .toLowerCase()
                .includes(buscado),
            );
          }}
          renderInput={(params) => <TextField {...params} label="Correo, persona o nombre" />}
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
          <Desplegable
            label="Mes"
            value={filtros.mes}
            onChange={(mes) => cambiar({ mes })}
            opciones={meses.map((mes) => [mes, nombreMes(mes)])}
          />
          <Desplegable
            label="Estado"
            value={filtros.estado}
            onChange={(estado) => cambiar({ estado })}
            opciones={Object.entries(ESTADOS)}
          />
        </Box>
      </Box>

      <Stack
        direction="row"
        useFlexGap
        sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Typography variant="body2" color="textSecondary">
          {encontrados.length} {encontrados.length === 1 ? 'enlace' : 'enlaces'}
          {hayFiltros && (
            <Button size="small" sx={{ ml: 1 }} onClick={() => cambiar(SIN_FILTROS)}>
              Quitar filtros
            </Button>
          )}
        </Typography>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          loading={descargando}
          loadingPosition="start"
          disabled={!encontrados.length}
          onClick={(e) => setMenu(e.currentTarget)}
        >
          Descargar
        </Button>
        <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
          <MenuItem onClick={() => descargar(descargarExcel)}>
            <ListItemIcon>
              <TableChartIcon color="success" />
            </ListItemIcon>
            <ListItemText>Excel</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => descargar(descargarPdf)}>
            <ListItemIcon>
              <PictureAsPdfIcon color="error" />
            </ListItemIcon>
            <ListItemText>PDF</ListItemText>
          </MenuItem>
        </Menu>
      </Stack>

      {!encontrados.length && (
        <Alert severity="info">Ningún enlace coincide. Pruebe con otro correo u otro mes.</Alert>
      )}
      {encontrados.length > 0 && (
        <Paper variant="outlined">
          {encontrados.slice(0, visibles).map((share, i) => (
            <div key={claveDe(share)}>
              {i > 0 && <Divider />}
              <Box sx={{ p: 2 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                >
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {conVehiculo && (
                      <Typography variant="body2" color="primary" sx={{ fontWeight: 600 }}>
                        {share.objectName}
                      </Typography>
                    )}
                    <Typography sx={{ fontWeight: 600 }}>{nombreDe(share)}</Typography>
                  </Box>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={aspecto[share.status].color}
                    icon={aspecto[share.status].icon}
                    label={ESTADOS[share.status]}
                  />
                </Stack>
                {conCuenta && (
                  <Typography variant="body2">Compartido por {share.ownerName}</Typography>
                )}
                {share.emails.length > 0 && (
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    Enviado a{' '}
                    {share.emails
                      .map((correo) => {
                        const persona = nombres.get(correo.toLowerCase());
                        return persona ? `${persona} (${correo})` : correo;
                      })
                      .join(', ')}
                  </Typography>
                )}
                <Typography variant="body2" color="textSecondary">
                  {share.created && (
                    <>
                      Creado el {fechaHora(share.created)}
                      <br />
                    </>
                  )}
                  {textoFinal(share)}
                </Typography>
              </Box>
            </div>
          ))}
        </Paper>
      )}
      {encontrados.length > visibles && (
        <Button onClick={() => setVisibles(visibles + POR_PAGINA)}>
          Ver más ({encontrados.length - visibles} restantes)
        </Button>
      )}
      <Typography variant="caption" color="textSecondary">
        Se muestran los del último año. El correo aparece solo si el enlace se mandó por correo
        desde esta página; los de WhatsApp se reconocen por el nombre que se les puso.
      </Typography>
    </Stack>
  );
};

export default ShareHistoryPanel;
