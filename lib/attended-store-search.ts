/**
 * Busca de lojas atendidas para o formulário de visita.
 *
 * Função pura (sem servidor nem rede): a Server Action `searchClients` usa com as
 * lojas da API, e o formulário usa com as lojas guardadas no aparelho quando está
 * sem sinal (FIUFIU-70).
 */
import type { AttendedStore, OpaqueId } from '@/types/promotor';

export type AttendedStoreSearchFilters = {
  clientId: string;
  clientName: string;
  fantasyName: string;
  document: string;
  city: string;
  address: string;
  addressNumber: string;
  neighborhood: string;
  state: string;
};

/** Loja no formato que o formulário de visita usa (mesmo da busca geral de clientes). */
export type VisitClientOption = {
  id: OpaqueId;
  nickname: string;
  client_name: string;
  fantasy_name: string;
  document: string;
  city: string;
  address: string;
  address_number: string | null;
  neighborhood: string;
  state: string;
};

const MAX_RESULTS = 30;

function normalizeDigits(value: string) {
  return value.replace(/\D/g, '');
}

function normalizeTextSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function matchesFilter(value: string | null | undefined, query: string) {
  return normalizeTextSearch(value ?? '').includes(normalizeTextSearch(query.trim()));
}

function matchesAnyFilter(values: Array<string | null | undefined>, query: string) {
  return !query.trim() || values.some((value) => matchesFilter(value, query));
}

/**
 * Filtra as lojas atendidas pelos campos de busca e devolve só as que têm cliente
 * vinculado (sem cliente, a visita não tem estabelecimento para gravar).
 */
export function filterAttendedStoresForVisit(
  stores: AttendedStore[],
  filters: Partial<AttendedStoreSearchFilters>
): VisitClientOption[] {
  const query: AttendedStoreSearchFilters = {
    clientId: filters.clientId ?? '',
    clientName: filters.clientName ?? '',
    fantasyName: filters.fantasyName ?? '',
    document: filters.document ?? '',
    city: filters.city ?? '',
    address: filters.address ?? '',
    addressNumber: filters.addressNumber ?? '',
    neighborhood: filters.neighborhood ?? '',
    state: filters.state ?? '',
  };
  const normalizedDocument = normalizeDigits(query.document);

  return stores
    .filter((store) =>
      [
        matchesAnyFilter(store.clientId === null ? [] : [String(store.clientId)], query.clientId),
        matchesAnyFilter([store.nickname, store.clientName, store.fantasyName], query.clientName),
        matchesAnyFilter([store.clientName, store.fantasyName, store.nickname], query.fantasyName),
        matchesFilter(normalizeDigits(store.document ?? ''), normalizedDocument),
        matchesFilter(store.city, query.city),
        matchesFilter(store.address, query.address),
        matchesFilter(store.addressNumber, query.addressNumber),
        matchesFilter(store.neighborhood, query.neighborhood),
        matchesFilter(store.state, query.state),
      ].every(Boolean)
    )
    .slice(0, MAX_RESULTS)
    .flatMap((store) => (store.clientId === null ? [] : [toVisitClientOption(store, store.clientId)]));
}

export function toVisitClientOption(store: AttendedStore, clientId: OpaqueId): VisitClientOption {
  return {
    id: clientId,
    nickname: store.nickname,
    client_name: store.clientName,
    fantasy_name: store.fantasyName,
    document: store.document,
    city: store.city,
    address: store.address,
    address_number: store.addressNumber,
    neighborhood: store.neighborhood,
    state: store.state,
  };
}
