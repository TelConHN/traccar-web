// ¿El motor está bloqueado, según lo que reportó el GPS en esta posición? true, false, o null si no lo
// dice. Primero el dato directo; después «Bloqueo de motor», el atributo calculado que la
// administración ya usa; y si la cuenta no lo tiene, la misma cuenta sobre lo que manda cada marca.
const COMPUTED = 'Bloqueo de motor';

export default (position) => {
  const attributes = position?.attributes;
  if (!attributes) return null;
  if (typeof attributes.blocked === 'boolean') return attributes.blocked;
  if (attributes.blocked === 0 || attributes.blocked === 1) return attributes.blocked === 1;
  if (typeof attributes[COMPUTED] === 'string') return /s[ií]\s*$/i.test(attributes[COMPUTED]);
  switch (position.protocol) {
    case 'teltonika':
      return typeof attributes.out1 === 'boolean' ? attributes.out1 : null;
    case 'startek':
      // Bit 0 de las salidas: la que mueve el comando 900,1,x.
      return typeof attributes.output === 'number' ? attributes.output % 2 === 1 : null;
    case 'h02':
      // Bit 27 del estado, en 0 con el corte puesto.
      return typeof attributes.status === 'number'
        ? Math.floor(attributes.status / 2 ** 27) % 2 === 0
        : null;
    default:
      return null;
  }
};
