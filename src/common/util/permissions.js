import { useSelector } from 'react-redux';

export const useAdministrator = () =>
  useSelector((state) => {
    const admin = state.session.user.administrator;
    return admin;
  });

export const useManager = () =>
  useSelector((state) => {
    const admin = state.session.user.administrator;
    const manager = (state.session.user.userLimit || 0) !== 0;
    return admin || manager;
  });

export const useDeviceReadonly = () =>
  useSelector((state) => {
    const admin = state.session.user.administrator;
    const serverReadonly = state.session.server.readonly;
    const userReadonly = state.session.user.readonly;
    const serverDeviceReadonly = state.session.server.deviceReadonly;
    const userDeviceReadonly = state.session.user.deviceReadonly;
    return !admin && (serverReadonly || userReadonly || serverDeviceReadonly || userDeviceReadonly);
  });

export const useRestriction = (key) =>
  useSelector((state) => {
    const admin = state.session.user.administrator;
    const serverValue = state.session.server[key];
    const userValue = state.session.user[key];
    return !admin && (serverValue || userValue);
  });

// Servicio pagado «Reportes y respaldo» (lo enciende el panel según el contrato): suma estos informes
// y «Mi respaldo» a los que la cuenta ya tenga. Misma lista que ClientRestrictions.PLAN_REPORTS.
export const REPORTS_PLAN_KEY = 'reportesRespaldo';
const PLAN_REPORTS = [
  'combined',
  'events',
  'geofences',
  'trips',
  'stops',
  'summary',
  'chart',
  'route',
  'replay',
  'backup',
];

export const hasReportsPlan = (user) => user?.attributes?.[REPORTS_PLAN_KEY] === true;

// Reportes habilitados para la cuenta. Es la misma regla del servidor (ClientRestrictions): sin
// el atributo, que nunca se configuró, solo el recorrido; el servidor rechaza los demás.
export const allowedReportKeys = (user) => {
  const value = user?.attributes?.allowedReports;
  const own = value == null ? ['replay'] : String(value).split(',').filter(Boolean);
  return hasReportsPlan(user) ? [...new Set([...own, ...PLAN_REPORTS])] : own;
};

// «Permisos en la app» del panel de administración: sin recorrido (sinRecorrido) o sin comandos
// (sinComandos), puestos en la cuenta (todos sus vehículos) o en el vehículo. El servidor también lo
// rechaza (ClientRestrictions.deniedFor); aquí solo se esconde lo que no se puede usar.
export const featureDenied = (user, device, key) =>
  !user?.administrator && !!(user?.attributes?.[key] || device?.attributes?.[key]);

export const useFeatureDenied = (key, deviceId) =>
  useSelector((state) =>
    featureDenied(state.session.user, deviceId != null ? state.devices.items[deviceId] : null, key),
  );

export const useReportAllowed = (key) =>
  useSelector((state) => {
    const { user, server } = state.session;
    if (user.administrator) {
      return true;
    }
    return !user.disableReports && !server.disableReports && allowedReportKeys(user).includes(key);
  });
