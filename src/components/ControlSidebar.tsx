import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Inbox,
  Instagram,
  Link2,
  Loader2,
  Lock,
  Mail,
  Pencil,
  Plus,
  Power,
  Radar,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getDeskOccupants } from '../lib/schedule';
import { formatCountdown } from './ShiftClockBar';
import type {
  AffonsoAlignmentGuide,
  AgentId,
  InstagramChannel,
  NewsScanResult,
  QueuedEmail,
  QueuedInstagramMessage,
  ReadyDelivery,
  SpecialistDeskId,
  StepStatus,
  StoredWebhook,
  StoredWebhookCanal,
  WebhookTestResult,
  WhatsappQuoteDeliveryRecord,
} from '../types/studio';

interface ControlSidebarProps {
  geminiModel: string;
  simHour: number;
  simMinute: number;
  receptionOpen: boolean;
  activeReceptionist: 'recepcao1' | 'recepcao2' | null;
  activeResearcherDesk: 'mesa1a' | 'mesa1b';
  activeSocialDesk: 'mesa3a' | 'mesa3b';
  gmailConnected: boolean;
  gmailEmail: string | null;
  emailQueue: QueuedEmail[];
  isFetchingInbox: boolean;
  isTriagingQueue: boolean;
  triageStatus: StepStatus;
  triageError: string | null;
  inboxError: string | null;
  manualEmergencyNotice: string | null;
  instagramQueue: QueuedInstagramMessage[];
  isTriagingInstagram: boolean;
  instagramStatus: StepStatus;
  instagramError: string | null;
  instagramFeedback: string | null;
  isNewsScanning: boolean;
  newsScanStatus: StepStatus;
  newsScanError: string | null;
  newsCountdownSeconds: number;
  newsScanData: NewsScanResult | null;
  alignmentGuide: AffonsoAlignmentGuide | null;
  isGeneratingAlignment: boolean;
  alignmentError: string | null;
  isRunning: boolean;
  step1Status: StepStatus;
  step2Status: StepStatus;
  step3Status: StepStatus;
  step4Status: StepStatus;
  step5Status: StepStatus;
  pipelineError: string | null;
  deliveries: ReadyDelivery[];
  whatsappDeliveries: WhatsappQuoteDeliveryRecord[];
  webhooks: StoredWebhook[];
  isLoadingWebhooks: boolean;
  webhookAutoSend: boolean;
  inboundSecretConfigured: boolean;
  serverOutboundConfigured: boolean;
  webhookSyncError: string | null;
  onRefreshWebhooks: () => Promise<void>;
  onCreateWebhook: (input: {
    nome: string;
    url: string;
    canal: StoredWebhookCanal;
    padrao: boolean;
    secret?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateWebhook: (
    id: string,
    patch: Partial<Pick<StoredWebhook, 'nome' | 'url' | 'canal' | 'ativo' | 'padrao'>> & {
      secret?: string;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteWebhook: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onTestWebhookById: (id: string) => Promise<WebhookTestResult>;
  onSendMakeMappingExample: (webhookId?: string) => Promise<WebhookTestResult>;
  onToggleWebhookAutoSend: (enabled: boolean) => void;
  onSendDeliveryWebhook: (delivery: ReadyDelivery) => Promise<void>;
  onTriggerAlignmentClass: () => void;
  onConnectGmail: () => Promise<void>;
  onRefreshInbox: () => Promise<void>;
  onSimulateArrival: () => Promise<void>;
  onEnqueueManualEmail: (sender: string, subject: string, body: string) => Promise<void>;
  onTriageQueuedEmail: (emailId: string) => Promise<void>;
  onOpenReceptionModal: () => void;
  onSimulateInstagramArrival: () => Promise<void>;
  onEnqueueManualInstagram: (
    authorHandle: string,
    channel: InstagramChannel,
    text: string,
    senderId?: string,
    postId?: string,
  ) => Promise<void>;
  onProcessInstagramMessage: (messageId: string) => Promise<void>;
  onTriggerNewsScan: () => void;
  onOpenDesk: (desk: SpecialistDeskId) => void;
  onOpenDelivery: (delivery: ReadyDelivery) => void;
}

const AGENT_SHORT_LABELS: Record<AgentId, string> = {
  recepcao1: 'Recepcionista 1',
  recepcao2: 'Recepcionista 2',
  pesqD1: 'Pesq. Dia 1',
  pesqD2: 'Pesq. Dia 2',
  pesqN1: 'Pesq. Noite 1',
  pesqN2: 'Pesq. Noite 2',
  rotD1: 'Rot. Dia 1',
  rotD2: 'Rot. Dia 2',
  rotN1: 'Rot. Noite 1',
  rotN2: 'Rot. Noite 2',
  social1: 'Social 1',
  social2: 'Social 2',
  tecDia: 'Técnico Dia',
  comDia: 'Comercial Dia',
  tecNoite: 'Técnico Noite',
  comNoite: 'Comercial Noite',
};

export function ControlSidebar({
  geminiModel,
  simHour,
  simMinute,
  receptionOpen,
  activeReceptionist,
  activeResearcherDesk,
  activeSocialDesk,
  gmailConnected,
  gmailEmail,
  emailQueue,
  isFetchingInbox,
  isTriagingQueue,
  triageStatus,
  triageError,
  inboxError,
  manualEmergencyNotice,
  instagramQueue,
  isTriagingInstagram,
  instagramStatus,
  instagramError,
  instagramFeedback,
  isNewsScanning,
  newsScanStatus,
  newsScanError,
  newsCountdownSeconds,
  newsScanData,
  alignmentGuide,
  isGeneratingAlignment,
  alignmentError,
  isRunning,
  step1Status,
  step2Status,
  step3Status,
  step4Status,
  step5Status,
  pipelineError,
  deliveries,
  whatsappDeliveries,
  webhooks,
  isLoadingWebhooks,
  webhookAutoSend,
  inboundSecretConfigured,
  serverOutboundConfigured,
  webhookSyncError,
  onRefreshWebhooks,
  onCreateWebhook,
  onUpdateWebhook,
  onDeleteWebhook,
  onTestWebhookById,
  onSendMakeMappingExample,
  onToggleWebhookAutoSend,
  onSendDeliveryWebhook,
  onTriggerAlignmentClass,
  onConnectGmail,
  onRefreshInbox,
  onSimulateArrival,
  onEnqueueManualEmail,
  onTriageQueuedEmail,
  onOpenReceptionModal,
  onSimulateInstagramArrival,
  onEnqueueManualInstagram,
  onProcessInstagramMessage,
  onTriggerNewsScan,
  onOpenDesk,
  onOpenDelivery,
}: ControlSidebarProps) {
  const [intakeTab, setIntakeTab] = useState<'gmail' | 'instagram'>('gmail');
  const [showWebhookConfig, setShowWebhookConfig] = useState(false);
  const [showAddWebhookForm, setShowAddWebhookForm] = useState(false);
  const [newWebhookName, setNewWebhookName] = useState('');
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [newWebhookSecret, setNewWebhookSecret] = useState('');
  const [newWebhookCanal, setNewWebhookCanal] = useState<StoredWebhookCanal>('todos');
  const [newWebhookPadrao, setNewWebhookPadrao] = useState(false);
  const [isSavingNewWebhook, setIsSavingNewWebhook] = useState(false);
  const [webhookFormError, setWebhookFormError] = useState<string | null>(null);
  const [editingWebhookId, setEditingWebhookId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editSecret, setEditSecret] = useState('');
  const [clearEditSecret, setClearEditSecret] = useState(false);
  const [editCanal, setEditCanal] = useState<StoredWebhookCanal>('todos');
  const [busyWebhookId, setBusyWebhookId] = useState<string | null>(null);
  const [testingWebhookId, setTestingWebhookId] = useState<string | null>(null);
  const [webhookTestsById, setWebhookTestsById] = useState<Record<string, WebhookTestResult>>({});
  const [mappingTargetWebhookId, setMappingTargetWebhookId] = useState('');
  const [isSendingMappingExample, setIsSendingMappingExample] = useState(false);
  const [mappingExampleResult, setMappingExampleResult] = useState<WebhookTestResult | null>(null);
  const [copiedInboundUrl, setCopiedInboundUrl] = useState(false);
  const [copiedInstaInboundUrl, setCopiedInstaInboundUrl] = useState(false);
  const [showPasteEmail, setShowPasteEmail] = useState(false);
  const [pasteSender, setPasteSender] = useState('');
  const [pasteSubject, setPasteSubject] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [showPasteInsta, setShowPasteInsta] = useState(false);
  const [instaHandle, setInstaHandle] = useState('');
  const [instaSenderId, setInstaSenderId] = useState('');
  const [instaPostId, setInstaPostId] = useState('');
  const [instaChannel, setInstaChannel] = useState<InstagramChannel>('direct');
  const [instaText, setInstaText] = useState('');
  const [copiedDeliveryId, setCopiedDeliveryId] = useState<string | null>(null);

  const unseenEmails = emailQueue.filter((e) => e.status === 'unseen');
  const processedCount = emailQueue.filter((e) => e.status === 'processed').length;
  const unansweredInstagram = instagramQueue.filter((m) => m.status === 'unanswered');
  const answeredInstagramCount = instagramQueue.filter((m) => m.status === 'answered').length;
  const activeResearcherOcc = getDeskOccupants(activeResearcherDesk, simHour, simMinute);
  const activeSocialOcc = getDeskOccupants(activeSocialDesk, simHour, simMinute);

  const runningSummary = (() => {
    if (step1Status === 'running') return 'Pesquisador estruturando pauta técnica...';
    if (step2Status === 'running') return 'Roteirista escrevendo roteiro Reels (35–45s)...';
    if (step3Status === 'running') return 'Social Media finalizando legenda e hashtags...';
    if (step4Status === 'running') return 'Técnico analisando defeito na bancada...';
    if (step5Status === 'running') return 'Comercial redigindo resposta de WhatsApp...';
    return null;
  })();

  const handlePasteSubmit = async () => {
    if (pasteBody.trim().length < 5 || isTriagingQueue) return;
    await onEnqueueManualEmail(
      pasteSender.trim() || 'contato@cliente.com.br',
      pasteSubject.trim() || 'E-mail real encaminhado à Recepção',
      pasteBody.trim(),
    );
    setPasteSender('');
    setPasteSubject('');
    setPasteBody('');
    setShowPasteEmail(false);
  };

  const handleInstaPasteSubmit = async () => {
    if (instaText.trim().length < 3 || isTriagingInstagram) return;
    const formattedHandle = instaHandle.trim()
      ? instaHandle.trim().startsWith('@')
        ? instaHandle.trim()
        : `@${instaHandle.trim()}`
      : '@seguidor.real';
    await onEnqueueManualInstagram(
      formattedHandle,
      instaChannel,
      instaText.trim(),
      instaSenderId.trim() || undefined,
      instaChannel === 'comentario' ? instaPostId.trim() || undefined : undefined,
    );
    setInstaHandle('');
    setInstaSenderId('');
    setInstaPostId('');
    setInstaText('');
    setShowPasteInsta(false);
  };

  const handleCreateWebhookSubmit = async () => {
    if (isSavingNewWebhook) return;
    setWebhookFormError(null);
    setIsSavingNewWebhook(true);
    try {
      const trimmedSecret = newWebhookSecret.trim();
      const res = await onCreateWebhook({
        nome: newWebhookName.trim(),
        url: newWebhookUrl.trim(),
        canal: newWebhookCanal,
        padrao: newWebhookPadrao,
        ...(trimmedSecret ? { secret: trimmedSecret } : {}),
      });
      if (!res.ok) {
        setWebhookFormError(res.error || 'Erro ao cadastrar webhook.');
        return;
      }
      setNewWebhookName('');
      setNewWebhookUrl('');
      setNewWebhookSecret('');
      setNewWebhookCanal('todos');
      setNewWebhookPadrao(false);
      setShowAddWebhookForm(false);
    } finally {
      setIsSavingNewWebhook(false);
    }
  };

  const handleStartEditWebhook = (item: StoredWebhook) => {
    setEditingWebhookId(item.id);
    setEditName(item.nome);
    setEditUrl(item.url);
    setEditSecret('');
    setClearEditSecret(false);
    setEditCanal(item.canal);
    setWebhookFormError(null);
  };

  const handleSaveEditWebhook = async (id: string) => {
    if (busyWebhookId) return;
    setBusyWebhookId(id);
    setWebhookFormError(null);
    try {
      const trimmedSecret = editSecret.trim();
      const patch: Partial<Pick<StoredWebhook, 'nome' | 'url' | 'canal' | 'ativo' | 'padrao'>> & {
        secret?: string;
      } = {
        nome: editName.trim(),
        url: editUrl.trim(),
        canal: editCanal,
      };
      if (clearEditSecret) {
        patch.secret = '';
      } else if (trimmedSecret) {
        patch.secret = trimmedSecret;
      }
      const res = await onUpdateWebhook(id, patch);
      if (!res.ok) {
        setWebhookFormError(res.error || 'Falha ao salvar edição.');
        return;
      }
      setEditSecret('');
      setClearEditSecret(false);
      setEditingWebhookId(null);
    } finally {
      setBusyWebhookId(null);
    }
  };

  const handleToggleActive = async (item: StoredWebhook) => {
    if (busyWebhookId) return;
    setBusyWebhookId(item.id);
    try {
      await onUpdateWebhook(item.id, { ativo: !item.ativo });
    } finally {
      setBusyWebhookId(null);
    }
  };

  const handleSetDefault = async (item: StoredWebhook) => {
    if (busyWebhookId) return;
    setBusyWebhookId(item.id);
    try {
      await onUpdateWebhook(item.id, { padrao: true });
    } finally {
      setBusyWebhookId(null);
    }
  };

  const handleDelete = async (item: StoredWebhook) => {
    if (busyWebhookId) return;
    setBusyWebhookId(item.id);
    try {
      await onDeleteWebhook(item.id);
      if (editingWebhookId === item.id) {
        setEditingWebhookId(null);
      }
    } finally {
      setBusyWebhookId(null);
    }
  };

  const handleTestOneWebhook = async (item: StoredWebhook) => {
    if (testingWebhookId) return;
    setTestingWebhookId(item.id);
    try {
      const result = await onTestWebhookById(item.id);
      setWebhookTestsById((prev) => ({ ...prev, [item.id]: result }));
    } finally {
      setTestingWebhookId(null);
    }
  };

  const handleSendMakeMappingSubmit = async () => {
    if (isSendingMappingExample) return;
    setIsSendingMappingExample(true);
    setMappingExampleResult(null);
    try {
      const result = await onSendMakeMappingExample(mappingTargetWebhookId || undefined);
      setMappingExampleResult(result);
    } finally {
      setIsSendingMappingExample(false);
    }
  };

  const handleCopyDelivery = async (delivery: ReadyDelivery) => {
    try {
      await navigator.clipboard.writeText(delivery.copyText);
      setCopiedDeliveryId(delivery.id);
      setTimeout(() => setCopiedDeliveryId(null), 2000);
    } catch {
      setCopiedDeliveryId(null);
    }
  };

  const inboundEndpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhook/gmail-inbound`
      : '/api/webhook/gmail-inbound';

  const instaInboundEndpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhook/instagram-inbound`
      : '/api/webhook/instagram-inbound';

  const handleCopyInboundUrl = async () => {
    try {
      await navigator.clipboard.writeText(inboundEndpointUrl);
      setCopiedInboundUrl(true);
      setTimeout(() => setCopiedInboundUrl(false), 2000);
    } catch {
      setCopiedInboundUrl(false);
    }
  };

  const handleCopyInstaInboundUrl = async () => {
    try {
      await navigator.clipboard.writeText(instaInboundEndpointUrl);
      setCopiedInstaInboundUrl(true);
      setTimeout(() => setCopiedInstaInboundUrl(false), 2000);
    } catch {
      setCopiedInstaInboundUrl(false);
    }
  };

  const activeWebhooksCount = webhooks.filter((w) => w.ativo).length;
  const isWebhookConfigured = activeWebhooksCount > 0 || serverOutboundConfigured;

  const formatCanalLabel = (canal: StoredWebhookCanal) => {
    if (canal === 'gmail') return 'Gmail';
    if (canal === 'instagram') return 'Instagram';
    if (canal === 'whatsapp_comercial') return 'WhatsApp Comercial';
    return 'Todos';
  };

  return (
    <aside
      aria-label="Monitoramento autônomo e entregas do escritório"
      className="flex h-full flex-col gap-4 rounded-xl border border-slate-800/90 bg-[#0B111C] p-5"
    >
      {/* Configuração Multi-Webhooks Make / n8n (Persistido no Servidor) */}
      <div className="flex flex-col gap-2 border-b border-slate-800/80 pb-3">
        <button
          type="button"
          onClick={() => setShowWebhookConfig((prev) => !prev)}
          className={`inline-flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
            isWebhookConfigured
              ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
              : 'border-cyan-500/40 bg-[#070C14] text-cyan-200 hover:border-cyan-400/60'
          }`}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Conectar Webhook (Instagram / Gmail)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
            <span className={isWebhookConfigured ? 'text-emerald-300' : 'text-slate-400'}>
              {activeWebhooksCount > 0
                ? `${activeWebhooksCount} ativo${activeWebhooksCount > 1 ? 's' : ''}`
                : serverOutboundConfigured
                ? 'Env ativo'
                : 'Configurar'}
            </span>
            {showWebhookConfig ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {showWebhookConfig && (
          <div className="flex flex-col gap-2.5 rounded-lg border border-slate-800 bg-[#070C14] p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-200">
                Webhooks de Saída Persistentes ({webhooks.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void onRefreshWebhooks()}
                  disabled={isLoadingWebhooks}
                  title="Recarregar webhooks do servidor"
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#0B111C] px-2 py-1 text-[11px] text-slate-300 hover:border-slate-600 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isLoadingWebhooks ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWebhookFormError(null);
                    setShowAddWebhookForm((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-300"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>{showAddWebhookForm ? 'Fechar' : 'Novo Webhook'}</span>
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-800/80 bg-[#0B111C] px-2.5 py-2">
              <span className="text-[11px] text-slate-200">
                Envio Automático após aprovação/geração
              </span>
              <input
                type="checkbox"
                checked={webhookAutoSend}
                onChange={(e) => onToggleWebhookAutoSend(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            <div className="flex flex-col gap-2 rounded-md border border-cyan-500/35 bg-[#060A11] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-cyan-200">
                  Mapeamento do Router no Make
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Schema fixo completo
                </span>
              </div>
              {webhooks.length > 0 && (
                <select
                  aria-label="Webhook de destino para payload de exemplo"
                  value={mappingTargetWebhookId}
                  onChange={(e) => setMappingTargetWebhookId(e.target.value)}
                  className="w-full rounded border border-slate-700/80 bg-[#0B111C] px-2 py-1 text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="">Destino padrão automático (Instagram / Todos)</option>
                  {webhooks.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nome} ({formatCanalLabel(w.canal)}){w.ativo ? '' : ' [Inativo]'}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={isSendingMappingExample || !isWebhookConfigured}
                onClick={() => void handleSendMakeMappingSubmit()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-cyan-400 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSendingMappingExample ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>Enviando esquema completo para o Make...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Enviar Payload de Exemplo para Mapeamento no Make</span>
                  </>
                )}
              </button>
              <p className="text-[10px] leading-snug text-slate-400">
                Dispara todos os campos preenchidos (incluindo <span className="font-mono text-slate-300">instagram.post_id</span> e <span className="font-mono text-slate-300">comercial.mensagem_whatsapp</span>) para usar em &ldquo;Redetermine data structure&rdquo;.
              </p>
              {mappingExampleResult && (
                <div
                  className={`rounded border px-2 py-1.5 text-[10px] space-y-1 ${
                    mappingExampleResult.ok
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono font-semibold">
                    <span>
                      {mappingExampleResult.ok
                        ? `Make OK${mappingExampleResult.webhookName ? ` · ${mappingExampleResult.webhookName}` : ''}`
                        : 'Falha no envio de exemplo'}
                    </span>
                    {typeof mappingExampleResult.status === 'number' && (
                      <span>
                        HTTP {mappingExampleResult.status}
                        {mappingExampleResult.statusText ? ` ${mappingExampleResult.statusText}` : ''}
                      </span>
                    )}
                  </div>
                  {mappingExampleResult.error && (
                    <p className="text-rose-200/90 break-words">{mappingExampleResult.error}</p>
                  )}
                  {mappingExampleResult.payload && (
                    <pre className="max-h-28 overflow-auto rounded bg-[#05080F] p-1.5 font-mono text-[9px] text-slate-300">
                      {JSON.stringify(mappingExampleResult.payload, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {showAddWebhookForm && (
              <div className="flex flex-col gap-2 rounded-md border border-cyan-500/35 bg-[#060A11] p-2.5">
                <span className="text-[11px] font-semibold text-cyan-200">
                  Cadastrar Novo Webhook HTTPS
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={newWebhookName}
                  onChange={(e) => setNewWebhookName(e.target.value)}
                  placeholder="Nome (ex: Gateway Geral ou Instagram Make)"
                  className="w-full rounded border border-slate-700/80 bg-[#0B111C] px-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="url"
                  maxLength={2048}
                  value={newWebhookUrl}
                  onChange={(e) => setNewWebhookUrl(e.target.value)}
                  placeholder="https://hook.us1.make.com/..."
                  className="w-full rounded border border-slate-700/80 bg-[#0B111C] px-2.5 py-1.5 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="password"
                  maxLength={512}
                  autoComplete="new-password"
                  value={newWebhookSecret}
                  onChange={(e) => setNewWebhookSecret(e.target.value)}
                  placeholder="Token / Segredo do Webhook (opcional · header x-affonso-webhook-secret)"
                  className="w-full rounded border border-slate-700/80 bg-[#0B111C] px-2.5 py-1.5 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <label htmlFor="new-webhook-canal" className="text-[11px] text-slate-300 shrink-0">
                    Canal:
                  </label>
                  <select
                    id="new-webhook-canal"
                    value={newWebhookCanal}
                    onChange={(e) => setNewWebhookCanal(e.target.value as StoredWebhookCanal)}
                    className="w-full rounded border border-slate-700/80 bg-[#0B111C] px-2 py-1.5 text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="todos">Todos os canais (Fallback geral)</option>
                    <option value="gmail">Somente Gmail</option>
                    <option value="instagram">Somente Instagram (Post / DM / Comentário)</option>
                    <option value="whatsapp_comercial">
                      WhatsApp Comercial (Notificação de Orçamento)
                    </option>
                  </select>
                </div>
                <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span>Definir como Webhook Padrão</span>
                  <input
                    type="checkbox"
                    checked={newWebhookPadrao}
                    onChange={(e) => setNewWebhookPadrao(e.target.checked)}
                    className="h-3.5 w-3.5 accent-amber-400"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void handleCreateWebhookSubmit()}
                  disabled={isSavingNewWebhook}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-60"
                >
                  {isSavingNewWebhook ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Salvando no servidor...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Salvar Webhook</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {(webhookFormError || webhookSyncError) && (
              <p className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                {webhookFormError || webhookSyncError}
              </p>
            )}

            <div className="flex flex-col gap-2 max-h-[280px] overflow-y-auto pr-0.5">
              {isLoadingWebhooks && webhooks.length === 0 ? (
                <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-[#0B111C] px-3 py-2.5 text-[11px] text-slate-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Carregando webhooks salvos...</span>
                </div>
              ) : webhooks.length === 0 ? (
                <div className="rounded-md border border-slate-800 bg-[#0B111C] px-3 py-2.5 text-[11px] text-slate-400 leading-relaxed">
                  Nenhum webhook cadastrado ainda. Clique em <strong>Novo Webhook</strong> para adicionar seu Gateway Geral ou canais específicos do Make.com.
                </div>
              ) : (
                webhooks.map((item) => {
                  const isEditing = editingWebhookId === item.id;
                  const isBusy = busyWebhookId === item.id;
                  const isTesting = testingWebhookId === item.id;
                  const testResult = webhookTestsById[item.id];

                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col gap-1.5 rounded-md border p-2.5 transition-colors ${
                        item.ativo
                          ? 'border-slate-700/90 bg-[#0B111C]'
                          : 'border-slate-800/70 bg-[#060A11] opacity-75'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex flex-col gap-1.5">
                          <input
                            type="text"
                            maxLength={80}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full rounded border border-slate-700 bg-[#060A11] px-2 py-1 text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                          />
                          <input
                            type="url"
                            maxLength={2048}
                            value={editUrl}
                            onChange={(e) => setEditUrl(e.target.value)}
                            className="w-full rounded border border-slate-700 bg-[#060A11] px-2 py-1 font-mono text-[10px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                          />
                          <input
                            type="password"
                            maxLength={512}
                            autoComplete="new-password"
                            disabled={clearEditSecret}
                            value={editSecret}
                            onChange={(e) => setEditSecret(e.target.value)}
                            placeholder={
                              item.hasSecret
                                ? 'Segredo salvo (digite novo para substituir)'
                                : 'Token / Segredo opcional (x-affonso-webhook-secret)'
                            }
                            className="w-full rounded border border-slate-700 bg-[#060A11] px-2 py-1 font-mono text-[10px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-45"
                          />
                          {item.hasSecret && (
                            <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-400">
                              <input
                                type="checkbox"
                                checked={clearEditSecret}
                                onChange={(e) => setClearEditSecret(e.target.checked)}
                                className="h-3 w-3 accent-rose-400"
                              />
                              <span>Remover token/segredo salvo</span>
                            </label>
                          )}
                          <div className="flex items-center gap-1.5">
                            <select
                              value={editCanal}
                              onChange={(e) => setEditCanal(e.target.value as StoredWebhookCanal)}
                              className="flex-1 rounded border border-slate-700 bg-[#060A11] px-2 py-1 text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                            >
                              <option value="todos">Todos</option>
                              <option value="gmail">Gmail</option>
                              <option value="instagram">Instagram</option>
                              <option value="whatsapp_comercial">
                                WhatsApp Comercial (Notificação de Orçamento)
                              </option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleSaveEditWebhook(item.id)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 rounded bg-emerald-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Salvar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingWebhookId(null)}
                              className="inline-flex items-center rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-semibold text-slate-100">
                                  {item.nome}
                                </span>
                                {item.padrao && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300 border border-amber-500/35">
                                    <Star className="h-2.5 w-2.5 fill-amber-300" aria-hidden="true" />
                                    <span>Padrão</span>
                                  </span>
                                )}
                                {item.hasSecret && (
                                  <span
                                    title="Envia header x-affonso-webhook-secret"
                                    className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300 border border-emerald-500/30"
                                  >
                                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>Segredo ativo</span>
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px]">
                                <span className="text-cyan-300">
                                  Canal: {formatCanalLabel(item.canal)}
                                </span>
                                <span className={item.ativo ? 'text-emerald-400' : 'text-slate-500'}>
                                  {item.ativo ? '● Ativo' : '○ Inativo'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <p
                            title={item.url}
                            className="truncate rounded bg-[#060A11] px-2 py-1 font-mono text-[10px] text-slate-400 border border-slate-800/80"
                          >
                            {item.url}
                          </p>

                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(item)}
                              disabled={isBusy}
                              title={item.ativo ? 'Desativar webhook' : 'Ativar webhook'}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium transition-colors ${
                                item.ativo
                                  ? 'border-slate-700 bg-[#070C14] text-slate-200 hover:border-amber-500/40'
                                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                              }`}
                            >
                              <Power className="h-3 w-3" aria-hidden="true" />
                              <span>{item.ativo ? 'Desativar' : 'Ativar'}</span>
                            </button>

                            {!item.padrao && (
                              <button
                                type="button"
                                onClick={() => void handleSetDefault(item)}
                                disabled={isBusy}
                                title="Definir como webhook padrão"
                                className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-200 hover:bg-amber-500/20"
                              >
                                <Star className="h-3 w-3" aria-hidden="true" />
                                <span>Padrão</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleTestOneWebhook(item)}
                              disabled={isTesting}
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              {isTesting ? (
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <Send className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>Testar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleStartEditWebhook(item)}
                              disabled={isBusy}
                              title="Editar webhook"
                              className="inline-flex items-center rounded border border-slate-700 bg-[#070C14] px-1.5 py-1 text-[10px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDelete(item)}
                              disabled={isBusy}
                              title="Excluir webhook"
                              className="inline-flex items-center rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-1 text-[10px] text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>

                          {testResult && (
                            <div
                              className={`rounded border px-2 py-1 text-[10px] ${
                                testResult.ok
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 font-mono font-semibold">
                                <span>
                                  {testResult.ok ? 'Make OK' : 'Falha no teste'}
                                </span>
                                {typeof testResult.status === 'number' && (
                                  <span>
                                    HTTP {testResult.status}
                                    {testResult.statusText ? ` ${testResult.statusText}` : ''}
                                  </span>
                                )}
                              </div>
                              {testResult.error && (
                                <p className="mt-0.5 text-rose-200/90 break-words">
                                  {testResult.error}
                                </p>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-1 flex flex-col gap-2 border-t border-slate-800/90 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">
                  Entradas 24/7 Make.com (Gmail & Instagram)
                </span>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    inboundSecretConfigured ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {inboundSecretConfigured
                    ? 'MAKE_INBOUND_SECRET ativo'
                    : 'Defina MAKE_INBOUND_SECRET'}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-medium text-slate-300">
                  Gmail (<span className="font-mono">{'{ id, from, subject, body, date }'}</span>)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={inboundEndpointUrl}
                    aria-label="URL do endpoint POST gmail-inbound"
                    className="w-full rounded-md border border-slate-800 bg-[#060A11] px-2 py-1 font-mono text-[10px] text-cyan-200 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInboundUrl}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-100 hover:bg-slate-700"
                  >
                    {copiedInboundUrl ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-medium text-slate-300">
                  Instagram (<span className="font-mono">{'{ id, tipo, sender_id, username, text, media_id, date }'}</span>)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={instaInboundEndpointUrl}
                    aria-label="URL do endpoint POST instagram-inbound"
                    className="w-full rounded-md border border-slate-800 bg-[#060A11] px-2 py-1 font-mono text-[10px] text-fuchsia-200 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInstaInboundUrl}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-100 hover:bg-slate-700"
                  >
                    {copiedInstaInboundUrl ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <p className="text-[10px] leading-relaxed text-slate-400">
                Envie <span className="font-mono text-slate-300">POST</span> com header{' '}
                <span className="font-mono text-slate-300">x-make-secret</span>. Em produção 24/7,
                use a URL do Deploy (Cloud Run).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* BLOCO 1: Canais de Entrada (Recepção Gmail & Direct Instagram @affonsotech) */}
      <section className="flex flex-col gap-3 border-b border-slate-800/80 pb-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#070C14] p-1">
          <button
            type="button"
            onClick={() => setIntakeTab('gmail')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
              intakeTab === 'gmail'
                ? 'bg-[#121D2F] text-cyan-300 ring-1 ring-inset ring-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Recepção Gmail</span>
            {unseenEmails.length > 0 && (
              <span className="font-mono text-[11px] text-amber-300">({unseenEmails.length})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setIntakeTab('instagram')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
              intakeTab === 'instagram'
                ? 'bg-[#121D2F] text-pink-300 ring-1 ring-inset ring-pink-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Instagram className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Direct Instagram</span>
            {unansweredInstagram.length > 0 && (
              <span className="font-mono text-[11px] text-amber-300">
                ({unansweredInstagram.length})
              </span>
            )}
          </button>
        </div>

        {intakeTab === 'gmail' ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-100">
                  <Mail
                    className={`h-4 w-4 shrink-0 ${
                      !receptionOpen
                        ? 'text-slate-400'
                        : unseenEmails.length > 0
                        ? 'text-amber-400'
                        : 'text-cyan-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>1. Caixa de Entrada da Recepção</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {receptionOpen
                    ? `${
                        activeReceptionist === 'recepcao2' ? 'Recepcionista 2' : 'Recepcionista 1'
                      } (07h–21h) · Apenas inéditos`
                    : 'Fechada (21h–07h) · Fila aguarda retorno às 07h'}
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenReceptionModal}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
              >
                Histórico ({processedCount})
              </button>
            </div>

        {/* Gmail Status Row */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070C14] px-3 py-2 text-xs">
          <span className="truncate text-slate-300">
            {gmailConnected
              ? `Gmail: ${gmailEmail ?? 'Conectado'}`
              : 'Gmail: Aguardando conexão ou simulação'}
          </span>
          {gmailConnected ? (
            <button
              type="button"
              onClick={() => void onRefreshInbox()}
              disabled={isFetchingInbox}
              className="inline-flex items-center gap-1 font-medium text-cyan-300 hover:text-cyan-200 disabled:opacity-50 shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetchingInbox ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Ler</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onConnectGmail()}
              className="font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
            >
              Conectar Gmail
            </button>
          )}
        </div>

        {/* Unseen Emails Only */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">E-mails não vistos</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                unseenEmails.length > 0 ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {unseenEmails.length === 0 ? 'Inbox Zero' : `${unseenEmails.length} pendente(s)`}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-md border border-slate-800/80 bg-[#070C14] px-2.5 py-1.5 text-[11px]">
            <span className="font-mono text-slate-400">{geminiModel}</span>
            <span
              className={`font-semibold ${
                triageStatus === 'running'
                  ? 'text-cyan-300'
                  : triageStatus === 'completed'
                  ? 'text-emerald-400'
                  : triageStatus === 'error'
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              {triageStatus === 'running'
                ? 'Chamando API Gemini...'
                : triageStatus === 'completed'
                ? 'Concluído'
                : triageStatus === 'error'
                ? 'Erro de API'
                : 'Pronto'}
            </span>
          </div>

          {(triageError || inboxError) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-rose-300">Erro de API</p>
                <p className="break-words leading-snug">{triageError || inboxError}</p>
              </div>
            </div>
          )}

          {manualEmergencyNotice && (
            <div
              role="status"
              className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs font-medium text-amber-200"
            >
              {manualEmergencyNotice}
            </div>
          )}

          {unseenEmails.length > 0 && (
            <ul className="flex max-h-[132px] flex-col gap-1.5 overflow-y-auto">
              {unseenEmails.map((email) => (
                <li
                  key={email.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-[#09101C] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-100">{email.subject}</p>
                    <p className="truncate text-[11px] text-slate-400">{email.sender}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isTriagingQueue}
                    onClick={() => void onTriageQueuedEmail(email.id)}
                    title={
                      receptionOpen
                        ? 'Triar e-mail inédito agora'
                        : 'Triagem Manual de Emergência (21h–07h)'
                    }
                    className="rounded-md bg-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50 shrink-0"
                  >
                    {isTriagingQueue ? 'Triando...' : receptionOpen ? 'Triar' : 'Triar (Emergência)'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Simulate Arrival + Optional Real Email Paste */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={isTriagingQueue}
            onClick={() => void onSimulateArrival()}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            {isTriagingQueue ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Recepção triando e encaminhando...</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simular Chegada de Novo E-mail</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowPasteEmail((prev) => !prev)}
            className="inline-flex items-center justify-between rounded-lg border border-slate-800 bg-[#070C14] px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100"
          >
            <span>Colar e-mail real recebido (opcional)</span>
            {showPasteEmail ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
          </button>

          {showPasteEmail && (
            <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-[#070C14] p-3">
              <input
                type="text"
                maxLength={300}
                value={pasteSender}
                onChange={(e) => setPasteSender(e.target.value)}
                placeholder="Remetente (ex: cliente@empresa.com.br)"
                className="rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="text"
                maxLength={300}
                value={pasteSubject}
                onChange={(e) => setPasteSubject(e.target.value)}
                placeholder="Assunto do e-mail"
                className="rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <textarea
                rows={3}
                maxLength={8000}
                value={pasteBody}
                onChange={(e) => setPasteBody(e.target.value)}
                placeholder="Cole o conteúdo do e-mail real..."
                className="w-full resize-y rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={pasteBody.trim().length < 5 || isTriagingQueue}
                onClick={() => void handlePasteSubmit()}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enviar para Triagem da Recepção</span>
              </button>
            </div>
          )}
        </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-100">
                  <Instagram className="h-4 w-4 text-pink-400 shrink-0" aria-hidden="true" />
                  <span>1. Direct Instagram @affonsotech</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {receptionOpen
                    ? `${AGENT_SHORT_LABELS[activeSocialOcc.primary]} (07h–21h) · Deduplicação ativa`
                    : 'Fora do turno (21h–07h) · Fila aguarda 07h ou resposta manual'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onOpenDesk(activeSocialDesk)}
                className="text-xs font-medium text-pink-300 hover:text-pink-200 whitespace-nowrap shrink-0"
              >
                Mesa Social ({answeredInstagramCount})
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Directs &amp; Comentários não respondidos</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    unansweredInstagram.length > 0 ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {unansweredInstagram.length === 0
                    ? `Caixa zerada (${answeredInstagramCount} resp.)`
                    : `${unansweredInstagram.length} pendente(s)`}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-md border border-slate-800/80 bg-[#070C14] px-2.5 py-1.5 text-[11px]">
                <span className="font-mono text-slate-400">{geminiModel} · Social + Comercial</span>
                <span
                  className={`font-semibold ${
                    instagramStatus === 'running'
                      ? 'text-pink-300'
                      : instagramStatus === 'completed'
                      ? 'text-emerald-400'
                      : instagramStatus === 'error'
                      ? 'text-rose-400'
                      : 'text-slate-400'
                  }`}
                >
                  {instagramStatus === 'running'
                    ? 'Chamando API Gemini...'
                    : instagramStatus === 'completed'
                    ? 'Concluído'
                    : instagramStatus === 'error'
                    ? 'Erro de API'
                    : 'Pronto'}
                </span>
              </div>

              {instagramFeedback && (
                <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/25 px-3 py-2 text-xs text-emerald-200">
                  {instagramFeedback}
                </div>
              )}

              {instagramError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-semibold text-rose-300">Erro de API ({geminiModel})</p>
                    <p className="break-words leading-snug">{instagramError}</p>
                  </div>
                </div>
              )}

              {unansweredInstagram.length > 0 && (
                <ul className="flex max-h-[136px] flex-col gap-1.5 overflow-y-auto">
                  {unansweredInstagram.map((msg) => (
                    <li
                      key={msg.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-pink-500/35 bg-[#09101C] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-pink-300">{msg.authorHandle}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            · {msg.sender_id}
                          </span>
                          <span className="text-[10px] text-amber-300">· Não respondida</span>
                        </div>
                        <p className="truncate text-[11px] text-slate-200">{msg.text}</p>
                      </div>
                      <button
                        type="button"
                        disabled={isTriagingInstagram}
                        onClick={() => void onProcessInstagramMessage(msg.id)}
                        className="rounded-md bg-pink-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-pink-300 disabled:opacity-50 shrink-0"
                      >
                        {isTriagingInstagram
                          ? 'Atendendo...'
                          : receptionOpen
                          ? 'Responder'
                          : 'Responder (Plantão)'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={isTriagingInstagram}
                onClick={() => void onSimulateInstagramArrival()}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-pink-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-pink-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isTriagingInstagram ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Social + Comercial + Técnico atendendo...</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="truncate">Simular Direct de Cliente (PC/Impressora)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowPasteInsta((prev) => !prev)}
                className="inline-flex items-center justify-between rounded-lg border border-slate-800 bg-[#070C14] px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100"
              >
                <span>Colar mensagem real do Instagram</span>
                {showPasteInsta ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                )}
              </button>

              {showPasteInsta && (
                <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-[#070C14] p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={instaHandle}
                      onChange={(e) => setInstaHandle(e.target.value)}
                      placeholder="@usuario"
                      className="rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                    />
                    <select
                      value={instaChannel}
                      onChange={(e) => setInstaChannel(e.target.value as InstagramChannel)}
                      aria-label="Canal do Instagram"
                      className="rounded-md border border-slate-700/80 bg-[#060A11] px-2 py-1.5 text-xs text-slate-100 focus:border-pink-400 focus:outline-none"
                    >
                      <option value="direct">Direct</option>
                      <option value="comentario">Comentário</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    maxLength={256}
                    value={instaSenderId}
                    onChange={(e) => setInstaSenderId(e.target.value)}
                    placeholder="sender_id do cliente (opcional, ex: ig_994821)"
                    className="rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                  />
                  {instaChannel === 'comentario' && (
                    <input
                      type="text"
                      maxLength={128}
                      value={instaPostId}
                      onChange={(e) => setInstaPostId(e.target.value)}
                      placeholder="instagram.post_id / media_id (obrigatório para responder comentário no Make)"
                      className="rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                    />
                  )}
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={instaText}
                    onChange={(e) => setInstaText(e.target.value)}
                    placeholder="Cole a mensagem ou comentário real recebido no @affonsotech..."
                    className="w-full resize-y rounded-md border border-slate-700/80 bg-[#060A11] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={instaText.trim().length < 3 || isTriagingInstagram}
                    onClick={() => void handleInstaPasteSubmit()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-pink-500/45 bg-pink-500/15 px-3 py-1.5 text-xs font-semibold text-pink-200 hover:bg-pink-500/25 disabled:opacity-40"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Enviar para Social Media (@affonsotech)</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* BLOCO 2: Radar dos Pesquisadores */}
      <section className="flex flex-col gap-2.5 border-b border-slate-800/80 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-100">
              <Radar
                className={`h-4 w-4 text-cyan-400 shrink-0 ${isNewsScanning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>2. Radar dos Pesquisadores</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {AGENT_SHORT_LABELS[activeResearcherOcc.primary]} · Fóruns abertos 24h (a cada 3h)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenDesk(activeResearcherDesk)}
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
          >
            Ver Pautas
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070C14] px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <Clock className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>Próxima busca automática:</span>
          </span>
          <span className="font-mono font-semibold tabular-nums text-cyan-300">
            {isNewsScanning ? 'Vasculhando...' : formatCountdown(newsCountdownSeconds)}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onTriggerNewsScan}
            disabled={isNewsScanning || isGeneratingAlignment || isRunning}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isNewsScanning ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {isNewsScanning
                ? 'Vasculhando Fóruns Abertos...'
                : 'Forçar Varredura em Fóruns Agora'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerAlignmentClass}
            disabled={isGeneratingAlignment || isNewsScanning}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isGeneratingAlignment ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span className="truncate">Pesquisando Affonso Tech &amp; Gerando Aula...</span>
              </>
            ) : (
              <>
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Pesquisar Affonso Tech &amp; Aula p/ Equipe</span>
              </>
            )}
          </button>
        </div>

        {alignmentError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold text-rose-300">Erro na Aula Affonso Tech ({geminiModel})</p>
              <p className="break-words leading-snug">{alignmentError}</p>
            </div>
          </div>
        )}

        {alignmentGuide && (
          <div className="rounded-lg border border-amber-500/35 bg-[#131008] p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Aula da Equipe ({alignmentGuide.diretrizesPorCargo.length} cargos)</span>
              </span>
              <button
                type="button"
                onClick={() => onOpenDesk(activeResearcherDesk)}
                className="font-semibold text-amber-200 hover:text-amber-100 underline underline-offset-2 shrink-0"
              >
                Abrir Aula
              </button>
            </div>
            <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
              {alignmentGuide.posicionamentoMarca}
            </p>
          </div>
        )}

        {runningSummary ? (
          <div className="flex items-center gap-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Chamando API Gemini ({geminiModel}) — {runningSummary}
            </span>
          </div>
        ) : (newsScanError || pipelineError) ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold text-rose-300">Erro de API ({geminiModel})</p>
              <p className="break-words leading-snug">{newsScanError || pipelineError}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between rounded-md border border-slate-800/80 bg-[#070C14] px-2.5 py-1.5 text-[11px]">
              <span className="font-mono text-slate-400">{geminiModel} + Google Search</span>
              <span
                className={`font-semibold ${
                  newsScanStatus === 'running'
                    ? 'text-cyan-300'
                    : newsScanStatus === 'completed'
                    ? 'text-emerald-400'
                    : newsScanStatus === 'error'
                    ? 'text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                {newsScanStatus === 'running'
                  ? 'Chamando API Gemini...'
                  : newsScanStatus === 'completed'
                  ? 'Concluído'
                  : newsScanStatus === 'error'
                  ? 'Erro de API'
                  : 'Pronto'}
              </span>
            </div>
            {newsScanData?.highlights[0] && (
              <div className="rounded-lg border border-slate-800/80 bg-[#070C14] px-3 py-2 text-xs">
                <p className="text-[11px] font-medium text-cyan-400">
                  Último radar ({newsScanData.highlights[0].fonteForum || newsScanData.highlights[0].categoria}):
                </p>
                <p className="mt-0.5 truncate text-slate-200">
                  {newsScanData.highlights[0].titulo}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* BLOCO 3: Entregas Geradas & Envio Automático */}
      <section className="flex flex-1 flex-col gap-2.5 min-h-[180px]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-100">
            <Inbox className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>3. Entregas Prontas para Aprovação</span>
          </h2>
          <span className="font-mono text-xs font-semibold tabular-nums text-emerald-300">
            {deliveries.length}
          </span>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#070C14] px-3 py-1.5 text-[11px]">
          <span className="text-slate-300">
            Envio Automático após aprovação/geração{' '}
            {webhookAutoSend && isWebhookConfigured && (
              <strong className="text-emerald-400">· Ativo (0 cliques)</strong>
            )}
          </span>
          <input
            type="checkbox"
            checked={webhookAutoSend}
            onChange={(e) => onToggleWebhookAutoSend(e.target.checked)}
            className="h-3.5 w-3.5 accent-emerald-400"
          />
        </label>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 max-h-[340px]">
          {deliveries.length === 0 ? (
            <div className="rounded-lg border border-slate-800/80 bg-[#070C14] p-4 text-xs text-slate-400 leading-relaxed">
              Nenhuma entrega finalizada ainda. Simule um e-mail na Recepção, um Direct no Instagram ou gere a Aula Affonso Tech para a equipe gerar e disparar entregas automaticamente.
            </div>
          ) : (
            deliveries.map((delivery) => {
              const whStatus = delivery.webhookState?.status ?? 'idle';
              return (
                <article
                  key={delivery.id}
                  className="rounded-lg border border-slate-800 bg-[#070C14] p-3 space-y-2 transition-colors hover:border-slate-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          delivery.kind === 'reels'
                            ? 'text-cyan-400'
                            : delivery.kind === 'instagram'
                            ? 'text-pink-400'
                            : delivery.kind === 'alinhamento'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {delivery.kind === 'instagram' && (
                          <Instagram className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        {delivery.kind === 'alinhamento' && (
                          <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {delivery.kind === 'reels'
                            ? 'Roteiro Reels + Legenda'
                            : delivery.kind === 'instagram'
                            ? 'Direct Instagram'
                            : delivery.kind === 'alinhamento'
                            ? 'Aula Affonso Tech · Alinhamento'
                            : 'Diagnóstico / Orçamento'}
                        </span>
                      </span>
                      <h3 className="truncate text-xs font-semibold text-slate-100">
                        {delivery.title}
                      </h3>
                      <p className="truncate text-[11px] text-slate-400">
                        {delivery.sourceLabel} · {delivery.createdAt}
                      </p>
                      {(delivery.agentLabel || delivery.decisionLabel) && (
                        <div className="mt-1 space-y-0.5 text-[11px]">
                          {delivery.agentLabel && (
                            <p className="truncate text-cyan-300">
                              <span className="text-slate-500">Agente IA:</span> {delivery.agentLabel}
                            </p>
                          )}
                          {delivery.decisionLabel && (
                            <p className="truncate text-slate-300">
                              <span className="text-slate-500">Decisão:</span> {delivery.decisionLabel}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300 line-clamp-2">
                    {delivery.previewText}
                  </p>

                  {whStatus === 'sending' && (
                    <div className="flex items-center gap-1.5 rounded-md border border-cyan-500/35 bg-cyan-950/30 px-2.5 py-1.5 text-[11px] text-cyan-200">
                      <Loader2 className="h-3 w-3 animate-spin shrink-0" aria-hidden="true" />
                      <span>{delivery.webhookState?.message || 'Disparando automaticamente via Webhook...'}</span>
                    </div>
                  )}

                  {whStatus === 'sent' && delivery.webhookState?.message && (
                    <div className="rounded-md border border-emerald-500/35 bg-emerald-950/30 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300">
                      {delivery.webhookState.message}
                    </div>
                  )}

                  {whStatus === 'error' && delivery.webhookState?.message && (
                    <div
                      role="alert"
                      className="rounded-md border border-rose-500/35 bg-rose-950/30 px-2.5 py-1.5 text-[11px] text-rose-200 break-words"
                    >
                      {delivery.webhookState.message}
                    </div>
                  )}

                  {delivery.whatsappEscalation && (
                    <div
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] space-y-1 break-words ${
                        delivery.whatsappEscalation.status === 'sent'
                          ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                          : delivery.whatsappEscalation.status === 'sending' ||
                            delivery.whatsappEscalation.status === 'pending' ||
                            delivery.whatsappEscalation.status === 'processing'
                          ? 'border-cyan-500/35 bg-cyan-950/30 text-cyan-200'
                          : delivery.whatsappEscalation.status === 'duplicate_skipped' ||
                            delivery.whatsappEscalation.status === 'unconfigured'
                          ? 'border-amber-500/40 bg-amber-950/25 text-amber-200'
                          : 'border-rose-500/35 bg-rose-950/30 text-rose-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          {(delivery.whatsappEscalation.status === 'sending' ||
                            delivery.whatsappEscalation.status === 'pending' ||
                            delivery.whatsappEscalation.status === 'processing') && (
                            <Loader2 className="h-3 w-3 animate-spin shrink-0" aria-hidden="true" />
                          )}
                          <span>WhatsApp: {delivery.whatsappEscalation.status}</span>
                        </span>
                        {delivery.whatsappEscalation.origem && (
                          <span className="font-mono text-[10px] uppercase text-slate-300">
                            origem: {delivery.whatsappEscalation.origem}
                          </span>
                        )}
                      </div>
                      <p className="leading-snug">{delivery.whatsappEscalation.message}</p>
                      {delivery.whatsappEscalation.dedupeKey && (
                        <p className="font-mono text-[10px] text-slate-300/90 break-all">
                          dedupeKey: {delivery.whatsappEscalation.dedupeKey}
                        </p>
                      )}
                      {delivery.whatsappEscalation.attempts && delivery.whatsappEscalation.attempts > 1 && (
                        <p className="font-mono text-[10px] text-slate-300/90">
                          Tentativas: {delivery.whatsappEscalation.attempts}/3
                        </p>
                      )}
                      {delivery.whatsappEscalation.reason &&
                        (delivery.whatsappEscalation.status === 'duplicate_skipped' ||
                          delivery.whatsappEscalation.status === 'failed' ||
                          delivery.whatsappEscalation.status === 'error') && (
                          <p className="text-[10px] leading-snug opacity-95">
                            Motivo: {delivery.whatsappEscalation.reason}
                          </p>
                        )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyDelivery(delivery)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        delivery.kind === 'instagram'
                          ? 'border-pink-500/40 bg-pink-500/15 text-pink-100 hover:bg-pink-500/25'
                          : delivery.kind === 'alinhamento'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                          : 'border-slate-700 bg-[#0B111C] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300'
                      }`}
                    >
                      {copiedDeliveryId === delivery.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span className="text-emerald-300">Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>

                    {whStatus !== 'sent' && whStatus !== 'sending' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isWebhookConfigured) {
                            setShowWebhookConfig(true);
                            return;
                          }
                          void onSendDeliveryWebhook(delivery);
                        }}
                        title={
                          isWebhookConfigured
                            ? 'Enviar/Reenviar payload JSON para o Webhook'
                            : 'Clique para configurar a URL do Webhook no topo do painel'
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
                      >
                        <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {whStatus === 'error' ? 'Reenviar (Webhook)' : 'Enviar Agora (Webhook)'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenDelivery(delivery)}
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Detalhes</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {whatsappDeliveries.length > 0 && (
          <div className="rounded-lg border border-slate-800/90 bg-[#070C14] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-emerald-300">
                Auditoria WhatsApp Comercial (Idempotência)
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {whatsappDeliveries.length} reg.
              </span>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
              {whatsappDeliveries.slice(0, 8).map((rec, idx) => (
                <div
                  key={`${rec.dedupeKey}-${rec.updatedAt}-${idx}`}
                  className="rounded border border-slate-800/80 bg-[#05080F] px-2 py-1.5 text-[10px] space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-300">
                      {rec.origem} · {rec.cliente.slice(0, 26)}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        rec.status === 'sent'
                          ? 'text-emerald-300'
                          : rec.status === 'duplicate_skipped'
                          ? 'text-amber-300'
                          : rec.status === 'failed'
                          ? 'text-rose-300'
                          : 'text-cyan-300'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-slate-400 break-all">
                    {rec.dedupeKey}
                  </p>
                  {rec.reason && (
                    <p
                      className={`leading-snug ${
                        rec.status === 'duplicate_skipped' ? 'text-amber-200/90' : 'text-rose-200/90'
                      }`}
                    >
                      Motivo: {rec.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
