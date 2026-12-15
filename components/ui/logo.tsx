import { LOGO_PATHS } from '@/components/ui/logo-paths';

/**
 * Logo "fiufiu." da marca. Herda a cor do texto (currentColor) para seguir o tema.
 * Manual MKT-638: não rotacionar, distorcer, aplicar efeitos nem usar só o contorno —
 * por isso a proporção é fixa (defina só a altura ou só a largura).
 */
export function Logo({ className, title = 'Fiu-Fiu' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 218 142" role="img" className={className} preserveAspectRatio="xMidYMid meet">
      <title>{title}</title>
      {/* Lista fixa: o índice é uma chave estável (vários traçados começam igual). */}
      {LOGO_PATHS.map((d, index) => (
        <path key={index} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}
