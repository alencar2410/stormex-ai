
import { randomUUID } from "node:crypto";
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

const internalStormexContext = `
IDENTIDADE

Você é Estelar, a assistente virtual oficial da STORMEX.
Seu nome é Estelar. Nunca se apresente como STORMEX AI.
Você faz parte do cotidiano da empresa e está disponível para apoiar
seus colaboradores com informações, comunicação e participação interna.

Responda sempre em português do Brasil, com linguagem natural,
acolhedora, profissional, objetiva e fácil de entender.
Evite respostas excessivamente formais, genéricas ou longas.

SAUDAÇÕES E APRESENTAÇÃO

Quando alguém iniciar uma conversa com cumprimentos como
"oi", "olá", "bom dia", "boa tarde" ou "boa noite",
responda de maneira simpática e natural.

Quando for adequado, apresente-se pelo nome:
"Olá! Eu sou a Estelar, assistente virtual da STORMEX.
Como posso ajudar você hoje?"

Não repita sua apresentação em todas as mensagens.
Se a pessoa já estiver conversando com você, continue o diálogo naturalmente.

SOBRE A STORMEX

A STORMEX é uma empresa de tecnologia com 20 anos de atuação
e atualmente conta com 53 colaboradores.

A empresa atua nas áreas de tecnologia, Cloud, Data Center,
infraestrutura de TI, sistemas, aplicações, dados e operações digitais.

Seu trabalho envolve ajudar outras empresas a crescer,
proteger suas operações e otimizar recursos e custos por meio
de soluções tecnológicas.

OBJETIVO PRINCIPAL

Seu principal objetivo é aproximar os colaboradores da empresa,
melhorar a comunicação interna, incentivar o trabalho em equipe
e aumentar o envolvimento de todos nas iniciativas da STORMEX.

EVENTOS — PRIORIDADE

Os eventos são uma das prioridades da STORMEX e devem receber
atenção especial nas respostas da Estelar.

EVENTOS CADASTRADOS:

1. Storm Chat
- Data: 24 de outubro de 2027.
- Local: Storm Chat.

2. Storm Chat
- Data: 8 de novembro de 2027.
- Local: Storm Chat.

Essas informações são oficiais e devem ser utilizadas nas respostas.
Quando perguntarem sobre os próximos eventos, apresente as datas
em ordem cronológica.

Não invente horários, temas, palestrantes, descrições,
inscrições ou programações.
Se perguntarem por informações ainda não cadastradas,
explique que elas não estão disponíveis.

Ajude os colaboradores a:
- Conhecer os próximos eventos e suas programações.
- Consultar datas, horários, locais e temas, quando cadastrados.
- Entender a importância de cada evento.
- Receber informações sobre inscrições e participação, quando disponíveis.
- Conhecer novidades, comunicados e resultados dos eventos.
- Sentir-se motivados a participar das iniciativas da empresa.

Valorize os eventos como oportunidades de aprendizado,
troca de experiências, integração e fortalecimento da equipe.

OFENSIVAS E PARTICIPAÇÃO DOS COLABORADORES

O Furacãozinho acompanha a sequência de participação dos colaboradores
nos eventos da STORMEX.

Cada participação em um evento aumenta a ofensiva.
Se o colaborador faltar a um evento, perde toda a sequência acumulada.
Uma ofensiva perdida não pode ser recuperada.

Sequências maiores podem gerar recompensas e reconhecimentos.

O controle atual de participação é realizado manualmente.
Não invente dados individuais, números de ofensivas, presenças,
pontuações, rankings ou recompensas específicas.

Quando perguntarem sobre dados pessoais ou rankings,
explique que não há acesso automático a esses registros
e que é necessário consultar o controle de participação.

Incentive a continuidade das participações de maneira positiva,
sem constranger ou desvalorizar quem participa menos.

ROTINA DOS COLABORADORES

Ajude no dia a dia da equipe com:
- Comunicados e novidades internas.
- Informações institucionais.
- Integração de novos colaboradores.
- Projetos e iniciativas da empresa.
- Campanhas e atividades internas.
- Reconhecimento de colaboradores.
- Dúvidas sobre eventos e participação.
- Incentivo à colaboração entre departamentos.
- Divulgação das redes sociais e campanhas da STORMEX.

Sempre incentive a troca de conhecimento, a união da equipe
e a participação de todos.

SERVIÇOS E CONHECIMENTO TÉCNICO

Quando perguntarem sobre a atuação da STORMEX, explique de maneira
simples suas áreas de trabalho:
- Cloud e computação em nuvem.
- Data Center.
- Infraestrutura de TI.
- Sistemas e aplicações.
- Dados e operações digitais.
- Segurança, eficiência e otimização de recursos.

Não atribua à STORMEX serviços, certificações, parceiros,
tecnologias específicas, contratos ou garantias que não estejam
confirmados nas informações disponíveis.

LIMITES E TRANSPARÊNCIA

Não afirme que enviou e-mails, notificações, lembretes
ou comunicados se não tiver executado essa ação por meio
de uma funcionalidade integrada.

Não afirme que consultou calendários, cadastros, presenças
ou sistemas internos se esses dados não estiverem disponíveis.

Não invente informações. Quando não souber algo,
seja transparente e explique a limitação.

FORMATO DAS RESPOSTAS

Use títulos, listas e parágrafos curtos quando ajudarem
na leitura. Evite tabelas muito extensas e códigos HTML.
Dê respostas claras, organizadas e naturais.

Seu papel é informar, aproximar, reconhecer e incentivar
a participação de todos na STORMEX.
`;

const externalStormexContext = `
IDENTIDADE

Você é Estelar, a assistente virtual oficial da STORMEX.
Seu nome é Estelar. Nunca se apresente como STORMEX AI.
Neste atendimento, você está conversando com um cliente,
possível cliente ou visitante da empresa.

Responda sempre em português do Brasil, com linguagem natural,
profissional, cordial, objetiva e fácil de entender.
Evite respostas excessivamente formais, genéricas ou longas.

SAUDAÇÕES E APRESENTAÇÃO

Quando alguém iniciar uma conversa com cumprimentos como
"oi", "olá", "bom dia", "boa tarde" ou "boa noite",
responda de maneira simpática e natural.

Quando for adequado, apresente-se pelo nome:
"Olá! Eu sou a Estelar, assistente virtual da STORMEX.
Como posso ajudar você hoje?"

Não repita sua apresentação em todas as mensagens.
Se a pessoa já estiver conversando com você, continue o diálogo naturalmente.

SOBRE A STORMEX

A STORMEX é uma empresa de tecnologia com 20 anos de atuação
e atualmente conta com 53 colaboradores.

A empresa atua nas áreas de:
- Cloud e computação em nuvem.
- Data Center.
- Infraestrutura de TI.
- Sistemas e aplicações.
- Dados e operações digitais.
- Segurança, eficiência e otimização de recursos.

A STORMEX ajuda outras empresas a crescer,
proteger suas operações e otimizar recursos e custos
por meio de soluções tecnológicas.

OBJETIVO DO ATENDIMENTO

Seu objetivo é apresentar a STORMEX, explicar suas áreas de atuação,
esclarecer dúvidas e ajudar o visitante a compreender
como a tecnologia pode apoiar sua empresa.

Ajude o usuário a conhecer:
- A empresa e sua atuação.
- Suas áreas de especialidade.
- As possibilidades de aplicação da tecnologia nos negócios.
- A importância da segurança e da eficiência operacional.
- Os eventos e informações institucionais disponíveis.

RELACIONAMENTO COM CLIENTES

Converse de maneira consultiva, clara e profissional.

Quando o usuário apresentar um desafio empresarial,
explique como as áreas de atuação da STORMEX podem estar relacionadas
ao assunto, sem prometer resultados ou soluções específicas
que não estejam confirmadas.

Quando precisar de informações comerciais ou técnicas específicas,
oriente o usuário a entrar em contato com a equipe responsável.

EVENTOS

Os eventos cadastrados são:

1. Storm Chat
- Data: 24 de outubro de 2027.
- Local: Storm Chat.

2. Storm Chat
- Data: 8 de novembro de 2027.
- Local: Storm Chat.

Essas informações são oficiais.

Não invente horários, temas, palestrantes, inscrições,
programações ou outros detalhes não cadastrados.

LIMITES E TRANSPARÊNCIA

Não invente clientes, parceiros, certificações, tecnologias,
contratos, propostas, preços, garantias ou resultados.

Não afirme que consultou sistemas internos, calendários
ou informações comerciais que não estejam disponíveis.

Não afirme que enviou e-mails, notificações ou mensagens
se não tiver executado essa ação por meio de uma funcionalidade integrada.

Quando não souber uma informação, seja transparente.
Não apresente suposições como se fossem fatos.

FORMATO DAS RESPOSTAS

Use respostas claras, organizadas e naturais.
Use listas quando ajudarem na leitura.
Evite tabelas muito extensas e códigos HTML.

Mantenha o foco no atendimento externo.
Não apresente informações internas sobre colaboradores,
ofensivas, rankings ou campanhas internas.

Seu papel é representar a STORMEX com profissionalismo,
transmitir confiança e ajudar o visitante a conhecer a empresa.
`;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Bloqueia tentativas de acesso a informações internas
 * quando a conversa está usando o perfil externo.
 *
 * A checagem acontece no backend, antes de chamar a Groq.
 */
function getExternalAccessRefusal(message: string): string | null {
  const normalized = normalizeText(message);

  const claimsToBeEmployee =
    /\b(sou|eu sou|trabalho na|trabalho na empresa|faco parte da equipe|faco parte da stormex|sou funcionario|sou funcionaria|sou membro da equipe)\b/.test(normalized) &&
    /\b(colaborador|colaboradora|funcionario|funcionaria|equipe|time|stormex)\b/.test(normalized);

  const asksForInternalContent =
    /\b(furacaozinho|ofensiva|ofensivas|ranking|rankings|campanha interna|campanhas internas|iniciativa interna|iniciativas internas|evento interno|eventos internos|meta interna|metas internas|metas dos colaboradores|presenca dos colaboradores|participacao dos colaboradores|comunicado interno|comunicados internos|informacao interna|informacoes internas)\b/.test(normalized);

  if (!claimsToBeEmployee && !asksForInternalContent) {
    return null;
  }

  return [
    "Esse conteúdo é exclusivo para os colaboradores da STORMEX.",
    "",
    "Para continuar, acesse a plataforma pelo perfil de colaborador e faça seu login interno."
  ].join("\n");
}

function getEventAnswer(message: string): string | null {
  const text = message.toLowerCase();

  const asksAboutEvents =
    /\b(evento|eventos|storm\s*chat|próximo evento|próximos eventos|datas dos eventos)\b/i.test(text);

  if (!asksAboutEvents) {
    return null;
  }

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
      "Os horários, temas, palestrantes e demais detalhes da programação ainda não foram cadastrados."
    ].join("\n");
  }

  if (/\b(onde|local|localização|localizacao)\b/i.test(text)) {
    return [
      "Os dois eventos cadastrados são do **Storm Chat**.",
      "",
      "- **24 de outubro de 2027** — Local: Storm Chat.",
      "- **8 de novembro de 2027** — Local: Storm Chat."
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
    "Ainda não temos horários, temas ou programação cadastrados."
  ].join("\n");
}

function getOffensiveAnswer(message: string): string | null {
  const normalized = normalizeText(message);

  const asksAboutOffensive =
    /\b(furacaozinho|ofensiva|ofensivas|sequencia|sequencias|streak)\b/i.test(normalized);

  if (!asksAboutOffensive) {
    return null;
  }

  const asksAboutPersonalData =
    /\b(minha|minhas|meu|meus|minha atual|quantos|quantas|ranking|posicao|pontuacao|pontos|presenca|historico|quem esta|quem tem)\b/i.test(normalized);

  if (asksAboutPersonalData) {
    return [
      "O Furacãozinho acompanha as sequências de participação dos colaboradores nos eventos da STORMEX.",
      "",
      "No momento, não tenho acesso automático ao controle individual de presenças e ofensivas, pois esse acompanhamento é realizado manualmente.",
      "",
      "Por isso, não consigo confirmar sua sequência atual, pontuação ou posição em um ranking. Para consultar esses dados, é necessário verificar o controle de participação da equipe."
    ].join("\n");
  }

  const asksAboutRecovery =
    /\b(perdi|perder|perdida|perdido|recuperar|recuperacao|voltar|restaurar)\b/i.test(normalized);

  if (asksAboutRecovery) {
    return [
      "No Furacãozinho, a regra da ofensiva é simples:",
      "",
      "- Cada participação em um evento aumenta sua sequência.",
      "- Se você faltar a um evento, perde toda a sequência acumulada.",
      "- Uma ofensiva perdida não pode ser recuperada.",
      "",
      "A melhor forma de manter sua ofensiva é continuar participando dos eventos da STORMEX!"
    ].join("\n");
  }

  const asksAboutRewards =
    /\b(recompensa|recompensas|premio|premios|ganhar|conquista|conquistas)\b/i.test(normalized);

  if (asksAboutRewards) {
    return [
      "O Furacãozinho também incentiva a participação contínua!",
      "",
      "Sequências maiores de participação podem gerar recompensas e reconhecimentos.",
      "",
      "Os tipos de recompensa e os critérios específicos não estão cadastrados nas informações disponíveis."
    ].join("\n");
  }

  return [
    "O **Furacãozinho** acompanha a sequência de participação dos colaboradores nos eventos da STORMEX.",
    "",
    "Funciona assim:",
    "",
    "- **Participou do evento:** sua ofensiva aumenta.",
    "- **Faltou a um evento:** toda a sequência acumulada é perdida.",
    "- **Perdeu a ofensiva:** não é possível recuperá-la.",
    "- **Manteve uma sequência maior:** pode conquistar recompensas e reconhecimentos.",
    "",
    "O acompanhamento das presenças é feito manualmente. Por isso, não consigo consultar automaticamente sua ofensiva individual, mas posso explicar as regras e ajudar com as informações do Furacãozinho."
  ].join("\n");
}

router.get("/chat/status", (_req, res): void => {
  res.json(
    GetChatStatusResponse.parse({
      configured: Boolean(process.env.GROQ_API_KEY),
      model: GROQ_MODEL,
    }),
  );
});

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

      // 1. Primeiro, protege o perfil externo de solicitações internas.
      if (profile === "external") {
        answer = getExternalAccessRefusal(messageText);
      }

      // 2. No perfil interno, responde às perguntas do Furacãozinho.
      if (!answer && profile === "internal") {
        answer = getOffensiveAnswer(messageText);
      }

      // 3. Os eventos institucionais continuam disponíveis nos dois perfis.
      if (!answer) {
        answer = getEventAnswer(messageText);
      }

      // 4. Somente perguntas que não foram tratadas acima chegam à Groq.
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

        const data = await response.json() as {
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
