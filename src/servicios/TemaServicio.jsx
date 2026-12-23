// Tamaños de Rutas y Transporte en el teléfono.
//
// Estas pantallas usan muchísimo `size="small"`: en la computadora, con mouse, está bien; en el
// teléfono eran textos de 10 a 12 px y botones de 24 a 31 px. En vez de repetir el arreglo en cada
// botón de cada pantalla se ajusta acá, y solo por debajo de `md`: la computadora se ve igual.
//
// Acá van también el contraste y el foco, para los dos tamaños.
import { useCallback, useEffect } from 'react';
import { createTheme, darken, getContrastRatio, ThemeProvider } from '@mui/material/styles';

/// Lo más chico que se puede tocar con el dedo sin errar.
const DEDO = 44;

/// El color principal de la cuenta, oscurecido hasta que se lea como texto. En el tema claro el
/// amarillo de TelConHN sobre blanco daba 1.5 a 1 de contraste, y hacen falta 4.5.
const legible = (color, fondo) => {
  let c = color;
  for (let i = 1; i <= 18 && getContrastRatio(c, fondo) < 4.5; i += 1) c = darken(color, i * 0.05);
  return c;
};

const paletaDe = ({ palette }) => {
  const { main, contrastText } = palette.primary;
  // `marca` es el color de siempre, para lo que va relleno: el botón de la acción, la sección
  // abierta. `primary` pasa a ser el que se lee como texto.
  const marca = { main, contrastText };
  if (palette.mode === 'dark') {
    return {
      marca,
      error: { ...palette.error, main: '#ff7a70', contrastText: 'rgba(0, 0, 0, 0.87)' },
    };
  }
  const principal = legible(main, '#f0f0f0');
  return {
    marca,
    primary: {
      main: principal,
      light: main,
      dark: darken(principal, 0.2),
      contrastText: palette.getContrastText(principal),
    },
    warning: { ...palette.warning, main: '#b34700', dark: '#8a3700', contrastText: '#fff' },
  };
};

const temaDe = (base) => {
  const { marca, ...paleta } = paletaDe(base);
  const telefono = base.breakpoints.down('md');
  const angosto = base.breakpoints.down('sm');
  return createTheme(base, {
    palette: { ...paleta, marca },
    typography: {
      body2: { [telefono]: { fontSize: '0.9375rem' } },
      subtitle2: { [telefono]: { fontSize: '0.9375rem' } },
      caption: { [telefono]: { fontSize: '0.8125rem' } },
    },
    components: {
      // Una pestaña que no cabe se alcanza deslizando, con flechas que avisan que hay más.
      MuiTabs: {
        defaultProps: {
          variant: 'scrollable',
          scrollButtons: 'auto',
          allowScrollButtonsMobile: true,
        },
      },
      // Sin mouse no hay «pasar por encima»: el aviso sale al tocar.
      MuiTooltip: { defaultProps: { enterTouchDelay: 0, leaveTouchDelay: 4000 } },
      // Con el teclado hay que ver siempre dónde se está.
      MuiButtonBase: {
        styleOverrides: {
          root: ({ theme }) => ({
            '&.Mui-focusVisible': {
              outline: `3px solid ${theme.palette.text.primary}`,
              outlineOffset: -3,
            },
          }),
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: ({ theme }) => ({
            '&:focus-visible': {
              outline: `3px solid ${theme.palette.text.primary}`,
              outlineOffset: -3,
            },
          }),
        },
      },
      MuiLink: {
        styleOverrides: {
          // Con lugar para el dedo alrededor, sin separar los renglones.
          root: {
            [telefono]: {
              position: 'relative',
              zIndex: 1,
              '&::after': { content: '""', position: 'absolute', inset: '-12px 0' },
            },
          },
        },
      },
      MuiToggleButton: { styleOverrides: { root: { [telefono]: { minHeight: DEDO } } } },
      MuiButton: {
        styleOverrides: {
          sizeMedium: { [telefono]: { height: 'auto', minHeight: DEDO } },
          // Un botón al lado de un texto largo no se aplasta en dos renglones.
          // Los de ancho completo sí se reparten la fila: si no, dos juntos se salen de la pantalla.
          root: {
            flexShrink: 0,
            '&.MuiButton-fullWidth': { flexShrink: 1, minWidth: 0 },
            // El botón de la acción, con el amarillo de siempre también en el tema claro.
            '&.MuiButton-contained.MuiButton-colorPrimary:not(.Mui-disabled)': {
              backgroundColor: marca.main,
              color: marca.contrastText,
              '&:hover': { backgroundColor: darken(marca.main, 0.12) },
            },
          },
          sizeSmall: {
            [telefono]: { minHeight: DEDO, paddingInline: 10, fontSize: '0.8125rem' },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: { root: { [telefono]: { minWidth: DEDO, minHeight: DEDO } } },
      },
      MuiListItem: {
        styleOverrides: {
          root: {
            [telefono]: {
              // Con los botones ya de tamaño de dedo, el lugar que les reservaba la lista no
              // alcanzaba y quedaban encima del texto. Uno solo va al lado...
              '&&:has(> .MuiListItemSecondaryAction-root)': { paddingRight: 60 },
              // ...y dos o más, en su propia línea, para que el texto conserve todo el ancho.
              '&&:has(> .MuiListItemSecondaryAction-root .MuiIconButton-root ~ .MuiIconButton-root)':
                {
                  flexWrap: 'wrap',
                  paddingRight: 16,
                  '& > .MuiListItemSecondaryAction-root': {
                    position: 'static',
                    transform: 'none',
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'flex-end',
                  },
                },
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          // En el teléfono una etiqueta larga baja de renglón: cortada no se puede leer.
          root: {
            [telefono]: {
              height: 'auto',
              minHeight: 32,
              maxWidth: '100%',
              // Las que se tocan ocupan más de lo que se ve.
              '&.MuiChip-clickable': {
                position: 'relative',
                overflow: 'visible',
                minHeight: 36,
                '&::after': { content: '""', position: 'absolute', inset: '-5px 0' },
              },
            },
          },
          label: { [telefono]: { whiteSpace: 'normal', paddingBlock: 4 } },
          sizeSmall: { [telefono]: { minHeight: 30, fontSize: '0.8125rem' } },
        },
      },
      MuiInputBase: {
        // Con menos de 16 px, el iPhone agranda toda la página al tocar el campo.
        styleOverrides: { input: { [telefono]: { fontSize: 16 } } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { [telefono]: { minHeight: DEDO } },
          inputSizeSmall: { [telefono]: { paddingBlock: 10 } },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            [angosto]: {
              margin: 8,
              width: 'calc(100% - 16px)',
              maxWidth: 'calc(100% - 16px) !important',
              maxHeight: 'calc(var(--alto-visible, 100dvh) - 16px)',
              // Un formulario usa toda la pantalla, y solo la parte que el teclado deja libre: así
              // «Guardar» no queda debajo de las teclas.
              '&:has(.MuiInputBase-root)': {
                alignSelf: 'flex-start',
                margin: 0,
                marginTop: 'var(--arriba-visible, 0px)',
                width: '100%',
                maxWidth: 'none !important',
                height: 'var(--alto-visible, 100dvh)',
                maxHeight: 'none',
                borderRadius: 0,
              },
            },
          },
        },
      },
    },
  });
};

/// Deja en dos variables de CSS la parte de la pantalla que el teclado no tapa.
const useAltoVisible = () => {
  useEffect(() => {
    const vista = window.visualViewport;
    if (!vista) return undefined;
    const raiz = document.documentElement.style;
    const medir = () => {
      // Con la página ampliada con los dedos también cambia, y no hay teclado de por medio.
      if (vista.scale > 1.05) return;
      raiz.setProperty('--alto-visible', `${Math.round(vista.height)}px`);
      raiz.setProperty('--arriba-visible', `${Math.round(vista.offsetTop)}px`);
    };
    medir();
    vista.addEventListener('resize', medir);
    vista.addEventListener('scroll', medir);
    return () => {
      vista.removeEventListener('resize', medir);
      vista.removeEventListener('scroll', medir);
      raiz.removeProperty('--alto-visible');
      raiz.removeProperty('--arriba-visible');
    };
  }, []);
};

const TemaServicio = ({ children }) => {
  useAltoVisible();
  const tema = useCallback((base) => temaDe(base), []);
  return <ThemeProvider theme={tema}>{children}</ThemeProvider>;
};

export default TemaServicio;
