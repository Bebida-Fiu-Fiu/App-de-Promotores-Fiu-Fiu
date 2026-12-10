'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { logout } from '@/lib/actions';

/** Sai do app e recarrega no login (limpa o que a navegação guardou em memória). */
export function LogoutButton({ fullWidth }: { fullWidth?: boolean }) {
  const [leaving, setLeaving] = useState(false);

  return (
    <Button
      variant="secondary"
      fullWidth={fullWidth}
      icon={<LogOut aria-hidden size={18} />}
      loading={leaving}
      loadingText="Saindo..."
      onClick={async () => {
        setLeaving(true);
        await logout();
        window.location.assign('/login');
      }}
    >
      Sair
    </Button>
  );
}
