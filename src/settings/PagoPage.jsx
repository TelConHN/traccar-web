import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  Link,
  ListItemText,
  Typography,
} from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import Logo from '../resources/images/logo.svg?react';

// Ajustes → Pago. El saldo por mes viene del panel (admin/api/src/services/pagoEnLinea.js).
//
// Se paga siempre desde el mes más viejo: marcar un mes marca los anteriores y desmarcarlo
// desmarca los siguientes. Ver la página no crea nada; el link del banco se crea al tocar
// «Pagar», y si vuelve con los mismos meses recibe el mismo link.
//
// El cliente no tiene que avisar que pagó: con un pago abierto y la página a la vista, se le
// pregunta al banco sola cada 30 s (el panel consulta como mucho una vez por minuto por orden)
// durante 15 min. Después sigue el cron del panel, cada 5 min.

const BASE = '/api/rutas/cobro/pago';
const WHATSAPP = '50493160446';

const fmtMonto = (n) =>
  `L. ${Number(n).toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtFecha = (s) => {
  const [a, m, d] = String(s).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};

const CADA_MS = 30_000;
// Con el próximo pago a más de esta cantidad de días, el cliente está al día: no se le muestra
// la lista de meses como si debiera, solo un botón para adelantar si quiere.
const DIAS_AL_DIA = 7;

const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const diasEntre = (desde, hasta) =>
  Math.round(
    (Date.parse(`${hasta.slice(0, 10)}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000,
  );
const DURANTE_MS = 15 * 60_000;

const pedir = async (ruta = '', opciones = {}) => {
  let r;
  try {
    r = await fetch(`${BASE}${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    throw new Error('No hay conexión. Revise su internet y pruebe de nuevo.');
  }
  const cuerpo = await r.json().catch(() => ({}));
  // rutas-api responde los errores al estilo de Fastify: el texto para la persona va en
  // `message` y `error` es solo el nombre del código («Conflict»).
  if (!r.ok)
    throw new Error(
      cuerpo.message ?? cuerpo.error ?? `El servicio no está respondiendo (código ${r.status}).`,
    );
  return cuerpo;
};

const Cuenta = ({ datos, multiples, alPagar }) => {
  const { periodos, enProceso, ultimoPago } = datos;
  // Por defecto: todo lo vencido (o el primer mes, si está al día).
  const vencidos = periodos.filter((p) => p.vencido).length;
  const [hasta, setHasta] = useState(periodos.length ? Math.max(vencidos, 1) - 1 : -1);
  const [yendo, setYendo] = useState(false);
  const [link, setLink] = useState(null);
  const [error, setError] = useState('');

  const total = useMemo(
    () => periodos.slice(0, hasta + 1).reduce((t, p) => t + p.monto, 0),
    [periodos, hasta],
  );
  const saldoVencido = periodos.filter((p) => p.vencido).reduce((t, p) => t + p.monto, 0);
  const proximo = periodos.find((p) => !p.vencido);
  const [hoy] = useState(hoyLocal);
  const diasProximo = proximo ? diasEntre(hoy, proximo.fecha) : null;
  // Pagó lo que le toca y lo siguiente falta más de una semana: está al día. Ver la lista de
  // meses con el siguiente marcado le hacía creer que todavía debía.
  const alDia = vencidos === 0 && proximo && diasProximo > DIAS_AL_DIA;
  const [adelantar, setAdelantar] = useState(false);

  // El link se abre con un enlace normal (target _blank) que el cliente toca, igual que
  // «Google Maps» en el menú del vehículo: en el navegador abre otra pestaña y esta queda
  // esperando el pago; en la app del teléfono, la app decide igual que con Google Maps.
  // Por eso no se navega solo con window.location: en la app dejaría al cliente dentro de
  // la página del banco, sin botón para volver (BAC no tiene «volver al comercio»).
  const irAPagar = async (clave) => {
    setYendo(true);
    setError('');
    try {
      const { url } = await pedir('', {
        method: 'POST',
        body: JSON.stringify({ cuenta: datos.cuenta, hasta: clave }),
      });
      setLink(url);
    } catch (e) {
      setError(e.message);
    } finally {
      setYendo(false);
    }
  };

  // Con un pago abierto: preguntarle al banco sin que el cliente haga nada.
  const hayAbierto = Boolean(enProceso);
  useEffect(() => {
    if (!hayAbierto) return undefined;
    const desde = Date.now();
    let vivo = true;
    const preguntar = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - desde > DURANTE_MS) return;
      try {
        const { pagada } = await pedir('/verificar', {
          method: 'POST',
          body: JSON.stringify({ cuenta: datos.cuenta }),
        });
        if (vivo && pagada) alPagar(true);
      } catch {
        // Sin conexión o el banco no respondió: se vuelve a intentar en la próxima vuelta.
      }
    };
    preguntar();
    const reloj = setInterval(preguntar, CADA_MS);
    // Al volver de la pestaña del banco se pregunta enseguida, sin esperar la vuelta.
    document.addEventListener('visibilitychange', preguntar);
    return () => {
      vivo = false;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', preguntar);
    };
  }, [hayAbierto, datos.cuenta, alPagar]);

  return (
    <Card variant="outlined">
      <CardContent>
        {multiples && (
          <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
            {datos.nombre}
          </Typography>
        )}

        {enProceso && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            icon={<CircularProgress size={20} color="inherit" />}
          >
            Tiene un pago abierto de <strong>{fmtMonto(enProceso.monto)}</strong>
            {` (${enProceso.meses.join(', ')}). `}
            Si ya lo pagó en la página del banco, no tiene que hacer nada: lo estamos confirmando y
            aquí verá cuando quede registrado.
            {enProceso.hasta && periodos.some((p) => p.clave === enProceso.hasta) && (
              <>
                {' '}
                <Button
                  size="small"
                  sx={{ p: 0, minWidth: 0, verticalAlign: 'baseline' }}
                  disabled={yendo}
                  onClick={() => irAPagar(enProceso.hasta)}
                >
                  Volver a la página de pago
                </Button>
              </>
            )}
          </Alert>
        )}

        {periodos.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 3 }}>
            <CheckCircleIcon color="success" sx={{ fontSize: 48 }} />
            <Typography variant="h6" sx={{ mt: 1 }}>
              Está al día
            </Typography>
            <Typography sx={{ color: 'text.secondary' }}>No tiene pagos pendientes.</Typography>
          </Box>
        ) : alDia && !adelantar ? (
          <Box sx={{ textAlign: 'center', py: 2 }}>
            <CheckCircleIcon color="success" sx={{ fontSize: 56 }} />
            <Typography variant="h6" sx={{ mt: 1 }}>
              Está al día
            </Typography>
            <Typography sx={{ color: 'text.secondary' }}>No tiene pagos pendientes.</Typography>
            <Typography sx={{ mt: 2 }}>
              {'Su próximo pago es el '}
              <strong>{fmtFecha(proximo.fecha)}</strong>
              {': '}
              <strong>{fmtMonto(proximo.monto)}</strong>
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              No tiene que hacer nada ahora. Si quiere, puede adelantar meses.
            </Typography>
            <Button variant="outlined" sx={{ mt: 2 }} onClick={() => setAdelantar(true)}>
              Pagar meses por adelantado
            </Button>
          </Box>
        ) : (
          <>
            {alDia && (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 1,
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Pagar por adelantado
                </Typography>
                <Button size="small" onClick={() => setAdelantar(false)}>
                  Volver
                </Button>
              </Box>
            )}
            {/* Lo vencido y el próximo pago se dicen por separado: no son un mismo total. */}
            <Box sx={{ display: 'flex', columnGap: 4, rowGap: 1, flexWrap: 'wrap', mb: 2 }}>
              {saldoVencido > 0 && (
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Saldo pendiente (ya vencido)
                  </Typography>
                  <Typography variant="h6" sx={{ color: 'error.main' }}>
                    {fmtMonto(saldoVencido)}
                  </Typography>
                </Box>
              )}
              {proximo && (
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {`Próximo pago, vence el ${fmtFecha(proximo.fecha)}`}
                    {diasProximo === 0
                      ? ' (hoy)'
                      : diasProximo > 0 && diasProximo <= DIAS_AL_DIA
                        ? ` (en ${diasProximo} ${diasProximo === 1 ? 'día' : 'días'})`
                        : ''}
                  </Typography>
                  <Typography variant="h6">{fmtMonto(proximo.monto)}</Typography>
                </Box>
              )}
            </Box>

            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {alDia
                ? 'Está al día. Elija hasta qué mes quiere dejar pagado por adelantado.'
                : 'Elija hasta qué mes desea pagar. Se paga desde el mes más antiguo; también puede adelantar meses.'}
            </Typography>
            <List dense sx={{ my: 1 }}>
              {periodos.map((p, i) => (
                <ListItemButton
                  key={p.clave}
                  onClick={() => setHasta(i <= hasta ? i - 1 : i)}
                  selected={i <= hasta}
                  sx={{ borderRadius: 1 }}
                >
                  <ListItemIcon sx={{ minWidth: 36 }}>
                    <Checkbox edge="start" checked={i <= hasta} tabIndex={-1} disableRipple />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <span>{p.etiqueta}</span>
                        {p.vencido ? (
                          <Chip size="small" color="error" label="Vencido" />
                        ) : (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`Vence ${fmtFecha(p.fecha)}`}
                          />
                        )}
                      </Box>
                    }
                    secondary={p.vehiculos.join(', ')}
                    slotProps={{ primary: { component: 'div' } }}
                  />
                  <Typography sx={{ fontWeight: 600, whiteSpace: 'nowrap', ml: 1 }}>
                    {fmtMonto(p.monto)}
                  </Typography>
                </ListItemButton>
              ))}
            </List>
            <Divider />
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 2,
                my: 2,
              }}
            >
              <Typography>
                {hasta < 0
                  ? 'Elija al menos un mes'
                  : `${hasta + 1} ${hasta === 0 ? 'mes' : 'meses'} a pagar`}
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {fmtMonto(total)}
              </Typography>
            </Box>
            <Button
              fullWidth
              size="large"
              variant="contained"
              startIcon={yendo ? <CircularProgress size={18} color="inherit" /> : <LockIcon />}
              disabled={hasta < 0 || yendo}
              onClick={() => irAPagar(periodos[hasta].clave)}
            >
              {yendo ? 'Preparando su pago…' : `Pagar ${fmtMonto(total)} con tarjeta`}
            </Button>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', display: 'block', textAlign: 'center', mt: 1 }}
            >
              Escribirá su tarjeta en la página segura de BAC Credomatic. TelConHN no ve los datos
              de su tarjeta.
            </Typography>
          </>
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        <Dialog open={Boolean(link)} onClose={() => setLink(null)} maxWidth="xs" fullWidth>
          <DialogTitle>Su pago está listo</DialogTitle>
          <DialogContent>
            <Typography>
              Se abrirá la página segura de BAC Credomatic para pagar con su tarjeta.
            </Typography>
            <Typography sx={{ mt: 1.5, color: 'text.secondary' }}>
              Cuando termine, vuelva a la app de TelConHN: el pago se confirma solo y lo verá aquí.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setLink(null)}>Cancelar</Button>
            <Button
              variant="contained"
              startIcon={<LockIcon />}
              component="a"
              href={link ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              // Se cierra después del clic, no durante: React vuelve a dibujar antes de que el
              // navegador siga el enlace, y con href ya quitado el toque no abría nada.
              onClick={() => {
                setTimeout(() => {
                  setLink(null);
                  alPagar(false);
                }, 0);
              }}
            >
              Abrir la página de BAC
            </Button>
          </DialogActions>
        </Dialog>

        {ultimoPago && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 2 }}>
            {`Último pago en línea: ${fmtMonto(ultimoPago.monto)} el ${fmtFecha(ultimoPago.fecha)} (${ultimoPago.meses.join(', ')})`}
            {ultimoPago.autorizacion ? `, autorización ${ultimoPago.autorizacion}` : ''}.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};

const PagoPage = () => {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [pagado, setPagado] = useState(false);

  // true: el banco confirmó el pago; false: se abrió la página del banco en otra pestaña.
  const alPagar = useCallback((confirmado) => {
    if (confirmado) setPagado(true);
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let vigente = true;
    pedir()
      .then((d) => vigente && (setDatos(d), setError('')))
      .catch((e) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [version]);

  // Al volver de la página del banco: se recarga para mostrar si ya quedó registrado.
  useEffect(() => {
    const alVolver = () => document.visibilityState === 'visible' && setVersion((v) => v + 1);
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'pagoTitle']}>
      <Box
        sx={{ p: 2, maxWidth: 640, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <Logo style={{ maxWidth: 180, maxHeight: 72, width: 'auto', height: 'auto' }} />
          <Typography variant="h6" sx={{ mt: 1 }}>
            Pago de su servicio GPS
          </Typography>
        </Box>

        {pagado && (
          <Alert severity="success" onClose={() => setPagado(false)}>
            ¡Recibimos su pago! Ya quedó registrado. Gracias.
          </Alert>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {!datos && !error && (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {datos && !datos.disponible && (
          <Alert severity="info">
            Los pagos de esta cuenta los gestiona el titular del servicio.
          </Alert>
        )}
        {datos?.disponible && !datos.activo && (
          <Alert severity="warning">
            El pago en línea no está disponible en este momento. Puede pagar por transferencia o
            escribirnos por{' '}
            <Link href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">
              WhatsApp
            </Link>
            .
          </Alert>
        )}
        {datos?.disponible &&
          datos.activo &&
          datos.cuentas.map((c) => (
            // La selección vuelve al valor por defecto solo si cambiaron los meses por pagar.
            <Cuenta
              key={`${c.cuenta}-${c.periodos.map((p) => p.clave).join()}`}
              datos={c}
              multiples={datos.cuentas.length > 1}
              alPagar={alPagar}
            />
          ))}

        <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
          ¿Dudas con su pago?{' '}
          <Link href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">
            Escríbanos por WhatsApp
          </Link>
        </Typography>
      </Box>
    </PageLayout>
  );
};

export default PagoPage;
