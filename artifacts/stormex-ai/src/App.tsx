
import {
  useLayoutEffect,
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
  Flame,
  Info,
  LoaderCircle,
  MapPin,
  Menu,
  MessageSquareText,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Users,
  BriefcaseBusiness,
} from 'lucide-react';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

type Profile = 'internal' | 'external';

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

        {isAssistant ? (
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
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  const conversationViewRef = useRef<HTMLDivElement>(null);

  const conversations = conversationsQuery.data ?? [];
  const activeConversation = conversations.find((item) => item.id === activeId);

  const currentProfile =
    activeConversation?.profile ?? selectedProfile;

  const messagesQuery = useGetConversationMessages(activeId ?? '', {
    query: {
      enabled: Boolean(activeId),
      queryKey: getGetConversationMessagesQueryKey(activeId ?? ''),
    },
  });

  const messages = messagesQuery.data ?? [];
  const isSending = sendMessage.isPending;
  const isAiConfigured = statusQuery.data?.configured ?? false;

  useLayoutEffect(() => {
    const conversation = conversationViewRef.current;

    if (!conversation) return;

    const frame = requestAnimationFrame(() => {
      conversation.scrollTo({
        top: conversation.scrollHeight,
        behavior: 'auto',
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [messages, pendingMessage, activeId]);

  function startConversation() {
    setNotice('');
    setDraft('');
    setActiveId(null);
    setSelectedProfile(null);
    setPendingMessage(null);
    setSidebarOpen(false);
  }

  async function chooseProfile(profile: Profile) {
    if (createConversation.isPending) return;

    setNotice('');

    try {
      const conversation = await createConversation.mutateAsync({
        data: { profile },
      });

      setSelectedProfile(profile);
      setActiveId(conversation.id);
      setDraft('');
      setSidebarOpen(false);

      await queryClient.invalidateQueries({
        queryKey: getListConversationsQueryKey(),
      });
    } catch (error) {
      setNotice(getApiErrorMessage(error));
    }
  }

  function selectConversation(id: string) {
    const conversation = conversations.find((item) => item.id === id);

    setActiveId(id);
    setSelectedProfile(conversation?.profile ?? null);
    setDraft('');
    setNotice('');
    setSidebarOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = draft.trim();

    if (!message || isSending) return;

    if (!currentProfile) {
      setNotice('Escolha primeiro se você é colaborador ou cliente/visitante.');
      return;
    }

    setNotice('');
    setPendingMessage(message);

    try {
      const result = await sendMessage.mutateAsync({
        data: {
          message,
          profile: currentProfile,
          ...(activeId ? { conversationId: activeId } : {}),
        },
      });

      setActiveId(result.conversation.id);
      setSelectedProfile(result.conversation.profile);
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
          onClick={startConversation}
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
              <div className="history-empty-mark">
                <MessageSquareText size={16} />
              </div>
              <span>Suas conversas aparecerão aqui.</span>
            </div>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="integration-card">
            <span className="integration-icon">
              <ShieldCheck size={16} />
            </span>

            <div>
              <strong>
                {isAiConfigured ? 'Chave Groq encontrada' : 'Groq não configurada'}
              </strong>
              <span>
                {isAiConfigured
                  ? statusQuery.data?.model
                  : 'Chave em Secrets necessária'}
              </span>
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
              <span className="context-current">
                {activeConversation?.title ?? 'Nova conversa'}
              </span>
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
            <div
              ref={conversationViewRef}
              className="conversation-view"
              data-testid="panel-conversation"
            >
              {activeId && messagesQuery.isLoading ? (
                <div className="message-loading" role="status" data-testid="status-loading-history">
                  <LoaderCircle size={20} className="spin" />
                  <span>Carregando conversa...</span>
                </div>
              ) : activeId && messagesQuery.isError ? (
                <div className="conversation-start-state" role="alert" data-testid="error-loading-history">
                  <div className="conversation-orbit">
                    <Info size={22} />
                  </div>
                  <span className="eyebrow">HISTÓRICO INDISPONÍVEL</span>
                  <h1>Não foi possível abrir.</h1>
                  <p>{getApiErrorMessage(messagesQuery.error)}</p>
                </div>
              ) : activeId && messages.length === 0 && !pendingMessage ? (
                currentProfile === 'internal' ? (
                  <div className="internal-dashboard" data-testid="text-empty-conversation">
                    <div className="conversation-start-state internal-welcome">
                      <div className="conversation-orbit">
                        <MessageSquareText size={22} />
                      </div>

                      <span className="eyebrow">ESPAÇO DO COLABORADOR</span>
                      <h1>Que bom ter você por aqui! 💙</h1>
                      <p>
                        Sou a STORMEX AI e estou aqui para ajudar no seu dia a dia
                        na STORMEX. Confira os próximos eventos e acompanhe sua
                        ofensiva!
                      </p>
                    </div>

                    <section className="internal-section" aria-labelledby="events-heading">
                      <div className="internal-section-heading">
                        <div>
                          <span className="eyebrow">FIQUE POR DENTRO</span>
                          <h2 id="events-heading">Próximos eventos</h2>
                        </div>
                        <CalendarDays size={22} />
                      </div>

                      <div className="event-cards">
                        <article className="internal-info-card event-card">
                          <span className="internal-card-label">EVENTO STORMEX</span>
                          <h3>Storm Chat</h3>
                          <div className="internal-card-detail">
                            <CalendarDays size={16} />
                            <span>13 de abril de 2027</span>
                          </div>
                          <div className="internal-card-detail">
                            <MapPin size={16} />
                            <span>Storm Chat</span>
                          </div>
                        </article>

                        <article className="internal-info-card event-card">
                          <span className="internal-card-label">EVENTO STORMEX</span>
                          <h3>Storm Chat</h3>
                          <div className="internal-card-detail">
                            <CalendarDays size={16} />
                            <span>24 de outubro de 2027</span>
                          </div>
                          <div className="internal-card-detail">
                            <MapPin size={16} />
                            <span>Storm Chat</span>
                          </div>
                        </article>
                      </div>
                    </section>

                    <section className="internal-section" aria-labelledby="offensive-heading">
                      <div className="internal-section-heading">
                        <div>
                          <span className="eyebrow">ENGAJAMENTO E PARTICIPAÇÃO</span>
                          <h2 id="offensive-heading">Sua ofensiva</h2>
                        </div>
                        <Flame size={23} />
                      </div>

                      <article className="internal-info-card offensive-card">
                        <div className="offensive-card-top">
                          <div className="offensive-icon">
                            <Flame size={25} />
                          </div>
                          <div>
                            <span className="internal-card-label">FURACÃOZINHO</span>
                            <h3>Não deixe sua ofensiva parar!</h3>
                          </div>
                        </div>

                        <p className="offensive-description">
                          O Furacãozinho acompanha a sequência de participação
                          dos colaboradores nos eventos e iniciativas da STORMEX.
                          Cada presença ajuda você a manter sua ofensiva ativa.
                        </p>

                        <div className="offensive-rules">
                          <div className="offensive-rule">
                            <span className="offensive-rule-icon">
                              <CalendarDays size={17} />
                            </span>
                            <p>
                              <strong>Participe dos eventos</strong>
                              Cada participação aumenta sua sequência.
                            </p>
                          </div>

                          <div className="offensive-rule">
                            <span className="offensive-rule-icon">
                              <Flame size={17} />
                            </span>
                            <p>
                              <strong>Não perca a sequência</strong>
                              Se faltar a um evento, sua ofensiva é perdida.
                            </p>
                          </div>

                          <div className="offensive-rule">
                            <span className="offensive-rule-icon">
                              <Trophy size={17} />
                            </span>
                            <p>
                              <strong>Conquiste reconhecimentos</strong>
                              Sequências maiores podem render recompensas.
                            </p>
                          </div>
                        </div>

                        <div className="offensive-warning">
                          <Info size={16} />
                          <span>
                            Atenção: uma ofensiva perdida não pode ser recuperada.
                          </span>
                        </div>
                      </article>
                    </section>

                    <p className="internal-dashboard-footer">
                      Tem dúvidas? Converse com a STORMEX AI sobre eventos,
                      campanhas, iniciativas e ofensivas.
                    </p>
                  </div>
                ) : (
                  <div className="conversation-start-state" data-testid="text-empty-conversation">
                    <div className="conversation-orbit">
                      <MessageSquareText size={22} />
                    </div>

                    <span className="eyebrow">ESPAÇO DO CLIENTE E VISITANTE</span>
                    <h1>Seja muito bem-vindo à STORMEX!</h1>
                    <p>
                      Sou a STORMEX AI e posso apresentar nossa empresa,
                      nossas soluções e nossas áreas de atuação em tecnologia.
                      O que gostaria de conhecer?
                    </p>
                  </div>
                )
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
                      <MessageItem
                        role="user"
                        content={pendingMessage}
                        pending
                      />

                      <article
                        className="message-row message-row-assistant message-row-pending"
                        data-testid="status-ai-responding"
                      >
                        <div className="message-avatar message-avatar-ai">
                          <Bot size={17} />
                        </div>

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
                </div>
              )}
            </div>
          ) : (
            <div className="welcome-content">
              <div className="welcome-emblem">
                <div className="emblem-core">
                  <Bot size={30} strokeWidth={1.65} />
                </div>
                <span className="emblem-orbit orbit-one" />
                <span className="emblem-orbit orbit-two" />
                <span className="emblem-node node-one" />
                <span className="emblem-node node-two" />
                <span className="emblem-node node-three" />
              </div>

              <div className="welcome-copy">
                <span className="eyebrow">
                  <Sparkles size={13} /> INTELIGÊNCIA PARA O SEU TIME
                </span>
                <h1>
                  Olá. Como podemos
                  <br />
                  <span>pensar juntos?</span>
                </h1>
                <p>Antes de começar, conte para a STORMEX AI quem está por aqui.</p>
              </div>

              <div className="profile-selection">
                <button
                  type="button"
                  className="profile-choice-card"
                  onClick={() => void chooseProfile('internal')}
                  disabled={createConversation.isPending}
                  data-testid="button-profile-internal"
                >
                  <span className="profile-choice-icon">
                    <Users size={23} />
                  </span>
                  <span className="profile-choice-text">
                    <strong>Sou colaborador</strong>
                    <span>Eventos, campanhas, ofensivas e iniciativas internas.</span>
                  </span>
                  <span className="profile-choice-arrow">→</span>
                </button>

                <button
                  type="button"
                  className="profile-choice-card"
                  onClick={() => void chooseProfile('external')}
                  disabled={createConversation.isPending}
                  data-testid="button-profile-external"
                >
                  <span className="profile-choice-icon">
                    <BriefcaseBusiness size={23} />
                  </span>
                  <span className="profile-choice-text">
                    <strong>Sou cliente ou visitante</strong>
                    <span>Conheça a STORMEX, nossas soluções e áreas de atuação.</span>
                  </span>
                  <span className="profile-choice-arrow">→</span>
                </button>

                {createConversation.isPending && (
                  <div className="profile-loading" role="status">
                    <LoaderCircle size={16} className="spin" />
                    Preparando sua conversa...
                  </div>
                )}
              </div>

              <div className="welcome-rule">
                <span />
              </div>

              <div className="workspace-note">
                <span className="note-icon">
                  <ShieldCheck size={17} />
                </span>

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
              <span className="notice-mark">
                <Info size={13} />
              </span>
              <span>{notice}</span>
              <button
                type="button"
                aria-label="Dispensar aviso"
                onClick={() => setNotice('')}
                data-testid="button-dismiss-notice"
              >
                <X size={15} />
              </button>
            </div>
          )}

          <form className="composer-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="message-composer">
              Escreva sua mensagem
            </label>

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
              <span className="composer-hint">
                Enter para enviar <span>·</span> Shift + Enter para nova linha
              </span>

              <button
                type="submit"
                className="send-button"
                disabled={!draft.trim() || isSending || !currentProfile}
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
