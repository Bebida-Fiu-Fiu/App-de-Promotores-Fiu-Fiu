import { cn } from '@/components/ui/cn';

/** Nome do usuário truncado; o nome completo fica no title. Sem nome, não renderiza nada. */
export function UserName({ name, className }: { name: string | null; className?: string }) {
  const trimmed = name?.trim();
  if (!trimmed) return null;

  return (
    <span data-user-name title={trimmed} className={cn('block min-w-0 truncate', className)}>
      {trimmed}
    </span>
  );
}
