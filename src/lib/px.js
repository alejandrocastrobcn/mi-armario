// Preact 11 ya no añade "px" a los números de los estilos en línea ({ gap: 12 }).
// Este pequeño enganche lo vuelve a hacer, con la misma lista de propiedades sin unidad que preact/compat.
import { options } from 'preact';

const UNITLESS = /^(-|f[lo].*[^se]$|g.{5,}[^ps]$|z|o[pr]|(W.{5})?[lL]i.*(t|mp)$|an|(bo|s).{4}Im|sca|m.{6}[ds]|ta|c.*[st]$|wido|ini|asp|fill|st)/;

const prev = options.vnode;
options.vnode = (vnode) => {
  const style = typeof vnode.type === 'string' && vnode.props && vnode.props.style;
  if (style && typeof style === 'object') {
    let out = null;
    for (const k in style) {
      const v = style[k];
      if (typeof v === 'number' && v !== 0 && !UNITLESS.test(k)) {
        if (!out) out = { ...style };
        out[k] = v + 'px';
      }
    }
    if (out) vnode.props.style = out;
  }
  if (prev) prev(vnode);
};
