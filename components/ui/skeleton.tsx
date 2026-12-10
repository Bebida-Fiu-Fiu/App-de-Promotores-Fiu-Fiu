import { cn } from '@/components/ui/cn';

/** Bloco de carregamento (decorativo). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-xl bg-surface-muted', className)} />;
}
