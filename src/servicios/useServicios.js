// Qué servicios tiene esta cuenta. Los marca el panel admin en cada vehículo, según el contrato.
import { useSelector } from 'react-redux';
import { useAdministrator } from '../common/util/permissions';

const useServicios = () => {
  const admin = useAdministrator();
  const devices = useSelector((state) => state.devices.items);
  const tiene = (servicio) => admin || Object.values(devices).some((d) => d.attributes?.[servicio]);
  return { transporte: tiene('transporte'), rutas: tiene('rutas') };
};

export default useServicios;
