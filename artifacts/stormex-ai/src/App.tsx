import { useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Bot,
  ChevronDown,
  Info,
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

function Home() {
  const [conversations, setConversations] = useState<
    { id: number; title: string }[]
  >([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeId,
  );

  function startConversation() {
    const id = Date.now();
    setConversations((items) => [{ id, title: 'Nova conversa' }, ...items]);
    setActiveId(id);
    setDraft('');
    setNotice('');
    setSidebarOpen(false);
  }

  function selectConversation(id: number) {
    setActiveId(id);
    setDraft('');
    setNotice('');
    setSidebarOpen(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    setNotice('A integração de IA ainda não está conectada. Sua mensagem não foi enviada.');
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
          <div className="brand-symbol" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none">
              <path d="M8 29.5 20 7l12 22.5h-8.1L20 21l-3.9 8.5H8Z" fill="currentColor" />
              <path d="M7 33h26" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="20" cy="17" r="2" fill="#052659" />
            </svg>
          </div>
          <div className="brand-wordmark">
            <span>STORMEX</span>
            <span className="brand-product">AI</span>
          </div>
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
          {conversations.length ? (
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
              <strong>Integração pendente</strong>
              <span>API de IA não conectada</span>
            </div>
            <span className="status-dot" aria-label="Integração pendente" />
          </div>
          <div className="sidebar-footer">
            <span className="sidebar-footer-mark">S</span>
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
              <span className="connection-dot" />
              Interface visual
            </span>
            <div className="topbar-divider" />
            <div className="user-mark" aria-label="Identidade STORMEX">S</div>
          </div>
        </header>

        <section className="chat-stage">
          <div className="stage-grid" aria-hidden="true" />
          {activeConversation ? (
            <div className="conversation-start-state" data-testid="text-empty-conversation">
              <div className="conversation-orbit"><MessageSquareText size={22} /></div>
              <span className="eyebrow">CONVERSA EM BRANCO</span>
              <h1>Um espaço para começar.</h1>
              <p>As mensagens só serão enviadas quando a integração de IA estiver conectada.</p>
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
                  <p><strong>Um workspace pronto para sua equipe.</strong><br />Conecte uma API para habilitar respostas.</p>
              </div>
            </div>
          )}
        </section>

        <footer className="composer-dock">
          {notice && (
            <div className="integration-notice" role="status" data-testid="status-integration-not-connected">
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
                disabled={!draft.trim()}
                aria-label="Enviar mensagem"
                data-testid="button-send-message"
              >
                <span>Enviar</span>
                <Send size={15} />
              </button>
            </div>
          </form>
          <p className="composer-disclaimer">A IA ainda não está conectada. Nenhuma mensagem será enviada.</p>
        </footer>
      </main>
    </div>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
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
