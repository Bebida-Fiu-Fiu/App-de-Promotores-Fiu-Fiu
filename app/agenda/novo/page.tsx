import { redirect } from 'next/navigation';

// FIUFIU-68: lojas são cadastradas só no app interno, por perfis de gestão.
// A rota continua existindo para que links e atalhos antigos levem à agenda em vez de um 404.
export default function NewAgendaClientPage() {
  redirect('/agenda');
}
