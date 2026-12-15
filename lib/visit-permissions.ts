/**
 * Só rascunhos podem ser abertos no formulário de novo: visita concluída (enviada)
 * não é editada pelo app, nem pelo botão nem pelo endereço /visitas/[id]/editar.
 * `canEdit` vem da API (dono da visita etc.); aqui só se soma a regra do rascunho.
 */
export function canContinueVisit(visit: { canEdit: boolean; isDraft: boolean }) {
  return visit.canEdit && visit.isDraft;
}
