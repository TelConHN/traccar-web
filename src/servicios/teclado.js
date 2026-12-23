// Para lo que se toca y no es un botón: una tarjeta o la fila de una tabla. Con esto también se
// llega con el tabulador y se abre con Enter.

/// Una fila, o una tarjeta que tiene botones adentro.
export const conTeclado = (accion) =>
  accion && {
    tabIndex: 0,
    onClick: accion,
    onKeyDown: (e) => {
      // Enter en un botón de adentro es de ese botón.
      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      accion(e);
    },
  };

/// Una tarjeta entera que hace de botón.
export const comoBoton = (accion) => accion && { role: 'button', ...conTeclado(accion) };
