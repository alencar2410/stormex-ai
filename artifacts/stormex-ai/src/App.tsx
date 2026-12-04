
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
  Tornado,
  Target,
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

function EventFlipCard({
  date,
  location,
}: {
  date: string;
  location: string;
}) {
  const [flipped, setFlipped] = useState(false);

  return (
    <article className={`stormex-flip-card ${flipped ? 'is-flipped' : ''}`}>
      <div className="stormex-flip-inner">
        <div className="stormex-flip-face stormex-flip-front">
          <div className="stormex-flip-photo">
            <img
              src="/stormex-evento.png"
              alt="Ambiente de evento corporativo de tecnologia"
            />
            <div className="stormex-flip-photo-overlay" />
            <img
              className="stormex-flip-logo"
              src="/logo-stormex.svg"
              alt="STORMEX"
            />
            <span className="stormex-flip-tag">EVENTO STORMEX</span>
          </div>

          <div className="stormex-flip-front-content">
            <span className="stormex-flip-overline">
              CONEXÕES • TECNOLOGIA • INOVAÇÃO
            </span>
            <h3>Storm Chat</h3>
            <p>Um espaço para compartilhar ideias e conectar pessoas.</p>

            <button
              type="button"
              className="stormex-flip-button"
              onClick={() => setFlipped(true)}
              aria-label={`Ver detalhes do evento Storm Chat de ${date}`}
            >
              SAIBA MAIS
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>

        <div className="stormex-flip-face stormex-flip-back">
          <div className="stormex-flip-back-glow" />
          <div className="stormex-flip-back-brand">
            <img src="/logo-stormex.svg" alt="STORMEX" />
            <span>DETALHES DO EVENTO</span>
          </div>

          <div className="stormex-flip-back-content">
            <span className="stormex-flip-overline">EVENTO STORMEX</span>
            <h3>Storm Chat</h3>

            <div className="stormex-flip-detail">
              <CalendarDays size={21} aria-hidden="true" />
              <div>
                <span>DATA</span>
                <strong>{date}</strong>
              </div>
            </div>

            <div className="stormex-flip-detail">
              <MapPin size={21} aria-hidden="true" />
              <div>
                <span>LOCAL</span>
                <strong>{location}</strong>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="stormex-flip-button stormex-flip-back-button"
            onClick={() => setFlipped(false)}
          >
            <span aria-hidden="true">↶</span>
            VOLTAR
          </button>
        </div>
      </div>
    </article>
  );
}

function EventCards() {
  return (
    <div className="event-cards message-event-cards">
      <EventFlipCard
        date="24 de outubro de 2027"
        location="Storm Chat"
      />
      <EventFlipCard
        date="8 de novembro de 2027"
        location="Storm Chat"
      />
    </div>
  );
}

function OffensiveCard({
  active,
  onActivate,
}: {
  active: boolean;
  onActivate: () => void;
}) {
  return (
    <article
      className={`internal-info-card offensive-card ${active ? 'offensive-active' : ''}`}
    >
      <div className="offensive-card-top">
        <div
          className={`offensive-icon ${active ? 'offensive-icon-active' : 'offensive-icon-inactive'}`}
          aria-label={active ? 'Furacãozinho ativado' : 'Furacãozinho inativo'}
        >
          <Tornado
            size={30}
            className={active ? 'offensive-tornado-spin' : ''}
          />
        </div>

        <div className="offensive-heading-copy">
          <span className="internal-card-label">FURACÃOZINHO STORMEX</span>
          <h3>Movimente sua jornada!</h3>
          <span className={`offensive-status ${active ? 'offensive-status-active' : ''}`}>
            <span className="offensive-status-dot" />
            {active ? 'OFENSIVA ATIVA' : 'OFENSIVA INATIVA'}
          </span>
        </div>
      </div>

      <p className="offensive-description">
        O Furacãozinho incentiva o desenvolvimento e a participação dos
        colaboradores nas iniciativas internas da STORMEX. Avance nas suas
        metas, participe e fortaleça seu engajamento!
      </p>

      <div className="offensive-rules">
        <div className="offensive-rule">
          <span className="offensive-rule-icon">
            <Target size={19} />
          </span>
          <p>
            <strong>Conclua suas metas</strong>
            Avance nos seus objetivos e acompanhe suas conquistas.
          </p>
        </div>

        <div className="offensive-rule">
          <span className="offensive-rule-icon">
            <CalendarDays size={19} />
          </span>
          <p>
            <strong>Participe dos eventos internos</strong>
            Esteja presente nas atividades e iniciativas da STORMEX.
          </p>
        </div>

        <div className="offensive-rule">
          <span className="offensive-rule-icon">
            <Trophy size={19} />
          </span>
          <p>
            <strong>Conquiste engajamento</strong>
            Mantenha sua participação e conquiste reconhecimentos.
          </p>
        </div>
      </div>

      <div
        className={`offensive-action-area ${active ? 'offensive-action-area-active' : ''}`}
      >
        <div className="offensive-feedback" aria-live="polite">
          {active ? (
            <>
              <span className="offensive-feedback-icon">
                <ShieldCheck size={19} />
              </span>
              <span className="offensive-feedback-copy">
                <strong>Ofensiva ativada!</strong>
                <small>Você engajou essa semana. Parabéns!</small>
              </span>
            </>
          ) : (
            <>
              <span className="offensive-feedback-info">
                <Info size={19} />
              </span>
              <span>
                Sua participação faz a diferença. Mantenha sua ofensiva ativa!
              </span>
            </>
          )}
        </div>

        {active && (
          <div className="offensive-streak" aria-label="12 dias de ofensiva demonstrativos">
            <span className="offensive-streak-icon">
              <Tornado
                size={29}
                className="offensive-tornado-spin"
              />
            </span>

            <strong className="offensive-streak-number">12</strong>

            <span className="offensive-streak-label">
              <strong>dias de ofensiva</strong>
              <small>Continue assim!</small>
            </span>
          </div>
        )}

        <button
          type="button"
          className={`offensive-update-button ${active ? 'offensive-update-button-active' : ''}`}
          onClick={onActivate}
          disabled={active}
          aria-pressed={active}
        >
          {active ? (
            <>
              <ShieldCheck size={19} />
              Ofensiva atualizada
            </>
          ) : (
            <>
              <Tornado size={20} />
              Atualizar ofensiva
            </>
          )}
        </button>
      </div>
    </article>
  );
}

function MessageItem({
  role,
  content,
  pending = false,
  profile,
  offensiveActive,
  onActivateOffensive,
}: {
  role: 'user' | 'assistant';
  content: string;
  pending?: boolean;
  profile?: Profile | null;
  offensiveActive: boolean;
  onActivateOffensive: () => void;
}) {
  const isAssistant = role === 'assistant';

  const normalizedContent = content
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s\u00a0\u202f]+/g, ' ')
    .toLowerCase();

  const hasFirstEventDate =
    /24\s+de\s+outubro\s+de\s+2027/.test(normalizedContent);

  const hasSecondEventDate =
    /0?8\s+de\s+novembro\s+de\s+2027/.test(normalizedContent);

  const hasEventDates =
    isAssistant && hasFirstEventDate && hasSecondEventDate;

  const mentionsOffensive =
    isAssistant &&
    profile === 'internal' &&
    /furac[aã]ozinho|ofensiva/i.test(content);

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
          {isAssistant ? 'Estelar' : 'Você'}
        </div>

        {isAssistant ? (
          <>
            <ReactMarkdown>{content}</ReactMarkdown>

            {hasEventDates && <EventCards />}

            {mentionsOffensive && (
              <OffensiveCard
                active={offensiveActive}
                onActivate={onActivateOffensive}
              />
            )}
          </>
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
  const [offensiveActive, setOffensiveActive] = useState(false);

  const conversationViewRef = useRef<HTMLDivElement>(null);

  const conversations = conversationsQuery.data ?? [];
  const activeConversation = conversations.find((item) => item.id === activeId);

  const currentProfile = activeConversation?.profile ?? selectedProfile;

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
    setOffensiveActive(false);
    setSidebarOpen(false);
  }

  async function chooseProfile(profile: Profile) {
    if (createConversation.isPending) return;

    setNotice('');
    setOffensiveActive(false);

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
    setOffensiveActive(false);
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

  function activateOffensive() {
    setOffensiveActive(true);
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
          <a
            href="https://site-stormex.onrender.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Acessar site da STORMEX"
          >
            <img
              src="/logo-stormex.svg"
              alt="STORMEX"
              className="brand-logo"
            />
          </a>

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
            <span>Estelar</span>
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
              <span className="context-kicker">Estelar</span>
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
                        Sou a Estelar, assistente virtual da STORMEX, e estou aqui para ajudar no seu dia a dia
                        na STORMEX. Confira os próximos eventos e acompanhe seu
                        engajamento!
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

                      <EventCards />
                    </section>

                    <section className="internal-section" aria-labelledby="offensive-heading">
                      <div className="internal-section-heading">
                        <div>
                          <span className="eyebrow">ENGAJAMENTO E PARTICIPAÇÃO</span>
                          <h2 id="offensive-heading">Furacãozinho</h2>
                        </div>
                        <Tornado size={25} />
                      </div>

                      <OffensiveCard
                        active={offensiveActive}
                        onActivate={activateOffensive}
                      />
                    </section>

                    <p className="internal-dashboard-footer">
                      Tem dúvidas? Converse com a Estelar sobre metas,
                      eventos, campanhas e iniciativas internas.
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
                      Sou a Estelar, assistente virtual da STORMEX, e posso apresentar nossa empresa,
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
                      profile={currentProfile}
                      offensiveActive={offensiveActive}
                      onActivateOffensive={activateOffensive}
                    />
                  ))}

                  {pendingMessage && (
                    <>
                      <MessageItem
                        role="user"
                        content={pendingMessage}
                        pending
                        profile={currentProfile}
                        offensiveActive={offensiveActive}
                        onActivateOffensive={activateOffensive}
                      />

                      <article
                        className="message-row message-row-assistant message-row-pending"
                        data-testid="status-ai-responding"
                      >
                        <div className="message-avatar message-avatar-ai">
                          <Bot size={17} />
                        </div>

                        <div className="message-body">
                          <div className="message-author">Estelar</div>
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
                <p>Antes de começar, conte para a Estelar quem está por aqui.</p>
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
                    <span>Metas, eventos, campanhas e iniciativas internas.</span>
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
