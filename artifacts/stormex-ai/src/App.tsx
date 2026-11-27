import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import ReactMarkdown from 'react-markdown';
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getGetConversationMessagesQueryKey,
  getListConversationsQueryKey,
  useCreateConversation,
  useGetChatStatus,
  useGetConversationMessages,
  useListConversations,
  useSendChatMessage,
} from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Bot,
  CalendarDays,
  ChevronDown,
  Info,
  LoaderCircle,
  MapPin,
  Menu,
  MessageSquareText,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

function getApiErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (
      data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof data.error === 'string'
    ) {
      return data.error;
    }
  }

  if (error instanceof Error && error.message.toLowerCase().includes('fetch')) {
    return 'Não foi possível acessar o servidor. Verifique se a API está ativa.';
  }

  return 'Não foi possível concluir a solicitação. Tente novamente.';
}

const stormexEvents = [
  {
    name: 'Tech Connect',
    date: '24 de outubro de 2027',
    shortDate: '24 OUT 2027',
    location: 'Storm Chat',
    visual: 'event-visual-connect',
    tagline: 'Conectando pessoas, ideias e tecnologia.',
  },
  {
    name: 'Innovation Summit',
    date: '8 de novembro de 2027',
    shortDate: '08 NOV 2027',
    location: 'Storm Chat',
    visual: 'event-visual-innovation',
    tagline: 'Um encontro para explorar novas possibilidades.',
  },
];

function containsUpcomingEvents(content: string): boolean {
  const normalized = content.toLowerCase();
  return (
    normalized.includes('24 de outubro de 2027') &&
    normalized.includes('8 de novembro de 2027') &&
    (normalized.includes('eventos') || normalized.includes('storm chat'))
  );
}

function EventCards() {
  return (
    <section className="stormex-event-cards" aria-label="Próximos eventos da STORMEX">
      <style>{`
        .stormex-event-cards { width: 100%; max-width: 760px; margin: 12px 0 4px; }
        .stormex-events-intro { margin: 0 0 14px; color: var(--foreground, #eaf2ff); font-size: 14px; }
        .stormex-events-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
        .stormex-event-card { min-width: 0; overflow: hidden; border: 1px solid rgba(1,164,255,.32); border-radius: 16px; background: #071d3d; box-shadow: 0 12px 32px rgba(0,20,55,.16); }
        .stormex-event-visual { position: relative; min-height: 205px; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; padding: 17px; color: #fff; isolation: isolate; background: radial-gradient(circle at 82% 35%, rgba(1,164,255,.62), transparent 30%), linear-gradient(135deg,#052659 0%,#073b79 55%,#01152f 100%); }
        .stormex-event-visual::before { content: ''; position: absolute; z-index: -1; width: 210px; height: 210px; right: -55px; top: 24px; border: 1px solid rgba(194,232,255,.38); border-radius: 50%; box-shadow: 0 0 0 18px rgba(1,164,255,.07), 0 0 0 38px rgba(1,164,255,.05), inset 0 0 38px rgba(1,164,255,.2); }
        .stormex-event-visual-innovation { background: radial-gradient(circle at 82% 35%, rgba(1,164,255,.7), transparent 30%), linear-gradient(135deg,#031a3b 0%,#07518e 58%,#03142e 100%); }
        .stormex-event-visual-innovation::before { width: 175px; height: 175px; border-radius: 28px; transform: rotate(35deg); }
        .stormex-event-card-brand { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .stormex-event-card-brand img { display: block; width: 112px; max-height: 34px; object-fit: contain; object-position: left center; }
        .stormex-event-card-brand span, .stormex-event-overline { color: #8bdcff; font-size: 9px; font-weight: 800; letter-spacing: .13em; }
        .stormex-event-visual-copy { position: relative; z-index: 1; max-width: 88%; }
        .stormex-event-visual-copy h3 { margin: 7px 0 5px; color: #fff; font-size: clamp(20px, 2.3vw, 27px); line-height: 1.08; font-weight: 750; }
        .stormex-event-visual-copy p { margin: 0; color: #d4eaff; font-size: 12px; line-height: 1.45; }
        .stormex-event-orbit { position: absolute; right: 16px; bottom: 17px; width: 8px; height: 8px; border-radius: 50%; background: #01a4ff; box-shadow: 0 0 16px 5px rgba(1,164,255,.6); }
        .stormex-event-details { padding: 15px 16px 13px; color: #eaf4ff; }
        .stormex-event-detail { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
        .stormex-event-detail svg { flex: 0 0 auto; margin-top: 2px; color: #39b9ff; }
        .stormex-event-detail div { display: flex; flex-direction: column; gap: 2px; }
        .stormex-event-detail span { color: #8fc9ee; font-size: 11px; }
        .stormex-event-detail strong { color: #fff; font-size: 13px; font-weight: 650; }
        .stormex-event-footer { padding-top: 10px; border-top: 1px solid rgba(194,232,255,.15); color: #a9c5df; font-size: 10px; line-height: 1.45; }
        @media (max-width: 620px) { .stormex-events-grid { grid-template-columns: 1fr; } .stormex-event-visual { min-height: 185px; } }
      `}</style>
      <p className="stormex-events-intro">Confira os próximos eventos cadastrados da STORMEX:</p>
      <div className="stormex-events-grid">
        {stormexEvents.map((event) => (
          <article className="stormex-event-card" key={event.name}>
            <div className={`stormex-event-visual ${event.visual}`}>
              <div className="stormex-event-card-brand">
                <img src="/logo-stormex.svg" alt="STORMEX" />
                <span>EVENTO STORMEX</span>
              </div>
              <div className="stormex-event-visual-copy">
                <span className="stormex-event-overline">ENCONTRO CORPORATIVO</span>
                <h3>{event.name}</h3>
                <p>{event.tagline}</p>
              </div>
              <span className="stormex-event-orbit" aria-hidden="true" />
            </div>
            <div className="stormex-event-details">
              <div className="stormex-event-detail">
                <CalendarDays size={18} aria-hidden="true" />
                <div><span>Data</span><strong>{event.date}</strong></div>
              </div>
              <div className="stormex-event-detail">
                <MapPin size={18} aria-hidden="true" />
                <div><span>Local</span><strong>{event.location}</strong></div>
              </div>
              <div className="stormex-event-footer">Informações de horário e programação ainda não disponíveis.</div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function MessageItem({
  role,
  content,
  pending = false,
}: {
  role: 'user' | 'assistant';
  content: string;
  pending?: boolean;
}) {
  const isAssistant = role === 'assistant';
  const showEventCards = isAssistant && containsUpcomingEvents(content);

  return (
    <article
      className={`message-row ${isAssistant ? 'message-row-assistant' : 'message-row-user'} ${pending ? 'message-row-pending' : ''}`}
      data-testid={`message-${role}-${pending ? 'pending' : 'saved'}`}
    >
      <div
        className={`message-avatar ${isAssistant ? 'message-avatar-ai' : 'message-avatar-user'}`}
        aria-hidden="true"
      >
        {isAssistant ? <Bot size={17} /> : <span>Você</span>}
      </div>
      <div className="message-body">
        <div className="message-author">
          {isAssistant ? 'STORMEX AI' : 'Você'}
        </div>
        {showEventCards ? (
          <EventCards />
        ) : isAssistant ? (
          <ReactMarkdown>{content}</ReactMarkdown>
        ) : (
          <p>{content}</p>
        )}
      </div>
    </article>
  );
}

function Home() {
  const queryClient = useQueryClient();
  const conversationsQuery = useListConversations();
  const statusQuery = useGetChatStatus();
  const createConversation = useCreateConversation();
  const sendMessage = useSendChatMessage();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const conversations = conversationsQuery.data ?? [];
  const activeConversation = conversations.find((item) => item.id === activeId);
  const messagesQuery = useGetConversationMessages(activeId ?? '', {
    query: {
      enabled: Boolean(activeId),
      queryKey: getGetConversationMessagesQueryKey(activeId ?? ''),
    },
  });
  const messages = messagesQuery.data ?? [];
  const isSending = sendMessage.isPending;
  const isAiConfigured = statusQuery.data?.configured ?? false;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, pendingMessage]);

  async function startConversation() {
    setNotice('');
    setDraft('');
    setActiveId(null);
    setSidebarOpen(false);
    try {
      const conversation = await createConversation.mutateAsync();
      setActiveId(conversation.id);
      await queryClient.invalidateQueries({
        queryKey: getListConversationsQueryKey(),
      });
    } catch (error) {
      setNotice(getApiErrorMessage(error));
    }
  }

  function selectConversation(id: string) {
    setActiveId(id);
    setDraft('');
    setNotice('');
    setSidebarOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || isSending) return;

    setNotice('');
    setPendingMessage(message);
    try {
      const result = await sendMessage.mutateAsync({
        data: {
          message,
          ...(activeId ? { conversationId: activeId } : {}),
        },
      });
      setActiveId(result.conversation.id);
      setDraft('');
      queryClient.setQueryData<NonNullable<typeof messagesQuery.data>>(
        getGetConversationMessagesQueryKey(result.conversation.id),
        (current) => [
          ...(current ?? []),
          result.userMessage,
          result.assistantMessage,
        ],
      );
      await queryClient.invalidateQueries({
        queryKey: getListConversationsQueryKey(),
      });
    } catch (error) {
      setNotice(getApiErrorMessage(error));
    } finally {
      setPendingMessage(null);
    }
  }

  return (
    <div className="stormex-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="mobile-scrim"
          aria-label="Fechar navegação"
          onClick={() => setSidebarOpen(false)}
          data-testid="button-close-navigation"
        />
      )}
      <aside className={`workspace-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <img
            src="/logo-stormex.svg"
            alt="STORMEX"
            className="brand-logo"
          />
          <button
            type="button"
            className="mobile-close"
            aria-label="Fechar menu"
            onClick={() => setSidebarOpen(false)}
            data-testid="button-close-sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          className="new-conversation"
          onClick={() => void startConversation()}
          disabled={createConversation.isPending}
          data-testid="button-new-conversation"
        >
          <Plus size={18} strokeWidth={2.3} />
          <span>Nova conversa</span>
          <span className="shortcut">⌘ K</span>
        </button>

        <div className="history-heading">
          <span>SEU ESPAÇO</span>
          <span className="history-label">Histórico</span>
        </div>
        <div className="conversation-list" aria-label="Histórico de conversas">
          {conversationsQuery.isLoading ? (
            <div className="history-loading" role="status" data-testid="status-loading-conversations">
              <LoaderCircle size={14} className="spin" />
              Carregando histórico...
            </div>
          ) : conversationsQuery.isError ? (
            <button
              type="button"
              className="history-retry"
              onClick={() => void conversationsQuery.refetch()}
              data-testid="button-retry-history"
            >
              Não foi possível carregar. Tentar novamente
            </button>
          ) : conversations.length ? (
            conversations.map((conversation) => (
              <button
                type="button"
                key={conversation.id}
                className={`conversation-item ${activeId === conversation.id ? 'conversation-active' : ''}`}
                onClick={() => selectConversation(conversation.id)}
                data-testid={`button-conversation-${conversation.id}`}
              >
                <MessageSquareText size={16} />
                <span>{conversation.title}</span>
              </button>
            ))
          ) : (
            <div className="history-empty" data-testid="empty-conversation-history">
              <div className="history-empty-mark"><MessageSquareText size={16} /></div>
              <span>Suas conversas aparecerão aqui.</span>
            </div>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="integration-card">
            <span className="integration-icon"><ShieldCheck size={16} /></span>
            <div>
              <strong>{isAiConfigured ? 'Chave Groq encontrada' : 'Groq não configurada'}</strong>
              <span>{isAiConfigured ? statusQuery.data?.model : 'Chave em Secrets necessária'}</span>
            </div>
            <span
              className={`status-dot ${isAiConfigured ? 'status-dot-ready' : ''}`}
              aria-label={isAiConfigured ? 'Chave Groq encontrada' : 'Integração pendente'}
            />
          </div>
          <div className="sidebar-footer">
            <span>STORMEX AI</span>
            <span className="footer-version">WORKSPACE</span>
          </div>
        </div>
      </aside>

      <main className="main-workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              type="button"
              aria-label="Abrir navegação"
              onClick={() => setSidebarOpen(true)}
              data-testid="button-open-navigation"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-context">
              <span className="context-kicker">STORMEX AI</span>
              <span className="context-divider">/</span>
              <span className="context-current">{activeConversation?.title ?? 'Nova conversa'}</span>
              <ChevronDown size={14} className="context-chevron" />
            </div>
          </div>
          <div className="topbar-right">
            <span className="connection-state">
              <span className={`connection-dot ${isAiConfigured ? 'connection-ready' : ''}`} />
              {statusQuery.isLoading
                ? 'Verificando API'
                : statusQuery.isError
                  ? 'API indisponível'
                  : isAiConfigured
                    ? 'Chave Groq encontrada'
                    : 'IA não configurada'}
            </span>
            <div className="topbar-divider" />
            <div className="user-mark" aria-label="Identidade STORMEX">S</div>
          </div>
        </header>

        <section className="chat-stage">
          <div className="stage-grid" aria-hidden="true" />
          {activeId || pendingMessage ? (
            <div className="conversation-view" data-testid="panel-conversation">
              {activeId && messagesQuery.isLoading ? (
                <div className="message-loading" role="status" data-testid="status-loading-history">
                  <LoaderCircle size={20} className="spin" />
                  <span>Carregando conversa...</span>
                </div>
              ) : activeId && messagesQuery.isError ? (
                <div className="conversation-start-state" role="alert" data-testid="error-loading-history">
                  <div className="conversation-orbit"><Info size={22} /></div>
                  <span className="eyebrow">HISTÓRICO INDISPONÍVEL</span>
                  <h1>Não foi possível abrir.</h1>
                  <p>{getApiErrorMessage(messagesQuery.error)}</p>
                </div>
              ) : activeId && messages.length === 0 && !pendingMessage ? (
                <div className="conversation-start-state" data-testid="text-empty-conversation">
                  <div className="conversation-orbit"><MessageSquareText size={22} /></div>
                  <span className="eyebrow">CONVERSA EM BRANCO</span>
                  <h1>Um espaço para começar.</h1>
                  <p>
                    {isAiConfigured
                      ? 'Envie uma mensagem para iniciar uma conversa com a STORMEX AI.'
                      : 'Adicione GROQ_API_KEY em Secrets para ativar respostas reais.'}
                  </p>
                </div>
              ) : (
                <div
                  className="message-list"
                  role="log"
                  aria-live="polite"
                  aria-busy={isSending}
                  data-testid="list-chat-messages"
                >
                  {messages.map((message) => (
                    <MessageItem
                      key={message.id}
                      role={message.role}
                      content={message.content}
                    />
                  ))}
                  {pendingMessage && (
                    <>
                      <MessageItem role="user" content={pendingMessage} pending />
                      <article className="message-row message-row-assistant message-row-pending" data-testid="status-ai-responding">
                        <div className="message-avatar message-avatar-ai"><Bot size={17} /></div>
                        <div className="message-body">
                          <div className="message-author">STORMEX AI</div>
                          <p className="message-waiting">
                            <LoaderCircle size={15} className="spin" />
                            Consultando a API...
                          </p>
                        </div>
                      </article>
                    </>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>
          ) : (
            <div className="welcome-content">
              <div className="welcome-emblem">
                <div className="emblem-core"><Bot size={30} strokeWidth={1.65} /></div>
                <span className="emblem-orbit orbit-one" />
                <span className="emblem-orbit orbit-two" />
                <span className="emblem-node node-one" />
                <span className="emblem-node node-two" />
                <span className="emblem-node node-three" />
              </div>
              <div className="welcome-copy">
                <span className="eyebrow"><Sparkles size={13} /> INTELIGÊNCIA PARA O SEU TIME</span>
                <h1>Olá. Como podemos<br /><span>pensar juntos?</span></h1>
                <p>Seu espaço de trabalho com STORMEX AI começa aqui.</p>
              </div>
              <div className="welcome-rule"><span /></div>
              <div className="workspace-note">
                <span className="note-icon"><ShieldCheck size={17} /></span>
                <p>
                  <strong>
                    {statusQuery.isLoading
                      ? 'Verificando integração...'
                      : isAiConfigured
                        ? 'Chave Groq encontrada.'
                        : 'A IA ainda não está configurada.'}
                  </strong>
                  <br />
                  {statusQuery.isError
                    ? 'O servidor não está disponível no momento.'
                    : isAiConfigured
                      ? `Modelo da Groq: ${statusQuery.data?.model ?? 'openai/gpt-oss-20b'}. Limites gratuitos da Groq se aplicam.`
                      : 'Adicione GROQ_API_KEY em Secrets para ativar respostas reais.'}
                </p>
              </div>
            </div>
          )}
        </section>

        <footer className="composer-dock">
          {notice && (
            <div className="integration-notice" role="alert" data-testid="status-chat-error">
              <span className="notice-mark"><Info size={13} /></span>
              <span>{notice}</span>
              <button type="button" aria-label="Dispensar aviso" onClick={() => setNotice('')} data-testid="button-dismiss-notice">
                <X size={15} />
              </button>
            </div>
          )}
          <form className="composer-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="message-composer">Escreva sua mensagem</label>
            <textarea
              id="message-composer"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Escreva uma mensagem..."
              rows={1}
              data-testid="input-message-composer"
            />
            <div className="composer-actions">
              <span className="composer-hint">Enter para enviar <span>·</span> Shift + Enter para nova linha</span>
              <button
                type="submit"
                className="send-button"
                disabled={!draft.trim() || isSending}
                aria-label="Enviar mensagem"
                data-testid="button-send-message"
              >
                <span>{isSending ? 'Enviando' : 'Enviar'}</span>
                {isSending ? (
                  <LoaderCircle size={15} className="spin" />
                ) : (
                  <Send size={15} />
                )}
              </button>
            </div>
          </form>
          <p className="composer-disclaimer">
            {isAiConfigured
              ? 'Respostas geradas por IA podem conter erros. Verifique informações importantes.'
              : 'A IA ainda não está configurada. Nenhuma resposta será simulada.'}
          </p>
        </footer>
      </main>
    </div>
  );
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;