import { grey } from '@mui/material/colors';
import { createTheme } from '@mui/material';
import { loadImage, prepareIcon } from './mapUtil';
import {
  TAMANO_3D,
  TAMANO_3D_COLOR,
  esColor3d,
  esDibujo3d,
  svg3d,
  svg3dColor,
} from './vehiculos3d';

import directionSvg from '../../resources/images/direction.svg';
import backgroundSvg from '../../resources/images/background.svg';
import animalSvg from '@material-symbols/svg-600/outlined/pets.svg';
import bicycleSvg from '@material-symbols/svg-600/outlined/directions_bike.svg';
import boatSvg from '@material-symbols/svg-600/outlined/sailing.svg';
import busSvg from '@material-symbols/svg-600/outlined/directions_bus.svg';
import carSvg from '@material-symbols/svg-600/outlined/directions_car.svg';
import camperSvg from '@material-symbols/svg-600/outlined/rv_hookup.svg';
import craneSvg from '@material-symbols/svg-600/outlined/precision_manufacturing.svg';
import defaultSvg from '@material-symbols/svg-600/outlined/location_on.svg';
import generatorSvg from '@material-symbols/svg-600/outlined/electric_bolt.svg';
import startSvg from '@material-symbols/svg-600/outlined/play_circle.svg';
import finishSvg from '@material-symbols/svg-600/outlined/stop_circle.svg';
import helicopterSvg from '@material-symbols/svg-600/outlined/helicopter.svg';
import motorcycleSvg from '@material-symbols/svg-600/outlined/motorcycle.svg';
import personSvg from '@material-symbols/svg-600/outlined/person.svg';
import planeSvg from '@material-symbols/svg-600/outlined/flight.svg';
import scooterSvg from '@material-symbols/svg-600/outlined/moped.svg';
import shipSvg from '@material-symbols/svg-600/outlined/directions_boat.svg';
import tractorSvg from '@material-symbols/svg-600/outlined/agriculture.svg';
import trailerSvg from '@material-symbols/svg-600/outlined/auto_towing.svg';
import trainSvg from '@material-symbols/svg-600/outlined/train.svg';
import tramSvg from '@material-symbols/svg-600/outlined/tram.svg';
import truckSvg from '@material-symbols/svg-600/outlined/local_shipping.svg';
import vanSvg from '@material-symbols/svg-600/outlined/airport_shuttle.svg';

import warningSvg from '@material-symbols/svg-600/outlined/warning.svg';
import taskAltSvg from '@material-symbols/svg-600/outlined/task_alt.svg';
import arrowCircleDownSvg from '@material-symbols/svg-600/outlined/arrow_circle_down.svg';
import arrowCircleUpSvg from '@material-symbols/svg-600/outlined/arrow_circle_up.svg';
import bedtimeSvg from '@material-symbols/svg-600/outlined/bedtime.svg';
import cloudOffSvg from '@material-symbols/svg-600/outlined/cloud_off.svg';
import cloudDoneSvg from '@material-symbols/svg-600/outlined/cloud_done.svg';
import speedSvg from '@material-symbols/svg-600/outlined/speed.svg';
import cloudAlertSvg from '@material-symbols/svg-600/outlined/cloud_alert.svg';
import distanceSvg from '@material-symbols/svg-600/outlined/distance.svg';
import powerOffSvg from '@material-symbols/svg-600/outlined/power_off.svg';
import powerSvg from '@material-symbols/svg-600/outlined/power.svg';
import buildSvg from '@material-symbols/svg-600/outlined/build.svg';
import imageSvg from '@material-symbols/svg-600/outlined/image.svg';
import connectWithoutContactSvg from '@material-symbols/svg-600/outlined/connect_without_contact.svg';
import smsSvg from '@material-symbols/svg-600/outlined/sms.svg';

export const mapIcons = {
  animal: animalSvg,
  bicycle: bicycleSvg,
  boat: boatSvg,
  bus: busSvg,
  car: carSvg,
  camper: camperSvg,
  crane: craneSvg,
  default: defaultSvg,
  finish: finishSvg,
  generator: generatorSvg,
  helicopter: helicopterSvg,
  motorcycle: motorcycleSvg,
  person: personSvg,
  plane: planeSvg,
  scooter: scooterSvg,
  ship: shipSvg,
  start: startSvg,
  tractor: tractorSvg,
  trailer: trailerSvg,
  train: trainSvg,
  tram: tramSvg,
  truck: truckSvg,
  van: vanSvg,
};

export const mapIconKey = (category) => {
  switch (category) {
    case 'offroad':
    case 'pickup':
      return 'car';
    case 'trolleybus':
      return 'bus';
    default:
      return mapIcons.hasOwnProperty(category) ? category : 'default';
  }
};

export const eventIcons = {
  alarm: warningSvg,
  commandResult: taskAltSvg,
  deviceFuelDrop: arrowCircleDownSvg,
  deviceFuelIncrease: arrowCircleUpSvg,
  deviceInactive: bedtimeSvg,
  deviceMoving: startSvg,
  deviceOffline: cloudOffSvg,
  deviceOnline: cloudDoneSvg,
  deviceOverspeed: speedSvg,
  deviceStopped: finishSvg,
  deviceUnknown: cloudAlertSvg,
  driverChanged: personSvg,
  geofenceCrossed: distanceSvg,
  geofenceEnter: distanceSvg,
  geofenceExit: distanceSvg,
  ignitionOff: powerOffSvg,
  ignitionOn: powerSvg,
  maintenance: buildSvg,
  media: imageSvg,
  proximityEnter: connectWithoutContactSvg,
  proximityExit: connectWithoutContactSvg,
  queuedCommandSent: taskAltSvg,
  textMessage: smsSvg,
  unaccompaniedMotion: connectWithoutContactSvg,
};

export const eventIconKey = (type) => (eventIcons.hasOwnProperty(type) ? type : 'alarm');

// Imágenes del mapa ya armadas (nombre → ImageData). Se arman la primera vez que el mapa pide
// cada una (MapView.jsx, evento styleimagemissing), no todas al abrir: antes se armaban las 113
// combinaciones de ícono y color aunque la cuenta solo tuviera carros (~1 s en escritorio, ~2 s en
// un celular lento). Al cambiar de estilo de mapa, MapView vuelve a poner las que ya están aquí.
export const mapImages = {};

const theme = createTheme({
  palette: {
    neutral: { main: grey[500] },
  },
});

// Tamaño en px CSS de cada imagen: MapView pone una transparente de ese tamaño mientras se arma.
const TAMANO_FONDO = 48; // background.svg
const TAMANO_FLECHA = 56; // direction.svg

const colorDe = (nombre) => theme.palette[nombre]?.main ?? theme.palette.neutral.main;

const fuentes = {};
const cargar = (url) => {
  fuentes[url] ??= loadImage(url);
  return fuentes[url];
};

const armarSvg = async (svg) =>
  prepareIcon(await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`));

// Nombres que se piden: 'background', 'direction', '<categoría>-<color>' (clásico),
// '<dibujo>-3d-<color>' (vehiculos3d.js), '<dibujo>-3d-<estado>-<color elegido>' ('sin' = sin halo)
// y '<evento>' (informes).
const receta = (nombre) => {
  if (nombre === 'background')
    return { tamano: TAMANO_FONDO, armar: async () => prepareIcon(await cargar(backgroundSvg)) };
  if (nombre === 'direction')
    return { tamano: TAMANO_FLECHA, armar: async () => prepareIcon(await cargar(directionSvg)) };
  const conFondo = (icono, color) => ({
    tamano: TAMANO_FONDO,
    armar: async () =>
      prepareIcon(await cargar(backgroundSvg), await cargar(icono), colorDe(color)),
  });
  if (eventIcons.hasOwnProperty(nombre)) return conFondo(eventIcons[nombre], 'neutral');
  const partes = nombre.split('-');
  if (partes.length === 2 && mapIcons.hasOwnProperty(partes[0]))
    return conFondo(mapIcons[partes[0]], partes[1]);
  if (partes.length === 3 && partes[1] === '3d' && esDibujo3d(partes[0])) {
    return {
      tamano: TAMANO_3D,
      armar: () => armarSvg(svg3d(partes[0], colorDe(partes[2]))),
    };
  }
  if (partes.length === 4 && partes[1] === '3d' && esDibujo3d(partes[0]) && esColor3d(partes[3])) {
    const estado = partes[2] === 'sin' ? null : partes[2];
    return {
      tamano: TAMANO_3D_COLOR,
      armar: () => armarSvg(svg3dColor(partes[0], partes[3], estado)),
    };
  }
  return null;
};

/** Tamaño en px CSS de una imagen del mapa, o null si el nombre no es de las nuestras. */
export const tamanoImagen = (nombre) => receta(nombre)?.tamano ?? null;

/** Arma (una sola vez) una imagen del mapa y la deja en mapImages. */
const armando = {};
export const armarImagen = (nombre) => {
  if (mapImages[nombre]) return Promise.resolve(mapImages[nombre]);
  armando[nombre] ??= receta(nombre)
    .armar()
    .then((imagen) => {
      mapImages[nombre] = imagen;
      return imagen;
    });
  return armando[nombre];
};

// Al abrir solo se arman las dos que usan todas las pantallas (fondo de los grupos y flecha).
export default () => Promise.all([armarImagen('background'), armarImagen('direction')]);
