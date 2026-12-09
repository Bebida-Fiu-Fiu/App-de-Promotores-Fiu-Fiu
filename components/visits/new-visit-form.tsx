'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, CalendarDays, ImageIcon, Search, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { DeleteDraftButton } from '@/components/visits/delete-draft-button';
import { useUnsavedChangesWarning } from '@/components/visits/use-unsaved-changes-warning';
import { VisitRecoveryBanner } from '@/components/visits/visit-recovery-banner';
import { formatVisitCopyText } from '@/lib/visit-copy';
import { VisitSuccessDialog } from '@/components/visits/visit-success-dialog';
import { getSessionHomePath, searchClients } from '@/lib/actions';
import { isBrowserOffline, searchStoresOnDevice, submitNewVisit } from '@/lib/offline/offline-client';
import { submitVisit } from '@/lib/offline/visit-sender';
import { UNSAVED_VISIT_CHANGES_MESSAGE } from '@/lib/unsaved-changes';
import {
  createDebouncedTask,
  createVisitFormStorage,
  getVisitFormStorageKey,
  type DebouncedTask,
  type StoredVisitFormSnapshot,
  type VisitFormStorage,
} from '@/lib/visit-form-storage';
import type { OpaqueId, PromotorVisitProduct } from '@/types/promotor';
import { MESSAGES } from '@/lib/messages';

const PRODUCT_OPTIONS = [
  'Cajazinha',
  'Abacaxi Cortelã',
  'Tangerina com Acerola',
  'Pomar',
  'Pitaya com Melancia',
  'ICE Cajalemon',
  'ICE Chicletin',
  'ICE Limonada Rosa',
  'ICE Três Limões',
  'ICE Maracujá e Morango',
  'Licor Suspiro',
  'Licor Churros',
  'Licor Banoffe',
  'Licor Brigadeiro',
  'Licor Tortinha de Limão',
  'Licor Paçoca',
] as const;

const INDEFINITE_EXPIRATION_LABEL = 'indefinido';
const LOCAL_AUTOSAVE_DELAY_MS = 800;

const INDEFINITE_EXPIRATION_PRODUCTS = new Set(
  [
    'Cajazinha',
    'Abacaxi Cortelã',
    'Tangerina com Acerola',
    'Pomar',
    'Pitaya com Melancia',
  ].map((productName) => productName.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
);

function getProductUnit(productName: string): 'unidade' | 'pack' {
  return productName.trim().toUpperCase().startsWith('ICE') ? 'pack' : 'unidade';
}

function normalizeProductName(productName: string) {
  return productName.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function isIndefiniteExpirationValue(value: string) {
  return value.trim().toLowerCase() === INDEFINITE_EXPIRATION_LABEL;
}

function shouldUseIndefiniteExpiration(productName: string, quantity: number) {
  if (quantity === 0 && productName.trim()) {
    return true;
  }

  return INDEFINITE_EXPIRATION_PRODUCTS.has(normalizeProductName(productName));
}

const visitProductSchema = z.object({
  name: z.string().trim(),
  quantity: z.preprocess((value) => {
    if (value === '' || value === null || value === undefined) {
      return 0;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }, z.number().min(0, MESSAGES.common.invalidQuantity)),
  unit: z.enum(['unidade', 'pack', 'caixa']),
  expirationDate: z.string(),
});

const visitFormSchema = z.object({
  establishmentId: z.preprocess((value) => {
    if (value === '' || value === null || value === undefined) {
      return null;
    }

    if (typeof value === 'string') {
      return value;
    }

    return value;
  }, z.union([z.number().int().nonnegative(), z.string().min(1)]).nullable()),
  establishmentLabel: z.string().trim(),
  visitDate: z.string(),
  observation: z.string().trim().max(1000, 'A observação deve ter no máximo 1000 caracteres.'),
  products: z.array(visitProductSchema),
});

type VisitFormInput = z.input<typeof visitFormSchema>;
type VisitFormValues = z.output<typeof visitFormSchema>;

type ClientSearchFilters = {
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

type ClientSearchResult = {
  id: OpaqueId;
  nickname?: string;
  client_name: string;
  fantasy_name: string;
  document: string;
  city: string;
  address: string;
  address_number: string | null;
  neighborhood: string;
  state: string;
};

type InitialClientData = ClientSearchResult;

type NewVisitFormProps = {
  visitId?: number;
  isDraft?: boolean;
  userFullName: string | null;
  initialData?: Partial<VisitFormValues>;
  /**
   * Fotos que uma visita antiga já tem (FIUFIU-69: visitas novas não levam foto).
   * Só para avisar que elas continuam salvas; o formulário não envia nem altera fotos.
   */
  existingPhotoCount?: number;
  initialClient?: InitialClientData | null;
  /** Identifica o usuario no aparelho (e-mail), para separar as copias locais de cada um. */
  localDraftOwner?: string | null;
};

type LocalVisitSnapshot = StoredVisitFormSnapshot<VisitFormInput, ClientSearchResult>;

type LocalRecoveryState = 'checking' | 'prompt' | 'ready';

function formatDateInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);

  if (digits.length <= 2) {
    return digits;
  }

  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }

  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function getTodayDisplayDate() {
  const today = new Date();
  const day = String(today.getDate()).padStart(2, '0');
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const year = today.getFullYear();

  return `${day}/${month}/${year}`;
}

function parseDisplayDate(value: string) {
  const trimmedValue = value.trim();

  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(trimmedValue)) {
    return null;
  }

  const [day, month, year] = trimmedValue.split('/').map(Number);

  if (!day || !month || !year) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function isValidDisplayDate(value: string) {
  return parseDisplayDate(value) !== null;
}

function displayDateToIso(value: string) {
  const parsedDate = parseDisplayDate(value);

  if (!parsedDate) {
    return null;
  }

  const day = String(parsedDate.getDate()).padStart(2, '0');
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
  const year = parsedDate.getFullYear();

  return `${year}-${month}-${day}`;
}

function isoDateToDisplay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return '';
  }

  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

function addMonths(date: Date, months: number) {
  return new Date(date.getFullYear(), date.getMonth() + months, date.getDate());
}

function isExpirationWithinVisitWindow(visitDate: string, expirationDate: string) {
  const parsedVisitDate = parseDisplayDate(visitDate);
  const parsedExpirationDate = parseDisplayDate(expirationDate);

  if (!parsedVisitDate || !parsedExpirationDate) {
    return false;
  }

  const maxExpirationDate = addMonths(parsedVisitDate, 18);

  return parsedExpirationDate.getTime() <= maxExpirationDate.getTime();
}

function buildEstablishmentLabel(client: ClientSearchResult) {
  return client.nickname || client.fantasy_name || client.client_name;
}

function buildClientSubtitle(client: ClientSearchResult) {
  return [
    client.address,
    client.address_number,
    client.neighborhood,
    client.city,
    client.state,
  ]
    .filter(Boolean)
    .join(', ');
}

function buildClientSecondaryLabel(client: ClientSearchResult) {
  return client.fantasy_name?.trim() || client.client_name;
}

function isBlankProduct(product: VisitFormValues['products'][number]) {
  return (
    !product.name.trim() &&
    Number(product.quantity || 0) === 0 &&
    product.unit === 'unidade' &&
    !product.expirationDate
  );
}

function isCompleteProduct(product: VisitFormValues['products'][number]) {
  return Boolean(
    product.name.trim() &&
    Number.isFinite(product.quantity) &&
    product.quantity >= 0 &&
    product.unit &&
    (isIndefiniteExpirationValue(product.expirationDate) || isValidDisplayDate(product.expirationDate))
  );
}

function getFriendlyApiMessage(error: string | null | undefined) {
  if (!error) {
    return 'Não foi possível salvar a visita. Tente novamente.';
  }

  // Sem acentos, para reconhecer tanto "sessão" quanto "sessao" vindos da API.
  const normalizedError = error.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  if (normalizedError.includes('unauthorized') || normalizedError.includes('sessao')) {
    return 'Sua sessão expirou. Entre novamente para continuar.';
  }

  if (normalizedError.includes('establishment')) {
    return 'Selecione um estabelecimento válido antes de continuar.';
  }

  if (normalizedError.includes('visitdate') || normalizedError.includes('data')) {
    return 'Revise a data da visita e tente novamente.';
  }

  if (normalizedError.includes('product')) {
    return 'Revise os produtos informados e tente novamente.';
  }

  return error;
}

function formatDeviceSyncDate(timestamp: number) {
  return new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type SubmitOutcome =
  | { kind: 'sent'; visitId: number | null }
  | { kind: 'queued' }
  | { kind: 'failed'; message: string; shouldRedirectToLogin?: boolean };

/**
 * Loja vinda da URL (`/visitas/nova?clientId=...&clientName=...`). O servidor já
 * preenche com isso; aqui serve para a tela aberta do cache, sem sinal (FIUFIU-70).
 */
function readClientFromUrl(): ClientSearchResult | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const params = new URLSearchParams(window.location.search);
  const clientId = params.get('clientId');
  const clientName = params.get('clientName');

  if (!clientId || !clientName) {
    return null;
  }

  return {
    id: clientId,
    nickname: params.get('nickname') ?? '',
    client_name: clientName,
    fantasy_name: params.get('fantasyName') ?? '',
    document: params.get('document') ?? '',
    city: params.get('city') ?? '',
    address: params.get('address') ?? '',
    address_number: params.get('addressNumber'),
    neighborhood: params.get('neighborhood') ?? '',
    state: params.get('state') ?? '',
  };
}

export function NewVisitForm({
  visitId,
  isDraft = false,
  userFullName,
  initialData,
  existingPhotoCount = 0,
  initialClient = null,
  localDraftOwner = null,
}: NewVisitFormProps) {
  const router = useRouter();
  const visitDatePickerRef = useRef<HTMLInputElement | null>(null);
  const [homePath, setHomePath] = useState('/promotor');
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitMode, setSubmitMode] = useState<'draft' | 'final' | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [savedOnDevice, setSavedOnDevice] = useState(false);
  const [visitConfirmationText, setVisitConfirmationText] = useState('');
  const [searchFilters, setSearchFilters] = useState<ClientSearchFilters>({
    clientId: '',
    clientName: '',
    fantasyName: '',
    document: '',
    city: '',
    address: '',
    addressNumber: '',
    neighborhood: '',
    state: '',
  });
  const [searchResults, setSearchResults] = useState<ClientSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [clientSearchMode, setClientSearchMode] = useState<'agenda' | 'general'>('agenda');
  const [showAdvancedAgendaSearch, setShowAdvancedAgendaSearch] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientSearchResult | null>(initialClient);

  const defaultValues = useMemo<VisitFormInput>(() => ({
    establishmentId: initialData?.establishmentId ?? initialClient?.id ?? null,
    establishmentLabel:
      initialData?.establishmentLabel ??
      (initialClient ? buildEstablishmentLabel(initialClient) : ''),
    visitDate: initialData?.visitDate ?? getTodayDisplayDate(),
    observation: initialData?.observation ?? '',
    products: initialData?.products ?? [],
  }), [initialClient, initialData]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    subscribe,
    formState: { errors, isSubmitting },
  } = useForm<VisitFormInput, unknown, VisitFormValues>({
    resolver: zodResolver(visitFormSchema),
    defaultValues,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'products',
  });

  const watchedEstablishment = useWatch({
    control,
    name: 'establishmentLabel',
  });
  const watchedProducts = useWatch({
    control,
    name: 'products',
  });
  const watchedVisitDate = useWatch({
    control,
    name: 'visitDate',
  });
  const watchedEstablishmentId = useWatch({
    control,
    name: 'establishmentId',
  });

  useEffect(() => {
    let isMounted = true;

    void getSessionHomePath()
      .then((path) => {
        if (isMounted && path) {
          setHomePath(path);
        }
      })
      // Sem sinal a Server Action falha: fica o caminho padrão do promotor.
      .catch(() => undefined);

    return () => {
      isMounted = false;
    };
  }, []);

  // --- Copia local do formulario (IndexedDB) ---------------------------------
  const localCopyKey = getVisitFormStorageKey(localDraftOwner, visitId);
  const localCopyStorageRef = useRef<VisitFormStorage | null>(null);
  const localAutosaveRef = useRef<DebouncedTask | null>(null);
  const selectedClientRef = useRef<ClientSearchResult | null>(selectedClient);
  const [localRecoveryState, setLocalRecoveryState] = useState<LocalRecoveryState>('checking');
  const [localSnapshot, setLocalSnapshot] = useState<LocalVisitSnapshot | null>(null);
  const [isResolvingLocalSnapshot, setIsResolvingLocalSnapshot] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [localChangeVersion, setLocalChangeVersion] = useState(0);
  // Ajustes que o proprio formulario faz ao montar (ex.: validade "indefinido") nao sao
  // alteracoes do promotor; so contamos mudancas depois de checar a copia local.
  const isTrackingChangesRef = useRef(false);

  useUnsavedChangesWarning(hasUnsavedChanges, UNSAVED_VISIT_CHANGES_MESSAGE);

  useEffect(() => {
    selectedClientRef.current = selectedClient;
  }, [selectedClient]);

  useEffect(() => {
    // `name` so vem preenchido em mudancas de campo (digitacao, setValue, append/remove);
    // um `reset` (restaurar copia ou limpar apos envio) nao conta como alteracao.
    return subscribe({
      formState: { values: true },
      callback: ({ name }) => {
        if (name && isTrackingChangesRef.current) {
          setHasUnsavedChanges(true);
          setLocalChangeVersion((current) => current + 1);
        }
      },
    });
  }, [subscribe]);

  useEffect(() => {
    const storage = createVisitFormStorage();
    const autosave = createDebouncedTask(async () => {
      try {
        await storage.save<VisitFormInput, ClientSearchResult>(localCopyKey, {
          values: getValues(),
          selectedClient: selectedClientRef.current,
        });
      } catch (error) {
        console.warn('Não foi possível salvar a visita neste aparelho.', error);
      }
    }, LOCAL_AUTOSAVE_DELAY_MS);
    let isActive = true;

    localCopyStorageRef.current = storage;
    localAutosaveRef.current = autosave;

    storage
      .load<VisitFormInput, ClientSearchResult>(localCopyKey)
      .catch((error) => {
        console.warn('Não foi possível ler a visita salva neste aparelho.', error);
        return null;
      })
      .then((snapshot) => {
        if (!isActive) {
          return;
        }

        // Tela aberta do cache, sem sinal (FIUFIU-70): o servidor não viu a loja que
        // veio na URL. Aplica antes de contar alterações: não é edição do promotor.
        const clientFromUrl = !snapshot && !getValues('establishmentId') ? readClientFromUrl() : null;

        if (clientFromUrl) {
          setSelectedClient(clientFromUrl);
          setValue('establishmentId', clientFromUrl.id);
          setValue('establishmentLabel', buildEstablishmentLabel(clientFromUrl));
        }

        isTrackingChangesRef.current = true;
        setLocalSnapshot(snapshot);
        setLocalRecoveryState(snapshot ? 'prompt' : 'ready');
      });

    // Fechar a aba ou trocar de app no celular: grava ja o que estiver pendente.
    const flushPendingSave = () => {
      if (document.visibilityState === 'hidden') {
        void autosave.flush();
      }
    };
    const handlePageHide = () => {
      void autosave.flush();
    };

    document.addEventListener('visibilitychange', flushPendingSave);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      isActive = false;
      isTrackingChangesRef.current = false;
      document.removeEventListener('visibilitychange', flushPendingSave);
      window.removeEventListener('pagehide', handlePageHide);
      void autosave.flush();
      localAutosaveRef.current = null;
    };
  }, [getValues, localCopyKey, setValue]);

  useEffect(() => {
    // Enquanto a pergunta "continuar ou descartar" estiver aberta, nao sobrescreve a copia antiga.
    if (localRecoveryState !== 'ready' || !hasUnsavedChanges || localChangeVersion === 0) {
      return;
    }

    localAutosaveRef.current?.schedule();
  }, [hasUnsavedChanges, localChangeVersion, localRecoveryState]);

  const discardLocalCopy = async () => {
    localAutosaveRef.current?.cancel();
    setHasUnsavedChanges(false);

    try {
      await localCopyStorageRef.current?.clear(localCopyKey);
    } catch (error) {
      console.warn('Não foi possível limpar a visita salva neste aparelho.', error);
    }
  };

  const handleRestoreLocalSnapshot = () => {
    if (!localSnapshot) {
      setLocalRecoveryState('ready');
      return;
    }

    reset(localSnapshot.values);
    setSelectedClient(localSnapshot.selectedClient);
    setLocalSnapshot(null);
    setLocalRecoveryState('ready');
    // O conteudo restaurado ainda nao foi enviado ao servidor.
    setHasUnsavedChanges(true);
  };

  const handleDiscardLocalSnapshot = async () => {
    setIsResolvingLocalSnapshot(true);
    localAutosaveRef.current?.cancel();

    try {
      await localCopyStorageRef.current?.clear(localCopyKey);
    } catch (error) {
      console.warn('Não foi possível descartar a visita salva neste aparelho.', error);
    }

    setIsResolvingLocalSnapshot(false);
    setLocalSnapshot(null);
    setLocalRecoveryState('ready');
  };
  // ---------------------------------------------------------------------------

  useEffect(() => {
    watchedProducts?.forEach((product, index) => {
      if (!product) {
        return;
      }

      const shouldUseIndefinite = shouldUseIndefiniteExpiration(
        product.name ?? '',
        Number(product.quantity ?? 0)
      );
      const currentExpiration = product.expirationDate ?? '';

      if (shouldUseIndefinite && currentExpiration !== INDEFINITE_EXPIRATION_LABEL) {
        setValue(`products.${index}.expirationDate`, INDEFINITE_EXPIRATION_LABEL, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      if (
        !shouldUseIndefinite &&
        isIndefiniteExpirationValue(currentExpiration)
      ) {
        setValue(`products.${index}.expirationDate`, '', {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    });
  }, [setValue, watchedProducts]);

  const handleFilterChange = (field: keyof ClientSearchFilters, value: string) => {
    setSearchFilters((current) => ({
      ...current,
      [field]: value,
    }));
    setSearchError(null);
    setFormError(null);
  };

  const handleSearchModeChange = (mode: 'agenda' | 'general') => {
    setClientSearchMode(mode);
    setShowAdvancedAgendaSearch(false);
    setSearchError(null);
    setSearchResults([]);
  };

  /** Sem sinal (FIUFIU-70): busca nas lojas da agenda guardadas no aparelho. */
  const searchOnDevice = async (): Promise<{ success: boolean; error?: string; clients: ClientSearchResult[] }> => {
    if (clientSearchMode !== 'agenda') {
      return { success: false, error: MESSAGES.offline.generalSearchNeedsConnection, clients: [] };
    }

    try {
      const found = await searchStoresOnDevice(localDraftOwner ?? '', searchFilters);

      if (!found) {
        return { success: false, error: MESSAGES.offline.noStoresSaved, clients: [] };
      }

      setSearchNotice(`Sem sinal: lojas guardadas neste aparelho (atualizadas em ${formatDeviceSyncDate(found.syncedAt)}).`);
      return { success: true, clients: found.clients };
    } catch (error) {
      console.warn('Não foi possível ler as lojas guardadas no aparelho.', error);
      return { success: false, error: MESSAGES.offline.noStoresSaved, clients: [] };
    }
  };

  const handleSearchClients = async () => {
    setSearchError(null);
    setSearchNotice(null);
    setIsSearching(true);

    let result: { success: boolean; error?: string; clients: ClientSearchResult[] };

    if (isBrowserOffline()) {
      result = await searchOnDevice();
    } else {
      try {
        result = await searchClients(searchFilters, clientSearchMode);
      } catch {
        // A Server Action falhou por falta de rede: usa o que está no aparelho.
        result = await searchOnDevice();
      }
    }

    startTransition(() => {
      setIsSearching(false);

      if (!result.success) {
        setSearchResults([]);
        setSearchError(result.error ?? MESSAGES.visit.establishmentsSearchFailed);
        return;
      }

      setSearchResults(result.clients);

      if (result.clients.length === 0) {
        setSearchError(
          clientSearchMode === 'agenda'
            ? 'Nenhuma loja atendida com cliente vinculado encontrada. Lojas sem cliente vinculado ainda não podem ser usadas para registrar uma visita.'
            : 'Nenhum estabelecimento encontrado na busca geral com esses filtros.'
        );
      }
    });
  };

  const handleSelectClient = (client: ClientSearchResult) => {
    setSelectedClient(client);
    setValue('establishmentId', client.id, { shouldDirty: true, shouldValidate: true });
    setValue('establishmentLabel', buildEstablishmentLabel(client), {
      shouldDirty: true,
      shouldValidate: true,
    });
    setSearchError(null);
    setFormError(null);
  };

  const clearSelectedClient = () => {
    setSelectedClient(null);
    setValue('establishmentId', null, { shouldDirty: true, shouldValidate: true });
    setValue('establishmentLabel', '', { shouldDirty: true, shouldValidate: true });
    setFormError(null);
  };

  const validateBeforeSubmit = (values: VisitFormValues, mode: 'draft' | 'final') => {
    if (mode === 'final' && !values.establishmentId) {
      return 'Selecione um estabelecimento antes de enviar a visita.';
    }

    if (mode === 'final' && !values.visitDate) {
      return 'Selecione a data da visita.';
    }

    if (mode === 'final' && !isValidDisplayDate(values.visitDate)) {
      return 'Informe uma data da visita válida no formato dd/mm/aaaa.';
    }

    const firstPartialProduct = values.products.findIndex(
      (product) => !isBlankProduct(product) && !isCompleteProduct(product)
    );

    if (mode === 'final' && firstPartialProduct >= 0) {
      return `Complete os dados do produto ${firstPartialProduct + 1} antes de enviar a visita.`;
    }

    const invalidExpirationProduct = values.products.findIndex(
      (product) =>
        !isBlankProduct(product) &&
        isCompleteProduct(product) &&
        !isIndefiniteExpirationValue(product.expirationDate) &&
        !isExpirationWithinVisitWindow(values.visitDate, product.expirationDate)
    );

    if (invalidExpirationProduct >= 0) {
      return `A validade do produto ${invalidExpirationProduct + 1} não pode passar de 18 meses após a data da visita.`;
    }

    return null;
  };

  const onSubmit = async (values: VisitFormValues, mode: 'draft' | 'final') => {
    setFormError(null);
    setSuccessMessage(null);

    const validationMessage = validateBeforeSubmit(values, mode);

    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    const visitDateIso = values.visitDate ? displayDateToIso(values.visitDate) : null;
    const normalizedProducts = values.products
      .filter((product) => isCompleteProduct(product))
      .map((product) => ({
        ...product,
        expirationDate: isIndefiniteExpirationValue(product.expirationDate)
          ? INDEFINITE_EXPIRATION_LABEL
          : (displayDateToIso(product.expirationDate) ?? product.expirationDate),
      })) as PromotorVisitProduct[];
    const observation = values.observation.trim() || null;
    const payload = {
      establishment: values.establishmentId,
      visitDate: visitDateIso,
      products: normalizedProducts,
      observation,
    };

    const sendVisit = async (): Promise<SubmitOutcome> => {
      // Visita nova e final: passa pela fila do aparelho, funciona sem sinal (FIUFIU-70).
      if (!visitId && mode === 'final') {
        const outcome = await submitNewVisit({
          owner: localDraftOwner ?? '',
          establishmentLabel: values.establishmentLabel,
          payload,
        });

        if (outcome.outcome === 'sent') return { kind: 'sent', visitId: outcome.visitId };
        if (outcome.outcome === 'queued') return { kind: 'queued' };
        return {
          kind: 'failed',
          message: outcome.message,
          shouldRedirectToLogin: outcome.outcome === 'unauthorized',
        };
      }

      // Rascunho e edição continuam só com sinal; sem ele, a cópia local guarda tudo.
      const result = await submitVisit({ ...payload, isDraft: mode === 'draft' }, visitId);

      if (result.kind === 'sent') return { kind: 'sent', visitId: result.visitId };
      if (result.kind === 'retry') return { kind: 'failed', message: MESSAGES.offline.noConnectionKeepEditing };
      return { kind: 'failed', message: result.message, shouldRedirectToLogin: result.kind === 'unauthorized' };
    };

    try {
      const result = await sendVisit();

      if (result.kind === 'failed') {
        setFormError(
          result.message === MESSAGES.offline.noConnectionKeepEditing
            ? result.message
            : getFriendlyApiMessage(result.message)
        );

        if (result.shouldRedirectToLogin) {
          router.replace('/login');
        }

        return;
      }

      // Enviado ao servidor (ou guardado na fila do aparelho): a copia local nao e mais necessaria.
      await discardLocalCopy();

      if (result.kind === 'queued') {
        setVisitConfirmationText(
          formatVisitCopyText({
            visitDate: values.visitDate,
            userFullName,
            establishment: values.establishmentLabel,
            establishmentId: values.establishmentId,
            products: values.products.filter((product) => isCompleteProduct(product)),
          })
        );
        setSavedOnDevice(true);
        setShowSuccessDialog(true);
        return;
      }

      const successCopy =
        mode === 'draft' ? 'Rascunho salvo com sucesso.' : 'Visita salva com sucesso.';
      setSuccessMessage(successCopy);

      const nextVisitId = result.visitId ?? visitId;

      if (!nextVisitId && mode === 'final') {
        reset({
          establishmentId: null,
          establishmentLabel: '',
          visitDate: getTodayDisplayDate(),
          observation: '',
          products: [],
        });
        setSelectedClient(null);
        return;
      }

      if (mode === 'final' && nextVisitId) {
        const confirmationText = formatVisitCopyText({
          visitDate: values.visitDate,
          userFullName,
          establishment: values.establishmentLabel,
          establishmentId: values.establishmentId,
          products: values.products.filter((product) => isCompleteProduct(product)),
        });
        setVisitConfirmationText(confirmationText);
        setShowSuccessDialog(true);
        return;
      }

      if (nextVisitId && mode === 'draft') {
        router.push(`/visitas/${nextVisitId}`);
        router.refresh();
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : null;
      if (
        error &&
        typeof error === 'object' &&
        'shouldRedirectToLogin' in error &&
        (error as { shouldRedirectToLogin?: boolean }).shouldRedirectToLogin
      ) {
        router.replace('/login');
      }
      setFormError(getFriendlyApiMessage(errorMessage));
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-12 pt-8">
      <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6 shadow-2xl shadow-black/20 backdrop-blur md:p-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#7fe7c5]">
            {visitId ? 'Editar visita' : 'Nova visita'}
          </p>
          <h1 className="mt-3 text-3xl font-black text-white">
            {isDraft ? 'Continuar rascunho' : visitId ? 'Atualizar visita' : 'Registrar visita'}
          </h1>
          <p className="mt-3 text-sm leading-6 text-white/72">
            Preencha os dados abaixo para salvar a visita do promotor como rascunho ou envio final.
          </p>
        </div>

        {localRecoveryState === 'prompt' && localSnapshot && (
          <VisitRecoveryBanner
            savedAt={localSnapshot.savedAt}
            isBusy={isResolvingLocalSnapshot}
            onRestore={handleRestoreLocalSnapshot}
            onDiscard={() => {
              void handleDiscardLocalSnapshot();
            }}
          />
        )}

        <form
          onSubmit={(event) => {
            void handleSubmit((values) => onSubmit(values, submitMode ?? 'final'))(event);
          }}
          className="mt-8 space-y-6"
        >
          {successMessage && (
            <div className="rounded-2xl border border-emerald-300/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              {successMessage}
            </div>
          )}

          <div className="rounded-2xl border border-white/20 bg-[#3b5160] px-3 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div className="flex items-center gap-2 text-white">
              <Building2 size={16} className="text-white/85" />
              <h2 className="text-sm font-semibold">Buscar estabelecimento</h2>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold text-white/90">Modo de pesquisa</p>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSearchModeChange('agenda')}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    clientSearchMode === 'agenda'
                      ? 'border-[#00c48c] bg-[#00c48c] text-white'
                      : 'border-white/25 bg-[#566977] text-white/85 hover:bg-[#617583]'
                  }`}
                >
                  Agenda
                </button>
                <button
                  type="button"
                  onClick={() => handleSearchModeChange('general')}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    clientSearchMode === 'general'
                      ? 'border-[#00c48c] bg-[#00c48c] text-white'
                      : 'border-white/25 bg-[#566977] text-white/85 hover:bg-[#617583]'
                  }`}
                >
                  Geral
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-semibold text-white">ID do cliente</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={searchFilters.clientId}
                  onChange={(event) => handleFilterChange('clientId', event.target.value)}
                  className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                  placeholder="Ex.: 123"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-white">
                  {clientSearchMode === 'agenda' ? 'Apelido' : 'Nome'}
                </label>
                <input
                  type="text"
                  value={searchFilters.clientName}
                  onChange={(event) => handleFilterChange('clientName', event.target.value)}
                  className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                  placeholder={clientSearchMode === 'agenda' ? 'Apelido salvo na agenda' : 'Razão social'}
                />
              </div>

              {clientSearchMode === 'agenda' && (
                <button
                  type="button"
                  onClick={() => setShowAdvancedAgendaSearch((current) => !current)}
                  className="flex h-11 w-full items-center justify-center rounded-lg border border-white/25 bg-[#4f6371] px-4 text-sm font-semibold text-white transition hover:bg-[#5a6e7c]"
                >
                  {showAdvancedAgendaSearch ? 'Ocultar mais informações' : 'Pesquisar com mais informações'}
                </button>
              )}

              {(clientSearchMode === 'general' || showAdvancedAgendaSearch) && (
                <>
                  <div>
                    <label className="text-sm font-semibold text-white">Nome fantasia</label>
                    <input
                      type="text"
                      value={searchFilters.fantasyName}
                      onChange={(event) => handleFilterChange('fantasyName', event.target.value)}
                      className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                      placeholder="Nome fantasia"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-semibold text-white">Documento</label>
                      <input
                        type="text"
                        value={searchFilters.document}
                        onChange={(event) => handleFilterChange('document', event.target.value)}
                        className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                        placeholder="CPF/CNPJ"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-white">Cidade</label>
                      <input
                        type="text"
                        value={searchFilters.city}
                        onChange={(event) => handleFilterChange('city', event.target.value)}
                        className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                        placeholder="Cidade"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-white">Endereço</label>
                    <input
                      type="text"
                      value={searchFilters.address}
                      onChange={(event) => handleFilterChange('address', event.target.value)}
                      className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                      placeholder="Rua, avenida..."
                    />
                  </div>

                  <div className="grid grid-cols-[1fr_1fr_0.8fr] gap-3">
                    <div>
                      <label className="text-sm font-semibold text-white">Número</label>
                      <input
                        type="text"
                        value={searchFilters.addressNumber}
                        onChange={(event) => handleFilterChange('addressNumber', event.target.value)}
                        className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                        placeholder="Número"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-white">Bairro</label>
                      <input
                        type="text"
                        value={searchFilters.neighborhood}
                        onChange={(event) => handleFilterChange('neighborhood', event.target.value)}
                        className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                        placeholder="Bairro"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-white">Estado</label>
                      <input
                        type="text"
                        maxLength={2}
                        value={searchFilters.state}
                        onChange={(event) => handleFilterChange('state', event.target.value.toUpperCase())}
                        className="mt-2 block h-11 w-full rounded-lg border border-transparent bg-[#738390] px-4 text-base text-white placeholder:text-white/60 uppercase outline-none transition focus:border-[#00c48c] focus:ring-2 focus:ring-[#00c48c]/20"
                        placeholder="UF"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleSearchClients}
              disabled={isSearching}
              className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#738390] px-5 text-sm font-semibold text-white transition hover:bg-[#80919e] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <Search size={16} />
              {isSearching ? 'Buscando...' : 'Buscar estabelecimento'}
            </button>

            <p className="mt-2 text-xs text-white/65">{MESSAGES.visit.storeNotFoundHint}</p>

            {(selectedClient || watchedEstablishment) && (
              <div className="mt-4 rounded-2xl border border-[#009c6c]/35 bg-[#009c6c]/10 p-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-[#009c6c]/20 p-2 text-[#c8ffe7]">
                    <Building2 size={18} />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-white">
                      {selectedClient ? buildEstablishmentLabel(selectedClient) : watchedEstablishment}
                    </p>
                    {selectedClient && (
                      <>
                        <p className="mt-1 text-sm text-white/75">{buildClientSecondaryLabel(selectedClient)}</p>
                        <p className="mt-1 text-xs text-white/65">{buildClientSubtitle(selectedClient)}</p>
                        <p className="mt-1 text-xs text-white/65">Documento: {selectedClient.document}</p>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedClient}
                  className="mt-3 text-xs font-semibold text-white underline underline-offset-2"
                >
                  Limpar seleção
                </button>
              </div>
            )}

            {searchNotice && <p className="mt-4 text-xs text-amber-100">{searchNotice}</p>}
            {searchError && <p className="mt-4 text-sm text-red-200">{searchError}</p>}

            {searchResults.length > 0 && (
              <div className="mt-4 max-h-72 space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-black/10 p-2">
                {searchResults.map((client) => (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => handleSelectClient(client)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                      selectedClient?.id === client.id
                        ? 'border-[#009c6c] bg-[#009c6c]/15'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <p className="font-semibold text-white">{buildEstablishmentLabel(client)}</p>
                    <p className="mt-1 text-sm text-white/75">{buildClientSecondaryLabel(client)}</p>
                    <p className="mt-1 text-xs text-white/65">{buildClientSubtitle(client)}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="visitDate" className="text-sm font-semibold text-white">
                Data da visita
              </label>
              <div className="relative">
                <input
                  id="visitDate"
                  type="text"
                  inputMode="numeric"
                  placeholder="dd/mm/aaaa"
                  className="mt-2 block w-full rounded-2xl border border-white/12 bg-white px-4 py-3 pr-12 text-gray-900 shadow-sm outline-none transition focus:border-[#009c6c] focus:ring-4 focus:ring-[#009c6c]/15"
                  {...register('visitDate', {
                    onChange: (event) => {
                      setValue('visitDate', formatDateInput(event.target.value), {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    },
                  })}
                />
                <button
                  type="button"
                  onClick={() => visitDatePickerRef.current?.showPicker?.()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-[#0f2d3d] transition hover:bg-[#0f2d3d]/8"
                  aria-label="Abrir calendário da data da visita"
                >
                  <CalendarDays size={18} />
                </button>
                <input
                  ref={visitDatePickerRef}
                  type="date"
                  tabIndex={-1}
                  className="pointer-events-none absolute h-0 w-0 opacity-0"
                  value={displayDateToIso(watchedVisitDate ?? '') ?? ''}
                  onChange={(event) => {
                    setValue('visitDate', isoDateToDisplay(event.target.value), {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                />
              </div>
              {errors.visitDate && <p className="mt-2 text-sm text-red-200">{errors.visitDate.message}</p>}
            </div>

            <div>
              <label className="text-sm font-semibold text-white">Estabelecimento selecionado</label>
              <input
                type="text"
                readOnly
                value={watchedEstablishment || ''}
                className="mt-2 block w-full rounded-2xl border border-white/12 bg-white/80 px-4 py-3 text-gray-700 shadow-sm outline-none"
                placeholder="Selecione um estabelecimento na busca acima"
              />
            </div>
          </div>

          <div>
            <label htmlFor="observation" className="text-sm font-semibold text-white">
              Observação
            </label>
            <textarea
              id="observation"
              rows={4}
              className="mt-2 block w-full rounded-2xl border border-white/12 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#009c6c] focus:ring-4 focus:ring-[#009c6c]/15"
              placeholder="Adicione observações relevantes sobre a visita"
              {...register('observation')}
            />
            {errors.observation && (
              <p className="mt-2 text-sm text-red-200">{errors.observation.message}</p>
            )}
          </div>

          {existingPhotoCount > 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/75">
              <ImageIcon size={16} className="mt-0.5 shrink-0 text-white/60" />
              <p>
                {existingPhotoCount === 1
                  ? 'Esta visita tem 1 foto registrada antes da mudança. Ela continua salva e aparece nos detalhes da visita.'
                  : `Esta visita tem ${existingPhotoCount} fotos registradas antes da mudança. Elas continuam salvas e aparecem nos detalhes da visita.`}{' '}
                O formulário não pede mais fotos.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div>
              <h2 className="text-lg font-bold text-white">Produtos</h2>
              <p className="mt-1 text-sm text-white/65">
                Adicione os produtos encontrados na visita. A lista começa vazia por padrão.
              </p>
            </div>

            <div className="mt-4 space-y-4">
              {fields.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-sm text-white/65">
                  Nenhum produto adicionado ainda.
                </div>
              ) : (
                fields.map((field, index) => (
                  <div key={field.id} className="rounded-2xl border border-white/10 bg-black/10 p-4">
                    {(() => {
                      const currentProduct = watchedProducts?.[index];
                      const usesIndefiniteExpiration = shouldUseIndefiniteExpiration(
                        currentProduct?.name ?? '',
                        Number(currentProduct?.quantity ?? 0)
                      );

                      return (
                        <>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-white">Produto {index + 1}</p>
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="inline-flex h-9 items-center justify-center rounded-xl border border-[#ff8c8c]/30 bg-[#5c1f1f]/35 px-3 text-sm text-[#ffd6d6] transition hover:bg-[#6f2626]/45"
                        aria-label={`Remover produto ${index + 1}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="text-sm font-semibold text-white">Nome</label>
                        <select
                          className="mt-2 block w-full rounded-2xl border border-white/12 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#009c6c] focus:ring-4 focus:ring-[#009c6c]/15"
                          {...register(`products.${index}.name`, {
                            onChange: (event) => {
                              setValue(`products.${index}.unit`, getProductUnit(event.target.value), {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                            },
                          })}
                        >
                          <option value="">Selecione um produto</option>
                          {PRODUCT_OPTIONS.map((productName) => (
                            <option key={productName} value={productName}>
                              {productName}
                            </option>
                          ))}
                        </select>
                        {errors.products?.[index]?.name && (
                          <p className="mt-2 text-sm text-red-200">{errors.products[index]?.name?.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-semibold text-white">Quantidade</label>
                        <input
                          type="number"
                          min="0"
                          className="mt-2 block w-full rounded-2xl border border-white/12 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#009c6c] focus:ring-4 focus:ring-[#009c6c]/15"
                          {...register(`products.${index}.quantity`)}
                        />
                        {errors.products?.[index]?.quantity && (
                          <p className="mt-2 text-sm text-red-200">{errors.products[index]?.quantity?.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-semibold text-white">Unidade</label>
                        <input
                          readOnly
                          value={getProductUnit(watchedProducts?.[index]?.name ?? '')}
                          className="mt-2 block w-full rounded-2xl border border-white/12 bg-white/80 px-4 py-3 text-gray-700 shadow-sm outline-none"
                        />
                        <input type="hidden" {...register(`products.${index}.unit`)} />
                      </div>

                      <div>
                        <label className="text-sm font-semibold text-white">Validade</label>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode={usesIndefiniteExpiration ? undefined : 'numeric'}
                            readOnly={usesIndefiniteExpiration}
                            placeholder={usesIndefiniteExpiration ? INDEFINITE_EXPIRATION_LABEL : 'dd/mm/aaaa'}
                            className={`mt-2 block w-full rounded-2xl border border-white/12 px-4 py-3 pr-12 shadow-sm outline-none transition ${
                              usesIndefiniteExpiration
                                ? 'bg-white/80 text-gray-700'
                                : 'bg-white text-gray-900 focus:border-[#009c6c] focus:ring-4 focus:ring-[#009c6c]/15'
                            }`}
                            {...register(`products.${index}.expirationDate`, {
                              onChange: (event) => {
                                if (usesIndefiniteExpiration) {
                                  setValue(`products.${index}.expirationDate`, INDEFINITE_EXPIRATION_LABEL, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                  });
                                  return;
                                }

                                setValue(`products.${index}.expirationDate`, formatDateInput(event.target.value), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                });
                              },
                            })}
                          />
                          <button
                            type="button"
                            disabled={usesIndefiniteExpiration}
                            onClick={() => {
                              const picker = document.getElementById(`product-expiration-${index}`) as HTMLInputElement | null;
                              picker?.showPicker?.();
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-[#0f2d3d] transition hover:bg-[#0f2d3d]/8 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Abrir calendário da validade do produto ${index + 1}`}
                          >
                            <CalendarDays size={18} />
                          </button>
                          <input
                            id={`product-expiration-${index}`}
                            type="date"
                            tabIndex={-1}
                            className="pointer-events-none absolute h-0 w-0 opacity-0"
                            value={displayDateToIso(watchedProducts?.[index]?.expirationDate ?? '') ?? ''}
                            onChange={(event) => {
                              if (usesIndefiniteExpiration) {
                                return;
                              }

                              setValue(`products.${index}.expirationDate`, isoDateToDisplay(event.target.value), {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                            }}
                          />
                        </div>
                        {errors.products?.[index]?.expirationDate && (
                          <p className="mt-2 text-sm text-red-200">
                            {errors.products[index]?.expirationDate?.message}
                          </p>
                        )}
                        {usesIndefiniteExpiration && (
                          <p className="mt-2 text-xs text-white/55">
                            A validade fica como indefinido para este produto ou quando a quantidade é 0.
                          </p>
                        )}
                      </div>
                    </div>
                        </>
                      );
                    })()}
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                append({
                  name: '',
                  quantity: 0,
                  unit: 'unidade',
                  expirationDate: '',
                })
              }
              className="mt-4 block w-full rounded-2xl border border-white/15 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Adicionar produto
            </button>

            {watchedProducts?.length > 0 && (
              <p className="mt-4 text-xs text-white/55">
                Todos os produtos enviados precisam ter nome, quantidade, unidade e validade. Nos sabores especiais e quando a quantidade é 0, a validade será indefinido.
              </p>
            )}
          </div>

          <input
            type="hidden"
            value={typeof watchedEstablishmentId === 'number' ? String(watchedEstablishmentId) : ''}
            {...register('establishmentId')}
          />
          <input type="hidden" {...register('establishmentLabel')} />

          <div className="flex flex-wrap justify-end gap-3">
            {visitId && isDraft && (
              <DeleteDraftButton
                visitId={visitId}
                redirectTo={homePath}
                onDeleted={() => {
                  void discardLocalCopy();
                }}
                className="rounded-xl border border-[#ff8c8c]/30 bg-[#5c1f1f]/35 px-4 py-3 text-sm font-semibold text-[#ffd6d6] transition hover:bg-[#6f2626]/45"
              />
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              onClick={() => setSubmitMode('draft')}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting && submitMode === 'draft' ? 'Salvando rascunho...' : 'Salvar rascunho'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              onClick={() => setSubmitMode('final')}
              className="rounded-xl bg-[#009c6c] px-5 py-3 text-sm font-bold text-white shadow-[0_12px_30px_rgba(0,156,108,0.28)] transition hover:bg-[#00b57d] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting && submitMode === 'final'
                ? 'Enviando...'
                : isDraft
                  ? 'Publicar visita'
                  : visitId
                    ? 'Salvar alterações'
                    : 'Enviar visita'}
            </button>
          </div>

          {formError && (
            <div className="rounded-2xl border border-red-300/35 bg-red-500/10 px-4 py-3 text-sm text-red-100">
              {formError}
            </div>
          )}
        </form>
      </div>
      <VisitSuccessDialog
        isOpen={showSuccessDialog}
        homePath={homePath}
        visitText={visitConfirmationText}
        visitDate={watchedVisitDate}
        savedOnDevice={savedOnDevice}
      />
    </section>
  );
}
