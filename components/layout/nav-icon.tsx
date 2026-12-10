import { BriefcaseBusiness, CalendarDays, CloudUpload, House, Plus } from 'lucide-react';

import type { NavItem } from '@/lib/navigation';

const ICONS = {
  home: House,
  calendar: CalendarDays,
  plus: Plus,
  'cloud-upload': CloudUpload,
  briefcase: BriefcaseBusiness,
} satisfies Record<NavItem['icon'], unknown>;

export function NavIcon({ icon, size = 22 }: { icon: NavItem['icon']; size?: number }) {
  const Icon = ICONS[icon];
  return <Icon aria-hidden size={size} strokeWidth={2.2} />;
}
