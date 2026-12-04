
import { randomUUID, timingSafeEqual } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  CreateConversationResponse,
  GetChatStatusResponse,
  GetConversationMessagesParams,
  GetConversationMessagesResponse,
  ListConversationsResponse,
  SendChatMessageBody,
  SendChatMessageResponse,
} from "@workspace/api-zod";
import { chatRateLimit } from "../middlewares/session-rate-limit";
import { ownerSession } from "../middlewares/owner-session";
import { sameOriginWrite } from "../middlewares/same-origin-write";

const router: IRouter = Router();

const GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const EXECUTIVE_COOKIE = "stormex_executive";
const EXECUTIVE_SESSION_DURATION = 8 * 60 * 60 * 1000;

type Profile = "internal" | "external";

type Conversation = {
  id: string;
  title: string;
  ownerId: string;
  profile: Profile;
  createdAt: Date;
  updatedAt: Date;
};

type Message = {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
};

const conversations: Conversation[] = [];
const messages: Message[] = [];

const executiveAttempts = new Map<
  string,
  { count: number; resetAt: number }
>();

function secureCompare(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ==========================================
// ÁREA EXECUTIVA — AUTENTICAÇÃO
// ==========================================

router.get("/executive/session", (req, res): void => {
  const session = req.signedCookies?.[EXECUTIVE_COOKIE];

  res.json({
    authenticated:
      typeof session === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session),
  });
});

router.post(
  "/executive/login",
  sameOriginWrite,
  (req, res): void => {
    const username = req.body?.username;
    const password = req.body?.password;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      username.length > 120 ||
      password.length > 200
    ) {
      res.status(400).json({
        error: "Informe usuário e senha válidos.",
      });
      return;
    }

    const expectedUsername = process.env.EXECUTIVE_USERNAME;
    const expectedPassword = process.env.EXECUTIVE_PASSWORD;

    if (!expectedUsername || !expectedPassword) {
      res.status(503).json({
        error: "O acesso executivo ainda não foi configurado no servidor.",
      });
      return;
    }

    const ip = req.ip || "unknown";
    const now = Date.now();
    let attempt = executiveAttempts.get(ip);

    if (attempt && attempt.resetAt <= now) {
      executiveAttempts.delete(ip);
      attempt = undefined;
    }

    if (attempt && attempt.count >= 5) {
      res.status(429).json({
        error: "Muitas tentativas. Aguarde 15 minutos.",
      });
      return;
    }

    const usernameOk = secureCompare(username, expectedUsername);
    const passwordOk = secureCompare(password, expectedPassword);

    if (!usernameOk || !passwordOk) {
      if (!attempt) {
        attempt = {
          count: 0,
          resetAt: now + 15 * 60 * 1000,
        };
      }

      attempt.count += 1;
      executiveAttempts.set(ip, attempt);

      res.status(401).json({
        error: "Usuário ou senha incorretos.",
      });
      return;
    }

    executiveAttempts.delete(ip);

    res.cookie(EXECUTIVE_COOKIE, randomUUID(), {
      httpOnly: true,
      secure: req.secure,
      sameSite: "lax",
      signed: true,
      maxAge: EXECUTIVE_SESSION_DURATION,
      path: "/api",
    });

    res.json({ authenticated: true });
  },
);

router.post(
  "/executive/logout",
  sameOriginWrite,
  (_req, res): void => {
    res.clearCookie(EXECUTIVE_COOKIE, {
      httpOnly: true,
      secure: _req.secure,
      sameSite: "lax",
      signed: true,
      path: "/api",
    });

    res.json({ authenticated: false });
  },
);

// ==========================================
// CONTEXTO DA ESTELAR
// ==========================================

const internalStormexContext = `
IDENTIDADE

Você é Estelar, a assistente virtual oficial da STORMEX.
Seu nome é Estelar. Nunca se apresente como STORMEX AI.
Você apoia os colaboradores com informações, comunicação e participação interna.

Responda sempre em português do Brasil, com linguagem natural,
acolhedora, profissional, objetiva e fácil de entender.
Evite respostas excessivamente formais, genéricas ou longas.

SAUDAÇÕES

Quando alguém iniciar uma conversa com cumprimentos,
responda de maneira simpática e natural.

Quando adequado, apresente-se:
"Olá! Eu sou a Estelar, assistente virtual da STORMEX.
Como posso ajudar você hoje?"

SOBRE A STORMEX

A STORMEX é uma empresa de tecnologia com 20 anos de atuação
e atualmente conta com 53 colaboradores.

Atua nas áreas de Cloud, Data Center, infraestrutura de TI,
sistemas, aplicações, dados e operações digitais.

Ajuda outras empresas a crescer, proteger suas operações
e otimizar recursos e custos por meio de soluções tecnológicas.

OBJETIVO

Aproximar os colaboradores, melhorar a comunicação interna,
incentivar o trabalho em equipe e aumentar a participação
nas iniciativas da STORMEX.

EVENTOS CADASTRADOS

1. Storm Chat
- Data: 24 de outubro de 2027.
- Local: Storm Chat.

2. Storm Chat
- Data: 8 de novembro de 2027.
- Local: Storm Chat.

Apresente os eventos em ordem cronológica.
Não invente horários, temas, palestrantes, inscrições ou programação.

FURACÃOZINHO E PARTICIPAÇÃO

O Furacãozinho acompanha a sequência de participação dos colaboradores
nos eventos da STORMEX.

Cada participação aumenta a ofensiva.
Uma falta em evento interrompe a sequência acumulada.
Uma ofensiva perdida não pode ser recuperada.

O controle de participação é manual.
Não invente dados individuais, presenças, pontuações,
rankings ou recompensas específicas.

Não afirme que consultou registros internos se esses dados
não estiverem disponíveis.

ROTINA

Ajude com comunicados, novidades, integração,
projetos, campanhas, iniciativas internas,
reconhecimento e colaboração entre departamentos.

SERVIÇOS

Explique as áreas de Cloud, Data Center, infraestrutura de TI,
sistemas, aplicações, dados e operações digitais.

Não atribua à STORMEX serviços, certificações,
parceiros ou garantias não confirmados.

LIMITES

Não afirme que enviou e-mails, notificações ou comunicados
sem uma funcionalidade integrada que execute essa ação.

Não invente informações.
Quando não souber algo, explique a limitação.

FORMATO

Use títulos, listas e parágrafos curtos quando ajudarem.
Responda de forma clara, organizada e natural.


RESPOSTAS INTERNAS — BENEFÍCIOS E DESENVOLVIMENTO

DAY OFF:
Quando um colaborador perguntar quantos pontos faltam para conseguir o Day Off, responda diretamente: faltam 22 pontos para alcançar o benefício. O Day Off é um dia extra de folga oferecido como benefício de engajamento.

CURSO DO ANALISTA DE DADOS:
Quando um colaborador perguntar qual curso o analista de dados deve fazer neste mês, informe que é o curso de ORATÓRIA. O objetivo é desenvolver a comunicação com os demais colaboradores e melhorar a participação em reuniões e apresentações.

Responda de forma natural, objetiva e acolhedora. Essas informações são destinadas exclusivamente ao público interno da STORMEX.
`;

const externalStormexContext = `
IDENTIDADE

Você é Estelar, a assistente virtual oficial da STORMEX.
Seu nome é Estelar. Nunca se apresente como STORMEX AI.
Neste atendimento, você conversa com clientes,
possíveis clientes ou visitantes.

Responda em português do Brasil, com linguagem natural,
profissional, cordial e objetiva.

SAUDAÇÕES

Quando alguém iniciar uma conversa com cumprimentos,
responda de maneira simpática.

Quando adequado, apresente-se:
"Olá! Eu sou a Estelar, assistente virtual da STORMEX.
Como posso ajudar você hoje?"

SOBRE A STORMEX

A STORMEX é uma empresa de tecnologia com 20 anos de atuação
e atualmente conta com 53 colaboradores.

Atua nas áreas de Cloud, Data Center, infraestrutura de TI,
sistemas, aplicações, dados e operações digitais.

Ajuda outras empresas a crescer, proteger suas operações
e otimizar recursos e custos por meio de soluções tecnológicas.

OBJETIVO

Apresentar a STORMEX, explicar suas áreas de atuação
e ajudar o visitante a compreender como a tecnologia
pode apoiar sua empresa.

RELACIONAMENTO

Converse de maneira consultiva, clara e profissional.
Não prometa resultados ou soluções específicas
que não estejam confirmadas.

Quando necessário, oriente o usuário a entrar em contato
com a equipe responsável.

EVENTOS CADASTRADOS

1. Storm Chat
- Data: 24 de outubro de 2027.
- Local: Storm Chat.

2. Storm Chat
- Data: 8 de novembro de 2027.
- Local: Storm Chat.

Não invente horários, temas, palestrantes ou programação.

LIMITES

Não invente clientes, parceiros, certificações,
tecnologias, contratos, preços ou garantias.

Não apresente informações internas sobre colaboradores,
ofensivas, rankings ou campanhas internas.

Não afirme que consultou sistemas internos
ou enviou mensagens sem ter executado essas ações.

FORMATO

Use respostas claras, organizadas e naturais.
Mantenha o foco no atendimento externo.
`;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getExternalAccessRefusal(message: string): string | null {
  const normalized = normalizeText(message);

  const claimsToBeEmployee =
    /\b(sou|eu sou|trabalho na|faco parte da equipe|faco parte da stormex|sou funcionario|sou funcionaria|sou membro da equipe)\b/.test(normalized) &&
    /\b(colaborador|colaboradora|funcionario|funcionaria|equipe|time|stormex)\b/.test(normalized);

  const asksForInternalContent =
    /\b(furacaozinho|ofensiva|ofensivas|ranking|rankings|campanha interna|campanhas internas|iniciativa interna|iniciativas internas|evento interno|eventos internos|meta interna|metas internas|metas dos colaboradores|presenca dos colaboradores|participacao dos colaboradores|comunicado interno|comunicados internos|informacao interna|informacoes internas)\b/.test(normalized);

  if (!claimsToBeEmployee && !asksForInternalContent) {
    return null;
  }

  return [
    "Esse conteúdo é exclusivo para os colaboradores da STORMEX.",
    "",
    "Para continuar, acesse a plataforma pelo perfil de colaborador e faça seu login interno.",
  ].join("\n");
}

function getEventAnswer(message: string): string | null {
  const text = message.toLowerCase();

  const asksAboutEvents =
    /\b(evento|eventos|storm\s*chat|próximo evento|próximos eventos|datas dos eventos)\b/i.test(text);

  if (!asksAboutEvents) return null;

  if (/\b(horário|horarios|hora|tema|temas|palestrante|palestrantes|programação|programacao|inscrição|inscricao)\b/i.test(text)) {
    return [
      "Aqui estão os eventos cadastrados da STORMEX:",
      "",
      "**Storm Chat**",
      "- Data: 24 de outubro de 2027.",
      "- Local: Storm Chat.",
      "",
      "**Storm Chat**",
      "- Data: 8 de novembro de 2027.",
      "- Local: Storm Chat.",
      "",
      "Os horários, temas, palestrantes e demais detalhes ainda não foram cadastrados.",
    ].join("\n");
  }

  if (/\b(onde|local|localização|localizacao)\b/i.test(text)) {
    return [
      "Os dois eventos cadastrados são do **Storm Chat**.",
      "",
      "- **24 de outubro de 2027** — Local: Storm Chat.",
      "- **8 de novembro de 2027** — Local: Storm Chat.",
    ].join("\n");
  }

  return [
    "Estes são os próximos eventos cadastrados da STORMEX:",
    "",
    "**1. Storm Chat**",
    "- Data: 24 de outubro de 2027.",
    "- Local: Storm Chat.",
    "",
    "**2. Storm Chat**",
    "- Data: 8 de novembro de 2027.",
    "- Local: Storm Chat.",
    "",
    "Ainda não temos horários, temas ou programação cadastrados.",
  ].join("\n");
}

function getOffensiveAnswer(message: string): string | null {
  const normalized = normalizeText(message);

  const asksAboutOffensive =
    /\b(furacaozinho|ofensiva|ofensivas|sequencia|sequencias|streak)\b/i.test(normalized);

  if (!asksAboutOffensive) return null;

  const asksAboutStatus =
    /\b(minha|minhas|meu|meus|como esta|como ta|quantos dias|quantas dias|qual minha|qual meu|atual)\b/i.test(normalized);

  if (asksAboutStatus) {
    return [
      "Sua ofensiva atual está em **12 dias**! 🌪️",
      "",
      "Continue participando dos próximos eventos da STORMEX para aumentar sua ofensiva. Cada participação conta!",
      "",
      "Vamos manter essa sequência ativa!",
    ].join("\n");
  }

  const asksAboutRecovery =
    /\b(perdi|perder|perdida|perdido|recuperar|recuperacao|voltar|restaurar)\b/i.test(normalized);

  if (asksAboutRecovery) {
    return [
      "No Furacãozinho, cada participação em um evento aumenta sua ofensiva.",
      "",
      "- Se faltar a um evento, toda a sequência acumulada é perdida.",
      "- Uma ofensiva perdida não pode ser recuperada.",
      "",
      "Continue participando dos eventos da STORMEX!",
    ].join("\n");
  }

  return [
    "Sua ofensiva está em **12 dias**! 🌪️",
    "",
    "Continue participando dos próximos eventos da STORMEX para aumentar sua sequência.",
  ].join("\n");
}

// ==========================================
// STATUS DA IA
// ==========================================

router.get("/chat/status", (_req, res): void => {
  res.json(
    GetChatStatusResponse.parse({
      configured: Boolean(process.env.GROQ_API_KEY),
      model: GROQ_MODEL,
    }),
  );
});

// ==========================================
// CONVERSAS
// ==========================================

router.get("/conversations", ownerSession, (req, res): void => {
  const ownerId = String(res.locals.ownerId);

  const result = conversations
    .filter((item) => item.ownerId === ownerId)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  res.json(ListConversationsResponse.parse(result));
});

router.post(
  "/conversations",
  sameOriginWrite,
  ownerSession,
  chatRateLimit,
  (req, res): void => {
    const profile = req.body?.profile;

    if (profile !== "internal" && profile !== "external") {
      res.status(400).json({
        error: "Selecione um perfil válido para iniciar a conversa.",
        code: "INVALID_PROFILE",
      });
      return;
    }

    const now = new Date();

    const conversation: Conversation = {
      id: randomUUID(),
      title: "Nova conversa",
      ownerId: String(res.locals.ownerId),
      profile,
      createdAt: now,
      updatedAt: now,
    };

    conversations.push(conversation);

    res.status(201).json(CreateConversationResponse.parse(conversation));
  },
);

router.get(
  "/conversations/:conversationId/messages",
  ownerSession,
  (req, res): void => {
    const params = GetConversationMessagesParams.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        error: "O identificador da conversa é inválido.",
        code: "INVALID_CONVERSATION_ID",
      });
      return;
    }

    const ownerId = String(res.locals.ownerId);

    const conversation = conversations.find(
      (item) =>
        item.id === params.data.conversationId &&
        item.ownerId === ownerId,
    );

    if (!conversation) {
      res.status(404).json({
        error: "Conversa não encontrada.",
        code: "CONVERSATION_NOT_FOUND",
      });
      return;
    }

    const result = messages.filter(
      (item) => item.conversationId === conversation.id,
    );

    res.json(GetConversationMessagesResponse.parse(result));
  },
);

// ==========================================
// CHAT DA ESTELAR
// ==========================================

router.post(
  "/chat",
  sameOriginWrite,
  ownerSession,
  chatRateLimit,
  async (req, res): Promise<void> => {
    const parsed = SendChatMessageBody.safeParse(req.body);

    if (!parsed.success || !parsed.data.message.trim()) {
      res.status(400).json({
        error: "Escreva uma mensagem válida.",
        code: "INVALID_MESSAGE",
      });
      return;
    }

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      res.status(503).json({
        error: "A inteligência artificial ainda precisa ser configurada.",
        code: "AI_NOT_CONFIGURED",
      });
      return;
    }

    const ownerId = String(res.locals.ownerId);

    let conversation = parsed.data.conversationId
      ? conversations.find(
          (item) =>
            item.id === parsed.data.conversationId &&
            item.ownerId === ownerId,
        )
      : undefined;

    if (parsed.data.conversationId && !conversation) {
      res.status(404).json({
        error: "Conversa não encontrada.",
        code: "CONVERSATION_NOT_FOUND",
      });
      return;
    }

    if (conversation && conversation.profile !== parsed.data.profile) {
      res.status(400).json({
        error: "O perfil desta conversa não pode ser alterado.",
        code: "CONVERSATION_PROFILE_MISMATCH",
      });
      return;
    }

    const profile: Profile = conversation?.profile ?? parsed.data.profile;

    const systemContext =
      profile === "internal"
        ? internalStormexContext
        : externalStormexContext;

    const messageText = parsed.data.message.trim();

    const history = conversation
      ? messages
          .filter((item) => item.conversationId === conversation!.id)
          .slice(-30)
      : [];

    try {
      let answer: string | null = null;

      answer = getOffensiveAnswer(messageText);

      if (!answer && profile === "external") {
        answer = getExternalAccessRefusal(messageText);
      }

      if (!answer) {
        answer = getEventAnswer(messageText);
      }

      if (!answer) {
        const response = await fetch(GROQ_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: GROQ_MODEL,
            messages: [
              { role: "system", content: systemContext },
              ...history.map((item) => ({
                role: item.role,
                content: item.content,
              })),
              { role: "user", content: messageText },
            ],
            max_completion_tokens: 1024,
          }),
          signal: AbortSignal.timeout(45000),
        });

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };

        if (!response.ok) {
          res.status(502).json({
            error: "Não foi possível obter uma resposta da inteligência artificial. Verifique a configuração da Groq.",
            code: "AI_PROVIDER_ERROR",
          });
          return;
        }

        answer = data.choices?.[0]?.message?.content?.trim() ?? null;
      }

      if (!answer) {
        res.status(502).json({
          error: "A inteligência artificial retornou uma resposta vazia.",
          code: "AI_EMPTY_RESPONSE",
        });
        return;
      }

      const now = new Date();

      if (!conversation) {
        conversation = {
          id: randomUUID(),
          title: messageText.slice(0, 80),
          ownerId,
          profile,
          createdAt: now,
          updatedAt: now,
        };

        conversations.push(conversation);
      } else {
        conversation.updatedAt = now;

        if (conversation.title === "Nova conversa") {
          conversation.title = messageText.slice(0, 80);
        }
      }

      const userMessage: Message = {
        id: randomUUID(),
        conversationId: conversation.id,
        role: "user",
        content: messageText,
        createdAt: now,
      };

      const assistantMessage: Message = {
        id: randomUUID(),
        conversationId: conversation.id,
        role: "assistant",
        content: answer,
        createdAt: new Date(),
      };

      messages.push(userMessage, assistantMessage);

      res.json(
        SendChatMessageResponse.parse({
          conversation,
          userMessage,
          assistantMessage,
        }),
      );
    } catch {
      res.status(502).json({
        error: "Falha ao conectar com a inteligência artificial. Tente novamente.",
        code: "AI_CONNECTION_FAILED",
      });
    }
  },
);

export default router;
