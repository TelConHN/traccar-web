// Pasajeros («Estudiantes», «Colaboradores» o «Pasajeros» según la operación), sus grupos y
// contactos. Uno por uno o desde un Excel con plantilla.
//
// Cada persona tiene un contacto (hasta 3: la familia, el propio colaborador) y se asigna a uno
// o más horarios con la parada donde sube. Hermanos comparten contacto: un solo enlace para la
// familia con una tarjeta por cada uno.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useConfirmar } from '../servicios/Confirmar';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Collapse,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import DeleteIcon from '@mui/icons-material/Delete';
import ChecklistIcon from '@mui/icons-material/Checklist';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';
import { useEffectAsync } from '../reactHelper';
import { OPERACIONES } from './operaciones';
import { useGuia } from './GuiaPasos';
import transporteApi from './api';
import { vestirPlantilla } from '../common/util/excelReport';
import ElegirBus, { SIN_BUS } from './ElegirBus';
import ExpedientePasajero from './ExpedientePasajero';
import Espera from '../servicios/Espera';
import { usePorPartes } from '../servicios/PorPartes';
import { Cara } from '../servicios/panel';
import VariosPasajeros from './VariosPasajeros';
import { PasoDePractica } from '../practica/Practica';

/// De a cuántas filas se le mandan al servidor.
const FILAS_POR_TANDA = 1500;

/// Lo que el servidor rechazaría con el archivo entero: acá se dice qué fila es y entra el resto.
const problemaDe = (f) => {
  if (f.nombre.length > 120) return 'El nombre es demasiado largo.';
  if (f.telefono && f.telefono.length > 30) return 'El teléfono es demasiado largo.';
  if ([f.grupo, f.contacto, f.parada].some((x) => x && x.length > 120))
    return 'El grupo, el contacto o la parada tienen más de 120 letras.';
  if ((f.correo && f.correo.length > 200) || (f.horario && f.horario.length > 200))
    return 'El correo o el horario tienen más de 200 letras.';
  if (Math.abs(f.latitud ?? 0) > 90 || Math.abs(f.longitud ?? 0) > 180)
    return 'La latitud o la longitud no son de este planeta: revisá la coma decimal.';
  return null;
};

/// Las filas en tandas, sin separar a quienes se llaman igual: el servidor necesita verlos juntos para
/// saber si son la misma persona.
const enTandas = (filas) => {
  const clave = (f) => f.datos.nombre.trim().toLowerCase();
  const orden = [...filas].sort(
    (a, b) => clave(a).localeCompare(clave(b)) || a.renglon - b.renglon,
  );
  const tandas = [[]];
  orden.forEach((f, i) => {
    const actual = tandas.at(-1);
    if (actual.length >= FILAS_POR_TANDA && clave(f) !== clave(orden[i - 1])) tandas.push([f]);
    else actual.push(f);
  });
  return tandas;
};

/// La primera asignación del formulario: con el bus ya elegido si no hay nada que elegir.
const asignacionInicial = (opciones, busId) => {
  const primera = opciones.find((o) => o.busId === busId);
  return primera ? { turnoId: primera.id, paradaId: '' } : SIN_BUS;
};

const PERSONA_VACIA = { nombre: '', telefono: '', correo: '' };

const COLUMNAS = [
  'Nombre',
  'Grupo',
  'Contacto',
  'Teléfono',
  'Correo',
  'Horario',
  'Parada',
  'Latitud',
  'Longitud',
];

const Pasajeros = ({ operacion, pasajeroId }) => {
  const { manda } = useGuia();
  const navigate = useNavigate();
  const { state: llegada, pathname } = useLocation();
  const [confirmar, dialogoConfirmar] = useConfirmar();
  const op = OPERACIONES[operacion];
  const palabras = op?.pasajeros ?? { plural: 'Pasajeros', singular: 'pasajero' };

  const [pestana, setPestana] = useState(0);
  const [pasajeros, setPasajeros] = useState(null);
  const [grupos, setGrupos] = useState([]);
  const [opciones, setOpciones] = useState([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [busqueda, setBusqueda] = useState('');
  // De qué bus se está mirando la lista: el id, 'sin' (los que no tienen) o null (todos).
  const [bus, setBus] = useState(llegada?.bus ?? null);
  const [version, setVersion] = useState(0);
  const [dialogo, setDialogo] = useState(null);
  const [dialogoGrupo, setDialogoGrupo] = useState(null);
  const [masOpciones, setMasOpciones] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorDialogo, setErrorDialogo] = useState('');
  const [importando, setImportando] = useState(false);
  const [erroresImport, setErroresImport] = useState([]);
  // Los marcados para cambiar juntos, o null si no se está eligiendo.
  const [marcados, setMarcados] = useState(null);
  const [pendientes, setPendientes] = useState([]);

  const cargar = async () => {
    try {
      const [p, g, o] = await Promise.all([
        transporteApi.pasajeros(),
        transporteApi.grupos(),
        transporteApi.opcionesPasajero(),
      ]);
      setPasajeros(p);
      setGrupos(g);
      setOpciones(o);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };
  useEffectAsync(cargar, []);

  // Los buses que tienen recorrido y hora, con cuántos van en cada uno.
  const buses = [
    ...new Map(opciones.map((o) => [o.busId, { id: o.busId, nombre: o.bus }])).values(),
  ]
    .map((b) => ({
      ...b,
      van: (pasajeros ?? []).filter((p) =>
        p.asignaciones.some((a) => a.turno.traccarDeviceId === b.id),
      ).length,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  const sinBus = (pasajeros ?? []).filter((p) => p.asignaciones.length === 0).length;

  const abrirNuevo = () =>
    setDialogo({
      nombre: '',
      grupoId: '',
      personas: [{ ...PERSONA_VACIA }],
      avisos: { minutosAntes: 10, llego: false, salio: false, atraso: true },
      // El bus va primero: es la decisión que importa, y sin él su familia abre el enlace y no ve
      // nada. No viene uno puesto —se guardaba en el que no era—, salvo que haya uno solo o que se
      // esté mirando la lista de un bus.
      asignaciones: opciones.length
        ? [asignacionInicial(opciones, buses.length === 1 ? buses[0].id : bus)]
        : [],
    });

  // Quien llega desde «Agregar un estudiante» o desde la guía viene a eso: se le abre de una vez.
  useEffect(() => {
    if (!llegada?.nuevo || !pasajeros) return;
    abrirNuevo();
    navigate(pathname, { replace: true, state: null });
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [llegada, pasajeros]);

  const abrirEditar = (p) =>
    setDialogo({
      id: p.id,
      nombre: p.nombre,
      grupoId: p.grupoId ?? '',
      contactoId: p.contactoId,
      personas: (p.contacto.personas?.length ? p.contacto.personas : [PERSONA_VACIA]).map((x) => ({
        nombre: x.nombre ?? '',
        telefono: x.telefono ?? '',
        correo: x.correo ?? '',
      })),
      avisos: {
        minutosAntes: 10,
        llego: false,
        salio: false,
        atraso: true,
        ...(p.contacto.avisos ?? {}),
      },
      asignaciones: p.asignaciones.map((a) => ({ turnoId: a.turnoId, paradaId: a.paradaId })),
    });

  // Se exige solo lo que se empezó: guardarlo sin bus se puede, con el bus a medias no.
  const faltaParada = Boolean(dialogo?.asignaciones.some((a) => a.turnoId && !a.paradaId));

  const guardar = async () => {
    setGuardando(true);
    setErrorDialogo('');
    const datos = {
      nombre: dialogo.nombre.trim(),
      grupoId: dialogo.grupoId || null,
      personas: dialogo.personas
        .filter((x) => x.nombre.trim() || x.telefono.trim() || x.correo.trim())
        .map((x) => ({
          // Solo el teléfono también vale: antes, sin nombre del contacto, se perdía sin avisar.
          nombre: x.nombre.trim() || dialogo.nombre.trim(),
          telefono: x.telefono.trim() || null,
          correo: x.correo.trim() || null,
        })),
      avisos: dialogo.avisos,
      asignaciones: dialogo.asignaciones.filter((a) => a.turnoId && a.paradaId),
    };
    try {
      if (dialogo.id) await transporteApi.editarPasajero(dialogo.id, datos);
      else await transporteApi.crearPasajero(datos);
      setDialogo(null);
      await cargar();
      setVersion((v) => v + 1);
    } catch (e) {
      setErrorDialogo(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const darDeBaja = async (p) => {
    const ok = await confirmar({
      titulo: `Dar de baja a ${p.nombre}`,
      detalle: 'Su enlace de seguimiento deja de funcionar al instante.',
      accion: 'Dar de baja',
    });
    if (!ok) return;
    navigate('/transporte/pasajeros');
    accion(() => transporteApi.borrarPasajero(p.id), `${p.nombre} quedó dado de baja.`);
  };

  const guardarGrupo = async () => {
    setGuardando(true);
    setErrorDialogo('');
    try {
      const datos = {
        nombre: dialogoGrupo.nombre.trim(),
        correoResumen: dialogoGrupo.correoResumen.trim() || null,
      };
      if (dialogoGrupo.id) await transporteApi.editarGrupo(dialogoGrupo.id, datos);
      else await transporteApi.crearGrupo(datos);
      setDialogoGrupo(null);
      await cargar();
    } catch (e) {
      setErrorDialogo(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const accion = async (fn, mensaje) => {
    try {
      await fn();
      if (mensaje) setAviso(mensaje);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  // ── Excel ──────────────────────────────────────────────────────────────────
  const descargarPlantilla = async () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet(palabras.plural);
    hoja.addRow(COLUMNAS.map((c) => (c === 'Nombre' ? `Nombre del ${palabras.singular}` : c)));
    // El teléfono va como texto: así no se pierde un cero ni un signo «+».
    vestirPlantilla(hoja, [28, 18, 28, 16, 28, 34, 28, 14, 14], [4]);
    const ejemplo = opciones[0];
    hoja.addRow([
      'Ana López',
      grupos[0]?.nombre ?? (operacion === 'escolar' ? '4.º grado' : 'Turno mañana'),
      operacion === 'escolar' ? 'María López (mamá)' : 'Ana López',
      '9999-0000',
      'correo@ejemplo.com',
      ejemplo?.nombre ?? '06:00–07:30 · Ruta 3 · Ida',
      ejemplo?.paradas[0]?.nombre ?? 'Parada 1',
      '',
      '',
    ]);
    const ayuda = libro.addWorksheet('Cómo llenarla');
    [
      ['Nombre es obligatorio. Lo demás es opcional.'],
      ['Grupo: si no existe, se crea.'],
      [
        'Ida y regreso: una fila para cada horario, con el mismo nombre, grupo y teléfono. Se cargan como una sola persona.',
      ],
      [
        'Podés volver a subir el archivo: nadie se repite. Agrega o corrige lo que traen las filas y no quita nada.',
      ],
      ['Horario: copialo como aparece en la lista de abajo.'],
      [
        'Parada: el nombre exacto. Si no la sabés, poné Latitud y Longitud de la casa y se asigna la parada más cercana.',
      ],
      [''],
      ['Horarios disponibles:'],
      ...opciones.map((o) => [o.nombre, o.paradas.map((p) => p.nombre).join(', ')]),
    ].forEach((f) => ayuda.addRow(f));
    ayuda.getColumn(1).width = 60;
    ayuda.getColumn(2).width = 80;
    ayuda.eachRow((fila) => {
      fila.alignment = { vertical: 'top', wrapText: true };
    });
    ayuda.getCell(8, 1).font = { bold: true };
    const buffer = await libro.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), `plantilla-${palabras.plural.toLowerCase()}.xlsx`);
  };

  const importar = async (archivo) => {
    if (!archivo) return;
    setImportando(true);
    setErroresImport([]);
    setError('');
    try {
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(await archivo.arrayBuffer());
      const hoja = libro.worksheets[0];
      const texto = (celda) => {
        const v = celda?.value;
        if (v == null) return null;
        // Con parte del texto en negrita o de color, Excel lo entrega en pedazos.
        const junto = (x) => (x?.richText ? x.richText.map((t) => t.text).join('') : x);
        if (typeof v === 'object')
          return String(junto(v.richText ? v : (v.text ?? v.result)) ?? '').trim() || null;
        return String(v).trim() || null;
      };
      const numero = (celda) => {
        const t = texto(celda);
        const n = t == null ? NaN : Number(t.replace(',', '.'));
        return Number.isFinite(n) ? n : null;
      };
      const filas = [];
      const errores = [];
      hoja.eachRow((fila, n) => {
        if (n === 1) return;
        const nombre = texto(fila.getCell(1));
        if (!nombre) {
          const conDatos = [2, 3, 4, 5, 6, 7, 8, 9].some((i) => texto(fila.getCell(i)));
          if (conDatos) errores.push({ fila: n, error: 'Falta el nombre.' });
          return;
        }
        const datos = {
          nombre,
          grupo: texto(fila.getCell(2)),
          contacto: texto(fila.getCell(3)),
          telefono: texto(fila.getCell(4)),
          correo: texto(fila.getCell(5)),
          horario: texto(fila.getCell(6)),
          parada: texto(fila.getCell(7)),
          latitud: numero(fila.getCell(8)),
          longitud: numero(fila.getCell(9)),
        };
        const problema = problemaDe(datos);
        if (problema) errores.push({ fila: n, error: problema });
        else filas.push({ renglon: n, datos });
      });
      if (filas.length + errores.length === 0)
        throw new Error('La hoja no tiene filas con nombre.');
      const total = { creados: 0, actualizados: 0, iguales: 0 };
      let corte = '';
      for (const tanda of filas.length ? enTandas(filas) : []) {
        try {
          const r = await transporteApi.importarPasajeros(tanda.map((f) => f.datos));
          Object.keys(total).forEach((k) => {
            total[k] += r[k];
          });
          // El servidor cuenta las filas de la tanda: acá se vuelve al número que se ve en el Excel.
          r.errores.forEach((e) => errores.push({ ...e, fila: tanda[e.fila - 2].renglon }));
        } catch (e) {
          corte = e.message;
          break;
        }
      }
      errores.sort((x, y) => x.fila - y.fila);
      setErroresImport(errores);
      const partes = [
        `${total.creados} ${total.creados === 1 ? 'nuevo' : 'nuevos'}`,
        `${total.actualizados} ${total.actualizados === 1 ? 'actualizado' : 'actualizados'}`,
        `${total.iguales} sin cambios`,
      ];
      setAviso(
        `${corte ? 'Se cargó una parte' : 'Listo'}: ${partes.join(' · ')}.${errores.length ? ` Hay ${errores.length} ${errores.length === 1 ? 'fila' : 'filas'} por revisar abajo.` : ''}`,
      );
      await cargar();
      if (corte) setError(`${corte} Volvé a subir el mismo archivo: lo que ya entró no se repite.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setImportando(false);
    }
  };

  const enEseBus = (p) => {
    if (bus === null) return true;
    if (bus === 'sin') return p.asignaciones.length === 0;
    return p.asignaciones.some((a) => a.turno.traccarDeviceId === bus);
  };
  const filtrados = (pasajeros ?? []).filter(
    (p) =>
      enEseBus(p) &&
      `${p.nombre} ${p.grupo?.nombre ?? ''}`.toLowerCase().includes(busqueda.trim().toLowerCase()),
  );
  const { aLaVista, verMas } = usePorPartes(filtrados, `${bus}·${busqueda}`);

  return (
    <Box sx={pasajeroId ? undefined : { p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      {pasajeroId ? (
        <ExpedientePasajero
          pasajeroId={pasajeroId}
          palabras={palabras}
          version={version}
          onEditar={(id) => {
            const p = pasajeros?.find((x) => x.id === id);
            if (p) abrirEditar(p);
          }}
          onBaja={darDeBaja}
        />
      ) : (
        <>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{
              justifyContent: 'space-between',
              alignItems: { sm: 'center' },
              mb: 1,
            }}
          >
            <div>
              <Typography variant="h5" component="h1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                {pestana === 0
                  ? pasajeros?.length
                    ? `${pasajeros.length} ${(pasajeros.length === 1 ? palabras.singular : palabras.plural).toLowerCase()}`
                    : palabras.plural
                  : grupos.length
                    ? `${grupos.length} ${grupos.length === 1 ? 'grupo' : 'grupos'}`
                    : 'Grupos'}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                }}
              >
                {pestana === 0
                  ? `En qué bus va cada ${palabras.singular} y dónde sube. Tocá un nombre para ver todo.`
                  : 'Quienes siguen juntos el mismo bus: un grado, una empresa, un turno.'}
              </Typography>
            </div>
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center' }}
            >
              <Button
                data-aprender={pestana === 0 ? 'boton-nuevo-pasajero' : undefined}
                variant={manda ? 'outlined' : 'contained'}
                startIcon={<AddIcon />}
                onClick={
                  pestana === 0
                    ? abrirNuevo
                    : () => setDialogoGrupo({ nombre: '', correoResumen: '' })
                }
              >
                {pestana === 0 ? `Nuevo ${palabras.singular}` : 'Nuevo grupo'}
              </Button>
              {pestana === 0 && pasajeros?.length > 1 && !marcados && (
                <Button
                  size="small"
                  startIcon={<ChecklistIcon />}
                  onClick={() => setMarcados(new Set())}
                >
                  Elegir varios
                </Button>
              )}
              <Button size="small" startIcon={<DownloadIcon />} onClick={descargarPlantilla}>
                Plantilla Excel
              </Button>
              <Button
                size="small"
                component="label"
                startIcon={<UploadFileIcon />}
                disabled={importando}
              >
                Importar
                <input
                  hidden
                  type="file"
                  accept=".xlsx"
                  onChange={(e) => {
                    importar(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </Button>
            </Stack>
          </Stack>

          {/* No son pestañas: arriba ya están las de la sección, y dos filas seguidas con el mismo
              nombre no dejaban saber en cuál se estaba. */}
          <Button
            size="small"
            startIcon={pestana === 0 ? <GroupsIcon /> : <ArrowBackIcon />}
            onClick={() => setPestana(pestana === 0 ? 1 : 0)}
            sx={{ mb: 1.5 }}
          >
            {pestana === 0 ? `Grupos · ${grupos.length}` : palabras.plural}
          </Button>

          {!pasajeros && !error && <Espera />}
          {pasajeros && importando && <LinearProgress sx={{ mb: 1 }} />}
          {error && (
            <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1 }}>
              {error}
            </Alert>
          )}
          {aviso && (
            <Alert severity="success" onClose={() => setAviso('')} sx={{ mb: 1 }}>
              {aviso}
            </Alert>
          )}
          {pendientes.length > 0 && (
            <Alert severity="warning" sx={{ mb: 1 }} onClose={() => setPendientes([])}>
              {pendientes.length === 1 ? 'A 1 no' : `A ${pendientes.length} no`} se le cambió el
              bus:
              {pendientes.slice(0, 20).map((x, i) => (
                <div key={i}>
                  {x.nombre}: {x.motivo}
                </div>
              ))}
              {pendientes.length > 20 && <div>… y {pendientes.length - 20} más.</div>}
            </Alert>
          )}
          {erroresImport.length > 0 && (
            <Alert severity="warning" sx={{ mb: 1 }} onClose={() => setErroresImport([])}>
              {erroresImport.slice(0, 20).map((e) => (
                <div key={e.fila}>
                  Fila {e.fila}: {e.error}
                </div>
              ))}
              {erroresImport.length > 20 && <div>… y {erroresImport.length - 20} más.</div>}
            </Alert>
          )}
          {opciones.length === 0 && pasajeros && (
            <Alert severity="info" sx={{ mb: 1 }}>
              Todavía no hay horarios: podés cargar {palabras.plural.toLowerCase()}, pero para
              ponerlos en un bus primero hace falta un recorrido con horario.
            </Alert>
          )}

          {pestana === 0 && pasajeros && (
            <>
              {buses.length > 0 && pasajeros.length > 0 && (
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: 'wrap', mb: 1.5 }}
                  role="group"
                  aria-label="Ver por bus"
                >
                  {[
                    { id: null, nombre: 'Todos', van: pasajeros.length },
                    ...buses,
                    ...(sinBus ? [{ id: 'sin', nombre: 'Sin bus', van: sinBus }] : []),
                  ].map((b) => (
                    <Chip
                      key={b.id ?? 'todos'}
                      icon={typeof b.id === 'number' ? <DirectionsBusIcon /> : undefined}
                      label={`${b.nombre} · ${b.van}`}
                      onClick={() => setBus(b.id)}
                      aria-pressed={bus === b.id}
                      color={bus === b.id ? 'primary' : b.id === 'sin' ? 'warning' : 'default'}
                      variant={bus === b.id ? 'filled' : 'outlined'}
                      sx={{ height: 36 }}
                    />
                  ))}
                </Stack>
              )}
              {pasajeros.length > 5 && (
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Buscar por nombre o grupo"
                  slotProps={{ htmlInput: { 'aria-label': 'Buscar por nombre o grupo' } }}
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  sx={{ mb: 1 }}
                />
              )}
              {marcados && (
                <VariosPasajeros
                  elegidos={pasajeros.filter((p) => marcados.has(p.id))}
                  filtrados={filtrados}
                  palabras={palabras}
                  grupos={grupos}
                  opciones={opciones}
                  confirmar={confirmar}
                  onElegir={(lista) => setMarcados(new Set(lista.map((p) => p.id)))}
                  onCerrar={() => setMarcados(null)}
                  onListo={async (texto, faltan) => {
                    setAviso(texto);
                    setPendientes(faltan);
                    setMarcados(new Set());
                    await cargar();
                  }}
                />
              )}
              {pasajeros.length === 0 ? (
                <Alert severity="info">
                  Todavía no hay {palabras.plural.toLowerCase()}. Cargalos uno por uno o con la
                  plantilla de Excel.
                </Alert>
              ) : (
                <List disablePadding component={Paper} variant="outlined">
                  {filtrados.length === 0 && (
                    <Typography variant="body2" sx={{ p: 2, color: 'text.secondary' }}>
                      Nadie con ese nombre o en ese bus.
                    </Typography>
                  )}
                  {aLaVista.map((p, i) => (
                    <ListItem
                      key={p.id}
                      disablePadding
                      divider={i < aLaVista.length - 1}
                      secondaryAction={
                        <Tooltip title="Editar">
                          <IconButton
                            onClick={() => abrirEditar(p)}
                            aria-label={`Editar a ${p.nombre}`}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      }
                    >
                      <ListItemButton
                        data-aprender={`persona-${p.id}`}
                        onClick={() => {
                          if (!marcados) {
                            navigate(`/transporte/pasajeros/${p.id}`);
                            return;
                          }
                          const nuevos = new Set(marcados);
                          if (!nuevos.delete(p.id)) nuevos.add(p.id);
                          setMarcados(nuevos);
                        }}
                        sx={{ gap: 1.5, minHeight: 64 }}
                      >
                        {marcados && (
                          <Checkbox
                            edge="start"
                            tabIndex={-1}
                            disableRipple
                            checked={marcados.has(p.id)}
                            slotProps={{ input: { 'aria-label': `Elegir a ${p.nombre}` } }}
                          />
                        )}
                        <Cara persona={p} lado={40} />
                        <ListItemText
                          primary={
                            <Stack
                              direction="row"
                              spacing={1}
                              useFlexGap
                              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                            >
                              <Typography sx={{ fontWeight: 600 }}>{p.nombre}</Typography>
                              {p.grupo && <Chip size="small" label={p.grupo.nombre} />}
                            </Stack>
                          }
                          secondary={
                            p.asignaciones.length === 0 ? (
                              <Box sx={{ color: 'warning.main', fontWeight: 600 }}>
                                Todavía no tiene bus
                              </Box>
                            ) : (
                              p.asignaciones.map((a) => (
                                <div key={a.turnoId}>
                                  <strong>{a.turno.bus}</strong> · sube en {a.parada.nombre} ·{' '}
                                  {a.turno.horaInicio}
                                  {a.turno.conductor && ` · lo maneja ${a.turno.conductor}`}
                                </div>
                              ))
                            )
                          }
                          slotProps={{
                            primary: { component: 'div' },
                            secondary: { component: 'div' },
                          }}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                  {verMas && <Box sx={{ p: 1 }}>{verMas}</Box>}
                </List>
              )}
            </>
          )}

          {pestana === 1 &&
            (grupos.length === 0 ? (
              <Alert severity="info">
                Un grupo junta a quienes siguen juntos: «4.º grado», «Maquila A · turno mañana». Con
                un enlace de grupo, la empresa o el supervisor ve todos los buses que lo atienden.
              </Alert>
            ) : (
              <List disablePadding component={Paper} variant="outlined">
                {grupos.map((g, i) => (
                  <ListItem
                    key={g.id}
                    divider={i < grupos.length - 1}
                    secondaryAction={
                      <Stack direction="row">
                        <IconButton
                          size="small"
                          aria-label={`Editar ${g.nombre}`}
                          onClick={() =>
                            setDialogoGrupo({
                              id: g.id,
                              nombre: g.nombre,
                              correoResumen: g.correoResumen ?? '',
                            })
                          }
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label={`Dar de baja ${g.nombre}`}
                          onClick={async () => {
                            const ok = await confirmar({
                              titulo: `Dar de baja el grupo ${g.nombre}`,
                              detalle: 'El grupo deja de aparecer en la lista.',
                              accion: 'Dar de baja',
                            });
                            if (!ok) return;
                            accion(
                              () => transporteApi.borrarGrupo(g.id),
                              `El grupo ${g.nombre} quedó dado de baja.`,
                            );
                          }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    }
                  >
                    <ListItemText
                      primary={g.nombre}
                      secondary={`${g.pasajeros} ${g.pasajeros === 1 ? palabras.singular : palabras.plural.toLowerCase()}${g.correoResumen ? ` · resumen diario a ${g.correoResumen}` : ''}`}
                    />
                  </ListItem>
                ))}
              </List>
            ))}
        </>
      )}

      <Dialog open={Boolean(dialogo)} onClose={() => setDialogo(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {dialogo?.id ? `Editar ${palabras.singular}` : `Nuevo ${palabras.singular}`}
        </DialogTitle>
        <DialogContent>
          {dialogo && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <PasoDePractica />
              <TextField
                data-aprender="nombre-pasajero"
                size="small"
                label="Nombre"
                autoFocus
                value={dialogo.nombre}
                onChange={(e) => setDialogo({ ...dialogo, nombre: e.target.value })}
              />
              <Divider textAlign="left">
                <Typography variant="caption">¿En qué bus va?</Typography>
              </Divider>
              {dialogo.asignaciones.map((a, i) => (
                <ElegirBus
                  // El orden es su identidad: se agregan al final y se quitan por posición.

                  key={i}
                  valor={a}
                  opciones={opciones}
                  palabras={palabras}
                  onCambio={(nuevo) =>
                    setDialogo((d) => ({
                      ...d,
                      asignaciones: d.asignaciones.map((y, j) => (j === i ? nuevo : y)),
                    }))
                  }
                  onQuitar={() =>
                    setDialogo((d) => ({
                      ...d,
                      asignaciones: d.asignaciones.filter((_, j) => j !== i),
                    }))
                  }
                />
              ))}
              {opciones.length > 0 && (
                <Button
                  size="small"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() =>
                    setDialogo((d) => ({ ...d, asignaciones: [...d.asignaciones, SIN_BUS] }))
                  }
                >
                  {dialogo.asignaciones.length ? 'Agregar el regreso u otro bus' : 'Elegir bus'}
                </Button>
              )}
              {opciones.length === 0 && (
                <Alert severity="info">
                  Todavía ningún bus tiene recorrido y hora. Podés guardarlo así y elegirle el bus
                  después.
                </Alert>
              )}

              <Divider textAlign="left">
                <Typography variant="caption">
                  {operacion === 'personal' ? 'Contacto' : 'A quién se le manda el enlace'}
                </Typography>
              </Divider>
              {dialogo.personas.map((x, i) => (
                <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                  <TextField
                    size="small"
                    label="Nombre"
                    value={x.nombre}
                    onChange={(e) =>
                      setDialogo({
                        ...dialogo,
                        personas: dialogo.personas.map((y, j) =>
                          j === i ? { ...y, nombre: e.target.value } : y,
                        ),
                      })
                    }
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    size="small"
                    label="Teléfono"
                    value={x.telefono}
                    onChange={(e) =>
                      setDialogo({
                        ...dialogo,
                        personas: dialogo.personas.map((y, j) =>
                          j === i ? { ...y, telefono: e.target.value } : y,
                        ),
                      })
                    }
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    size="small"
                    label="Correo"
                    value={x.correo}
                    onChange={(e) =>
                      setDialogo({
                        ...dialogo,
                        personas: dialogo.personas.map((y, j) =>
                          j === i ? { ...y, correo: e.target.value } : y,
                        ),
                      })
                    }
                    sx={{ flex: 1.3 }}
                  />
                </Stack>
              ))}
              {dialogo.personas.length < 3 && (
                <Button
                  size="small"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() =>
                    setDialogo({
                      ...dialogo,
                      personas: [...dialogo.personas, { ...PERSONA_VACIA }],
                    })
                  }
                >
                  Agregar otra persona
                </Button>
              )}

              <Button
                size="small"
                sx={{ alignSelf: 'flex-start' }}
                onClick={() => setMasOpciones((v) => !v)}
              >
                {masOpciones ? 'Menos opciones' : 'Grupo y avisos por correo'}
              </Button>
              <Collapse in={masOpciones}>
                <Stack spacing={2} sx={{ pt: 1 }}>
                  <TextField
                    select
                    size="small"
                    label="Grupo (opcional)"
                    value={dialogo.grupoId}
                    onChange={(e) => setDialogo({ ...dialogo, grupoId: e.target.value })}
                  >
                    <MenuItem value="">Sin grupo</MenuItem>
                    {grupos.map((g) => (
                      <MenuItem key={g.id} value={g.id}>
                        {g.nombre}
                      </MenuItem>
                    ))}
                  </TextField>

                  <Divider textAlign="left">
                    <Typography variant="caption">Avisos por correo</Typography>
                  </Divider>
                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(dialogo.avisos.minutosAntes)}
                          onChange={(e) =>
                            setDialogo({
                              ...dialogo,
                              avisos: {
                                ...dialogo.avisos,
                                minutosAntes: e.target.checked ? 10 : null,
                              },
                            })
                          }
                        />
                      }
                      label="Cuando el bus esté a"
                    />
                    <TextField
                      type="number"
                      size="small"
                      disabled={!dialogo.avisos.minutosAntes}
                      value={dialogo.avisos.minutosAntes ?? 10}
                      onChange={(e) =>
                        setDialogo({
                          ...dialogo,
                          avisos: {
                            ...dialogo.avisos,
                            minutosAntes: Math.min(60, Math.max(1, Number(e.target.value) || 1)),
                          },
                        })
                      }
                      sx={{ width: 80 }}
                    />
                    <Typography variant="body2">minutos</Typography>
                  </Stack>
                  <Stack
                    direction="row"
                    useFlexGap
                    sx={{
                      flexWrap: 'wrap',
                    }}
                  >
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={dialogo.avisos.llego}
                          onChange={(e) =>
                            setDialogo({
                              ...dialogo,
                              avisos: { ...dialogo.avisos, llego: e.target.checked },
                            })
                          }
                        />
                      }
                      label="Llegó a la parada"
                    />
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={dialogo.avisos.salio}
                          onChange={(e) =>
                            setDialogo({
                              ...dialogo,
                              avisos: { ...dialogo.avisos, salio: e.target.checked },
                            })
                          }
                        />
                      }
                      label="Salió de la parada"
                    />
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={dialogo.avisos.atraso}
                          onChange={(e) =>
                            setDialogo({
                              ...dialogo,
                              avisos: { ...dialogo.avisos, atraso: e.target.checked },
                            })
                          }
                        />
                      }
                      label="Más de 15 min de atraso"
                    />
                  </Stack>
                </Stack>
              </Collapse>
              {errorDialogo && <Alert severity="error">{errorDialogo}</Alert>}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          {faltaParada && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mr: 'auto', pl: 1 }}>
              Elegí la parada donde sube.
            </Typography>
          )}
          <Button onClick={() => setDialogo(null)}>Cancelar</Button>
          <Button
            data-aprender="guardar-pasajero"
            variant="contained"
            disabled={guardando || !dialogo?.nombre.trim() || faltaParada}
            onClick={guardar}
          >
            Guardar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(dialogoGrupo)}
        onClose={() => setDialogoGrupo(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{dialogoGrupo?.id ? 'Editar grupo' : 'Nuevo grupo'}</DialogTitle>
        <DialogContent>
          {dialogoGrupo && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                size="small"
                autoFocus
                label="Nombre"
                placeholder={operacion === 'escolar' ? '4.º grado' : 'Maquila A · turno mañana'}
                value={dialogoGrupo.nombre}
                onChange={(e) => setDialogoGrupo({ ...dialogoGrupo, nombre: e.target.value })}
              />
              <TextField
                size="small"
                label="Correo para el resumen del día (opcional)"
                value={dialogoGrupo.correoResumen}
                onChange={(e) =>
                  setDialogoGrupo({ ...dialogoGrupo, correoResumen: e.target.value })
                }
              />
              {errorDialogo && <Alert severity="error">{errorDialogo}</Alert>}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogoGrupo(null)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={guardando || !dialogoGrupo?.nombre.trim()}
            onClick={guardarGrupo}
          >
            Guardar
          </Button>
        </DialogActions>
      </Dialog>
      {dialogoConfirmar}
    </Box>
  );
};

export default Pasajeros;
