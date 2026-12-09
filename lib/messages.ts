// Mensagens de interface repetidas em mais de um lugar do app.
// Mensagens usadas em um único ponto ficam junto do código que as exibe.
// Não importe `server-only` aqui: o arquivo é usado também por componentes do cliente.

export const MESSAGES = {
  common: {
    sessionExpired: 'Sessão expirada. Faça login novamente.',
    invalidData: 'Dados inválidos.',
    requiredFields: 'Preencha os campos obrigatórios.',
    notInformed: 'Não informado',
    dateNotDefined: 'Data não definida',
    invalidQuantity: 'Informe uma quantidade válida.',
    invalidVisitDate: 'Informe uma data de visita válida.',
  },
  auth: {
    loginFailed: 'Não foi possível entrar.',
    signupFailed: 'Não foi possível criar a conta.',
    invalidEmail: 'Digite um email válido',
  },
  visit: {
    saveFailed: 'Não foi possível salvar a visita.',
    invalid: 'Visita inválida.',
    draftSaveFailed: 'Não foi possível salvar o rascunho.',
    draftDeleteFailed: 'Não foi possível excluir o rascunho.',
    draftDeleted: 'Rascunho excluído com sucesso.',
    establishmentsSearchFailed: 'Não foi possível buscar os estabelecimentos.',
    storeNotFoundHint: 'Loja não encontrada? Peça ao seu gestor para cadastrar.',
  },
  offline: {
    syncFailed: 'Não foi possível baixar as lojas para usar sem sinal.',
    savedOnDevice: 'Sem sinal: a visita ficou guardada neste aparelho e será enviada quando a conexão voltar.',
    noConnectionKeepEditing:
      'Sem conexão. O que você preencheu continua salvo neste aparelho; tente de novo quando o sinal voltar.',
    noStoresSaved: 'Sem sinal e sem lojas guardadas neste aparelho. Abra o app com internet uma vez para baixar a agenda.',
    generalSearchNeedsConnection: 'A busca geral precisa de internet. Sem sinal, use a busca pela Agenda.',
  },
  agenda: {
    clientsSearchFailed: 'Não foi possível pesquisar os clientes.',
    storeUpdateFailed: 'Não foi possível atualizar a loja atendida.',
    storeDeleteFailed: 'Não foi possível excluir a loja atendida.',
    nicknameRequired: 'O apelido da loja é obrigatório.',
    clientAlreadyLinked: 'O cliente escolhido já está vinculado a outra loja atendida.',
    serviceUnavailable: 'O serviço de lojas atendidas está indisponível. Tente novamente mais tarde.',
  },
  vehicleCheck: {
    saveFailed: 'Não foi possível salvar a quilometragem.',
    skipFailed: 'Não foi possível registrar o pulo da quilometragem.',
    promoterNotIdentified: 'Promotor não identificado para registrar a quilometragem.',
    captureFailed: 'Não foi possível capturar a foto.',
  },
  commercial: {
    saveFailed: 'Não foi possível salvar o formulário do comercial.',
    updateFailed: 'Não foi possível atualizar o cliente do comercial.',
    clientRequired: 'Informe o cliente.',
    fantasyRequired: 'Informe a fantasia.',
    phoneRequired: 'Informe o telefone.',
    invalidEmail: 'Informe um email válido.',
    addressRequired: 'Informe o endereço.',
    valueRequired: 'Informe o valor.',
    invalidValue: 'Informe um valor válido.',
    salesQuantityRequired: 'Informe a quantidade de vendas.',
    integerRequired: 'Informe um número inteiro.',
    visitDateRequired: 'Informe pelo menos uma data de visita.',
  },
} as const;
