import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { ApiError } from '../lib/api'
import {
  aiChatApi,
  buildChatHistory,
  formatChatTimestamp,
  MAX_CHAT_MESSAGE_LENGTH,
} from '../lib/aiChat'
import { useFeatures } from '../lib/features'
import { useToast } from '../components/ui/Toast'
import { Card, ConfirmDialog, EmptyState, Spinner } from '../components/ui/Feedback'
import { Modal } from '../components/ui/Modal'
import { TrashButton } from '../components/ui/TrashButton'
import { ChatBlocks } from '../components/chat/ChatBlocks'
import type {
  AiChatBlock,
  AiChatConversation,
  AiChatSseEvent,
  AiChatStoredMessage,
} from '../types'

type MessageStatus = 'streaming' | 'completed' | 'aborted' | 'error'

interface ToolActivity {
  id: string
  name: string
  label: string
  status: 'running' | 'ok' | 'error'
  summary?: string
  durationMs?: number
}

interface ChatItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  blocks: AiChatBlock[]
  tools: ToolActivity[]
  status: MessageStatus
  error?: string
}

const SUGGESTIONS = [
  '¿Cuánto facturamos este mes comparado con el mes anterior?',
  '¿Qué servicios son los más pedidos este mes?',
  '¿Qué días y horarios tienen más demanda?',
  '¿Qué clientes no vienen hace más de 60 días?',
]

function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}-${random}`
}

function parseBlocks(value: unknown): AiChatBlock[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is AiChatBlock => {
    if (!item || typeof item !== 'object') return false
    const record = item as { type?: unknown }
    return typeof record.type === 'string'
  })
}

function mapStoredMessage(message: AiChatStoredMessage): ChatItem {
  const status: MessageStatus =
    message.status === 'aborted'
      ? 'aborted'
      : message.status === 'error'
        ? 'error'
        : 'completed'
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    blocks: parseBlocks(message.blocks),
    tools: [],
    status,
    ...(status === 'error' && !message.content
      ? { error: 'La respuesta no se completó.' }
      : {}),
  }
}

export default function Assistant() {
  const { toast } = useToast()
  const { hasFeature, loading: featuresLoading } = useFeatures()

  const [conversations, setConversations] = useState<AiChatConversation[]>([])
  const [conversationsLoading, setConversationsLoading] = useState(true)
  const [conversationsError, setConversationsError] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [persistenceAvailable, setPersistenceAvailable] = useState(true)

  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatItem[]>([])
  const [loadingConversation, setLoadingConversation] = useState(false)

  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<AiChatConversation | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const shouldStickToBottom = useRef(true)

  const featureAvailable = !featuresLoading && hasFeature('ai_chat')

  useEffect(() => {
    if (featuresLoading) return
    if (!featureAvailable) {
      setConversationsLoading(false)
      return
    }

    let cancelled = false
    setConversationsLoading(true)
    aiChatApi
      .listConversations()
      .then((res) => {
        if (cancelled) return
        setConversations(res.items)
        setNextCursor(res.nextCursor)
        setPersistenceAvailable(true)
        setConversationsError(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 404) {
          setPersistenceAvailable(false)
          setConversations([])
          setNextCursor(null)
        } else {
          setConversationsError(
            error instanceof Error ? error.message : 'No se pudo cargar el historial',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setConversationsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [featuresLoading, featureAvailable])

  const refreshConversations = useCallback(async () => {
    if (!persistenceAvailable) return
    try {
      const res = await aiChatApi.listConversations()
      setConversations(res.items)
      setNextCursor(res.nextCursor)
      setConversationsError(null)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setPersistenceAvailable(false)
        setConversations([])
        setNextCursor(null)
      }
    }
  }, [persistenceAvailable])

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !shouldStickToBottom.current) return
    el.scrollTop = el.scrollHeight
  }, [messages])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  function onMessagesScroll() {
    const el = scrollRef.current
    if (!el) return
    shouldStickToBottom.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  function focusComposer() {
    window.setTimeout(() => textareaRef.current?.focus(), 0)
  }

  function startNewConversation() {
    if (streaming) abortRef.current?.abort()
    setConversationId(null)
    setMessages([])
    setInput('')
    setHistoryOpen(false)
    shouldStickToBottom.current = true
    focusComposer()
  }

  async function openConversation(id: string) {
    if (streaming) abortRef.current?.abort()
    setHistoryOpen(false)
    setLoadingConversation(true)
    try {
      const res = await aiChatApi.getConversationMessages(id)
      setConversationId(res.id)
      setMessages(
        res.messages
          .filter(
            (message): message is AiChatStoredMessage & { role: 'user' | 'assistant' } =>
              message.role === 'user' || message.role === 'assistant',
          )
          .map(mapStoredMessage),
      )
      shouldStickToBottom.current = true
    } catch (error) {
      toast(
        error instanceof Error ? error.message : 'No se pudo abrir la conversación',
        'error',
      )
      if (error instanceof ApiError && error.status === 404) {
        void refreshConversations()
      }
    } finally {
      setLoadingConversation(false)
    }
  }

  async function loadMoreConversations() {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await aiChatApi.listConversations(nextCursor)
      setConversations((prev) => {
        const seen = new Set(prev.map((conversation) => conversation.id))
        return [...prev, ...res.items.filter((item) => !seen.has(item.id))]
      })
      setNextCursor(res.nextCursor)
    } catch (error) {
      toast(
        error instanceof Error ? error.message : 'No se pudo cargar el historial',
        'error',
      )
    } finally {
      setLoadingMore(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await aiChatApi.deleteConversation(deleteTarget.id)
      setConversations((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      if (conversationId === deleteTarget.id) {
        setConversationId(null)
        setMessages([])
      }
      toast('Conversación eliminada')
      setDeleteTarget(null)
    } catch (error) {
      toast(
        error instanceof Error ? error.message : 'No se pudo eliminar la conversación',
        'error',
      )
    } finally {
      setDeleting(false)
    }
  }

  function updateAssistant(
    assistantId: string,
    updater: (item: ChatItem) => ChatItem,
  ) {
    setMessages((prev) =>
      prev.map((message) =>
        message.id === assistantId ? updater(message) : message,
      ),
    )
  }

  async function send(rawMessage?: string) {
    const text = (rawMessage ?? input).trim()
    if (!text || streaming) return
    if (text.length > MAX_CHAT_MESSAGE_LENGTH) {
      toast(
        `El mensaje no puede superar los ${MAX_CHAT_MESSAGE_LENGTH} caracteres`,
        'error',
      )
      return
    }

    const completedTurns: { role: 'user' | 'assistant'; content: string }[] = []
    for (let index = 0; index < messages.length; index += 1) {
      const message = messages[index]
      if (!message || message.role !== 'user') continue
      const reply = messages[index + 1]
      if (
        reply &&
        reply.role === 'assistant' &&
        reply.status === 'completed' &&
        reply.content.trim().length > 0
      ) {
        completedTurns.push(
          { role: 'user', content: message.content },
          { role: 'assistant', content: reply.content },
        )
      }
    }
    const history = buildChatHistory(completedTurns)

    const userItem: ChatItem = {
      id: newId('user'),
      role: 'user',
      content: text,
      blocks: [],
      tools: [],
      status: 'completed',
    }
    const assistantId = newId('assistant')
    const assistantItem: ChatItem = {
      id: assistantId,
      role: 'assistant',
      content: '',
      blocks: [],
      tools: [],
      status: 'streaming',
    }

    const requestConversationId = conversationId
    setMessages((prev) => [...prev, userItem, assistantItem])
    setInput('')
    setStreaming(true)
    shouldStickToBottom.current = true

    const controller = new AbortController()
    abortRef.current = controller

    const handleEvent = (event: AiChatSseEvent) => {
      if (controller.signal.aborted) return

      switch (event.type) {
        case 'start': {
          setConversationId(event.data.conversationId)
          break
        }
        case 'text_delta': {
          const { text: delta } = event.data
          updateAssistant(assistantId, (message) => ({
            ...message,
            content: message.content + delta,
          }))
          break
        }
        case 'tool_started': {
          const { toolUseId, name, label } = event.data
          updateAssistant(assistantId, (message) => ({
            ...message,
            tools: message.tools.some((tool) => tool.id === toolUseId)
              ? message.tools
              : [
                  ...message.tools,
                  { id: toolUseId, name, label, status: 'running' },
                ],
          }))
          break
        }
        case 'tool_result_summary': {
          const { toolUseId, name, status, summary, durationMs } = event.data
          updateAssistant(assistantId, (message) => {
            const existing = message.tools.find((tool) => tool.id === toolUseId)
            const next: ToolActivity = {
              id: toolUseId,
              name,
              label: existing?.label ?? name,
              status,
              summary,
              durationMs,
            }
            return {
              ...message,
              tools: existing
                ? message.tools.map((tool) =>
                    tool.id === toolUseId ? next : tool,
                  )
                : [...message.tools, next],
            }
          })
          break
        }
        case 'blocks': {
          const newBlocks = event.data.blocks
          updateAssistant(assistantId, (message) => ({
            ...message,
            blocks: [...message.blocks, ...newBlocks],
          }))
          break
        }
        case 'error': {
          const { message: errorMessage } = event.data
          updateAssistant(assistantId, (message) => ({
            ...message,
            status: 'error',
            error: errorMessage,
          }))
          break
        }
        case 'done': {
          const { finishReason } = event.data
          updateAssistant(assistantId, (message) => {
            const status: MessageStatus =
              finishReason === 'completed'
                ? 'completed'
                : finishReason === 'aborted'
                  ? 'aborted'
                  : 'error'
            const error =
              status === 'error' && !message.error
                ? 'No se pudo completar la consulta.'
                : message.error
            return {
              ...message,
              status,
              ...(error ? { error } : {}),
              tools: message.tools.map((tool) =>
                tool.status === 'running'
                  ? { ...tool, status: 'error' as const, summary: 'No se completó' }
                  : tool,
              ),
            }
          })
          break
        }
      }
    }

    try {
      await aiChatApi.sendMessage(
        {
          message: text,
          ...(requestConversationId ? { conversationId: requestConversationId } : {}),
          ...(history.length > 0 ? { history } : {}),
        },
        handleEvent,
        controller.signal,
      )
    } catch (error) {
      if (controller.signal.aborted) {
        updateAssistant(assistantId, (message) => ({
          ...message,
          status: 'aborted',
          tools: message.tools.map((tool) =>
            tool.status === 'running'
              ? { ...tool, status: 'error' as const, summary: 'Cancelado' }
              : tool,
          ),
        }))
      } else {
        const errorMessage =
          error instanceof Error ? error.message : 'No se pudo completar la consulta.'
        updateAssistant(assistantId, (message) => ({
          ...message,
          status: 'error',
          error: errorMessage,
          tools: message.tools.map((tool) =>
            tool.status === 'running'
              ? { ...tool, status: 'error' as const, summary: 'No se completó' }
              : tool,
          ),
        }))
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setStreaming(false)
      updateAssistant(assistantId, (message) =>
        message.status === 'streaming'
          ? { ...message, status: 'aborted' }
          : message,
      )
      void refreshConversations()
    }
  }

  function stop() {
    abortRef.current?.abort()
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void send()
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      !streaming
    ) {
      event.preventDefault()
      void send()
    }
  }

  function applySuggestion(prompt: string) {
    setInput(prompt)
    window.setTimeout(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(prompt.length, prompt.length)
    }, 0)
  }

  if (featuresLoading) {
    return <Spinner label="Cargando funciones…" />
  }

  if (!featureAvailable) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <EmptyState
          title="Asistente IA no disponible"
          subtitle="Esta función requiere estar licenciada y habilitada en la instalación. Contactá al administrador si querés activarla."
        />
      </div>
    )
  }

  const activeConversation = conversations.find(
    (conversation) => conversation.id === conversationId,
  )

  const conversationListProps = {
    conversations,
    activeId: conversationId,
    loading: conversationsLoading,
    error: conversationsError,
    persistenceAvailable,
    nextCursor,
    loadingMore,
    onSelect: (id: string) => void openConversation(id),
    onDelete: (conversation: AiChatConversation) => setDeleteTarget(conversation),
    onNew: startNewConversation,
    onLoadMore: () => void loadMoreConversations(),
  }

  return (
    <div className="flex h-[calc(100svh-7.75rem)] min-h-[34rem] flex-col lg:h-[calc(100svh-8.75rem)]">
      <Card className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-72 shrink-0 flex-col border-r border-line bg-[#f7faf9] lg:flex">
          <ConversationPanel {...conversationListProps} />
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
            <div className="min-w-0 flex-1">
              <h1 className="m-0 font-[Petrona,serif] text-xl font-medium tracking-tight text-ink">
                Asistente IA
              </h1>
              <p className="truncate text-xs text-muted">
                {activeConversation?.title ??
                  'Consultas de solo lectura sobre turnos, caja, clientes y servicios'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-paper px-3 text-xs font-semibold text-ink hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field lg:hidden"
            >
              <HistoryIcon />
              Historial
            </button>
            <button
              type="button"
              onClick={startNewConversation}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-paper px-3 text-xs font-semibold text-ink hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field lg:hidden"
            >
              <PlusIcon />
              Nueva
            </button>
          </header>

          <div
            ref={scrollRef}
            onScroll={onMessagesScroll}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
            role="log"
            aria-live="polite"
            aria-busy={streaming}
          >
            {loadingConversation ? (
              <Spinner label="Cargando conversación…" />
            ) : messages.length === 0 ? (
              <WelcomeState onPick={applySuggestion} disabled={streaming} />
            ) : (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
                {messages.map((message) => (
                  <MessageRow key={message.id} message={message} />
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={onSubmit}
            className="border-t border-line bg-paper px-4 py-3 sm:px-6"
          >
            <div className="mx-auto flex w-full max-w-3xl items-end gap-2">
              <label htmlFor="ai-chat-input" className="sr-only">
                Escribí tu consulta
              </label>
              <textarea
                id="ai-chat-input"
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onInputKeyDown}
                placeholder={
                  streaming
                    ? 'La respuesta está en curso…'
                    : 'Preguntá sobre turnos, ingresos, clientes o servicios…'
                }
                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                className="max-h-40 min-h-10 flex-1 resize-none rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted outline-none transition-colors focus:border-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field"
                aria-describedby="ai-chat-hint"
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={stop}
                  aria-label="Detener respuesta"
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface-2 text-ink hover:bg-[#dce7e3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-field/30"
                >
                  <StopIcon />
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Enviar mensaje"
                  disabled={!input.trim()}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent bg-field text-sheet hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-field/40 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <SendIcon />
                </button>
              )}
            </div>
            <div className="mx-auto mt-2 flex w-full max-w-3xl items-center justify-between gap-3 text-[11px] text-muted">
              <span id="ai-chat-hint">
                Enter para enviar · Shift+Enter para nueva línea
              </span>
              <span
                className={
                  input.length > MAX_CHAT_MESSAGE_LENGTH - 100
                    ? 'text-[#6e2424]'
                    : ''
                }
              >
                {input.length}/{MAX_CHAT_MESSAGE_LENGTH}
              </span>
            </div>
          </form>
        </section>
      </Card>

      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Conversaciones"
      >
        <div className="flex max-h-[60vh] min-h-[16rem] flex-col">
          <ConversationPanel {...conversationListProps} />
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title="Eliminar conversación"
        message={`¿Eliminar "${deleteTarget?.title ?? 'esta conversación'}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        loading={deleting}
      />
    </div>
  )
}

function ConversationPanel({
  conversations,
  activeId,
  loading,
  error,
  persistenceAvailable,
  nextCursor,
  loadingMore,
  onSelect,
  onDelete,
  onNew,
  onLoadMore,
}: {
  conversations: AiChatConversation[]
  activeId: string | null
  loading: boolean
  error: string | null
  persistenceAvailable: boolean
  nextCursor: string | null
  loadingMore: boolean
  onSelect: (id: string) => void
  onDelete: (conversation: AiChatConversation) => void
  onNew: () => void
  onLoadMore: () => void
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-3">
        <button
          type="button"
          onClick={onNew}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-field px-3 text-sm font-semibold text-sheet hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-field/40"
        >
          <PlusIcon />
          Nueva conversación
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Recientes
        </p>
        {loading ? (
          <p className="px-1 py-4 text-xs text-muted">Cargando conversaciones…</p>
        ) : !persistenceAvailable ? (
          <p className="px-1 py-2 text-xs leading-relaxed text-muted">
            El historial no está habilitado en esta instalación. Las conversaciones
            no se guardan al recargar.
          </p>
        ) : error ? (
          <p className="px-1 py-2 text-xs text-[#6e2424]">{error}</p>
        ) : conversations.length === 0 ? (
          <p className="px-1 py-2 text-xs text-muted">
            Todavía no hay conversaciones.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId
              return (
                <li
                  key={conversation.id}
                  className={`flex items-center gap-1 rounded-xl border px-1 ${
                    active
                      ? 'border-line bg-paper'
                      : 'border-transparent hover:bg-surface-2/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    aria-current={active ? 'true' : undefined}
                    className="min-w-0 flex-1 cursor-pointer rounded-lg px-2 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field"
                  >
                    <span className="block truncate text-sm text-ink">
                      {conversation.title || '(Sin título)'}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted">
                      {formatChatTimestamp(conversation.updatedAt)}
                    </span>
                  </button>
                  <TrashButton
                    label="Eliminar conversación"
                    onClick={() => onDelete(conversation)}
                    className="h-7 w-7"
                  />
                </li>
              )
            })}
          </ul>
        )}
        {nextCursor && persistenceAvailable && (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="mt-2 w-full cursor-pointer rounded-lg border border-line bg-paper px-3 py-2 text-xs font-medium text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loadingMore ? 'Cargando…' : 'Cargar más'}
          </button>
        )}
      </div>
      <p className="border-t border-line px-3 py-2 text-[10px] leading-snug text-muted">
        Las conversaciones se conservan según la política de retención de la
        instalación.
      </p>
    </div>
  )
}

function MessageRow({ message }: { message: ChatItem }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-field px-4 py-2.5 text-sm text-sheet">
          {message.content}
        </div>
      </div>
    )
  }

  const waiting =
    message.status === 'streaming' &&
    !message.content &&
    message.blocks.length === 0 &&
    message.tools.length === 0

  return (
    <div className="flex gap-3">
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-brand-950 text-field"
        aria-hidden="true"
      >
        <SparkIcon />
      </div>
      <div className="min-w-0 flex-1">
        {message.tools.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {message.tools.map((tool) => (
              <ToolChip key={tool.id} tool={tool} />
            ))}
          </div>
        )}
        {(message.content || waiting) && (
          <div className="rounded-2xl rounded-tl-md border border-line bg-[#f7faf9] px-4 py-3 text-sm leading-relaxed text-ink">
            {message.content ? (
              <p className="m-0 whitespace-pre-wrap break-words">
                {message.content}
                {message.status === 'streaming' && (
                  <span
                    className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-field align-[-2px]"
                    aria-hidden="true"
                  />
                )}
              </p>
            ) : (
              <span
                className="inline-flex items-center gap-1 py-0.5"
                aria-label="Generando respuesta"
              >
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
              </span>
            )}
          </div>
        )}
        {message.blocks.length > 0 && <ChatBlocks blocks={message.blocks} />}
        {message.error && (
          <p
            role="alert"
            className="mt-2 rounded-xl border border-[#e2b2aa] bg-[#f8e8e4] px-3 py-2 text-xs text-[#6e2424]"
          >
            {message.error}
          </p>
        )}
        {message.status === 'aborted' && !message.error && (
          <p className="mt-2 text-[11px] text-muted">Respuesta detenida.</p>
        )}
      </div>
    </div>
  )
}

function ToolChip({ tool }: { tool: ToolActivity }) {
  const tone =
    tool.status === 'ok'
      ? 'border-line bg-brand-950 text-field'
      : tool.status === 'error'
        ? 'border-[#e2b2aa] bg-[#f8e8e4] text-[#6e2424]'
        : 'border-line bg-surface-2 text-muted'
  const label =
    tool.status === 'running' ? tool.label : (tool.summary ?? tool.label)

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${tone}`}
      title={tool.summary ?? tool.label}
    >
      {tool.status === 'running' ? (
        <span
          className="h-2.5 w-2.5 shrink-0 animate-spin rounded-full border border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : tool.status === 'ok' ? (
        <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0" aria-hidden="true">
          <path
            d="M5 12.5l4.2 4.2L19 7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0" aria-hidden="true">
          <path
            d="M12 7v6M12 16.5v.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
      <span className="truncate">{label}</span>
    </span>
  )
}

function WelcomeState({
  onPick,
  disabled,
}: {
  onPick: (prompt: string) => void
  disabled: boolean
}) {
  return (
    <div className="mx-auto flex h-full w-full max-w-2xl flex-col items-center justify-center gap-6 py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-brand-950 text-field">
        <SparkIcon className="h-5 w-5" />
      </div>
      <div>
        <h2 className="m-0 font-[Petrona,serif] text-2xl font-medium tracking-tight text-ink">
          ¿En qué te ayudo?
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
          Consultá turnos, ingresos, caja, clientes y servicios de tu peluquería.
          El asistente solo lee datos: no modifica turnos ni cobros.
        </p>
      </div>
      <div className="grid w-full gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onPick(prompt)}
            className="rounded-xl border border-line bg-paper px-4 py-3 text-left text-sm text-ink hover:border-field hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field disabled:cursor-not-allowed disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-muted">
        Las respuestas se generan con IA y pueden contener errores. Verificá la
        información importante.
      </p>
    </div>
  )
}

function SparkIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        d="M4 12l16-8-6 8 6 8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <rect
        x="7"
        y="7"
        width="10"
        height="10"
        rx="2"
        fill="currentColor"
      />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

function HistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5M4 4v4.5h4.5M12 8v4l2.5 1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
