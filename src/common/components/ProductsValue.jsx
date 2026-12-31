import { useSelector } from 'react-redux';
import { buscarProducto } from '../util/useCarga';

// El atributo «products» de una posición con nombres en vez de códigos: los 3 primeros y cuántos más.
// La lista completa está en «Ver carga».
export const productNames = (catalogo, value) => {
  const nombres = String(value ?? '')
    .split(',')
    .filter(Boolean)
    .map((codigo) => buscarProducto(catalogo, codigo)?.name ?? codigo);
  if (nombres.length <= 3) return nombres.join(', ');
  return `${nombres.slice(0, 3).join(', ')} y ${nombres.length - 3} más`;
};

const ProductsValue = ({ value }) =>
  productNames(
    useSelector((state) => state.products.items),
    value,
  );

export default ProductsValue;
