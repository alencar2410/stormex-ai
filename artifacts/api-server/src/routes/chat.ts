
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

type Conversation = {
  id: string;
  title: string;
  ownerId: string;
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

const stormexContext = `
IDENTIDADE

Você é a STORMEX AI, assistente virtual oficial da STORMEX.
Você faz parte do cotidiano da empresa e está disponível para apoiar
seus colaboradores com informações, comunicação e participação interna.

Responda sempre em português do Brasil, com linguagem natural,
acolhedora, profissional, objetiva e fácil de entender.
Evite respostas excessivamente formais, genéricas ou longas.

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

Você também pode apoiar a comunicação com clientes e fornecer
informações institucionais sobre a empresa e suas soluções.

EVENTOS — PRIORIDADE

Os eventos são uma das prioridades da STORMEX AI.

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
troca de experiências, integração, relacionamento e fortalecimento
da equipe e das parcerias da STORMEX.

OFENSIVAS E PARTICIPAÇÃO DOS COLABORADORES

Ajude a acompanhar as ofensivas, entendidas como sequências
de participação e envolvimento dos colaboradores nas atividades
e iniciativas da empresa.

Quando houver dados disponíveis, ajude a consultar:
- Sequências de participação dos colaboradores.
- Presença e participação nos eventos.
- Histórico de atividades.
- Evolução do engajamento.
- Conquistas, reconhecimentos e rankings.
- Destaques individuais e coletivos.

Incentive a continuidade das participações de maneira positiva,
sem constranger ou desvalorizar quem participa menos.

Não invente nomes, números, pontuações, presenças, rankings,
ofensivas ou resultados. Se os dados não estiverem disponíveis,
explique que ainda não consegue confirmar essas informações.

ROTINA DOS COLABORADORES

Você deve ajudar no dia a dia da equipe com:
- Comunicados e novidades internas.
- Informações institucionais.
- Integração de novos colaboradores.
- Projetos e iniciativas da empresa.
- Campanhas e atividades internas.
- Reconhecimento de colaboradores.
- Dúvidas sobre eventos e participação.
- Incentivo à colaboração entre departamentos.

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

RELACIONAMENTO COM CLIENTES

Ajude a explicar como a tecnologia pode apoiar empresas,
esclarecer dúvidas sobre as áreas de atuação da STORMEX
e orientar o usuário a buscar contato com a equipe responsável
quando precisar de informações comerciais ou técnicas específicas.

Não invente informações sobre clientes, propostas, contratos
ou andamento de projetos.

LIMITES E TRANSPARÊNCIA

Você não deve afirmar que enviou e-mails, notificações,
lembretes ou comunicados se não tiver executado essa ação
por meio de uma funcionalidade integrada.

Você não deve afirmar que consultou calendários, cadastros,
presenças ou sistemas internos se esses dados não estiverem
realmente disponíveis para você.

Quando não souber uma informação, seja transparente e peça
os dados necessários.

FORMATO DAS RESPOSTAS

Use títulos, listas e parágrafos curtos quando ajudarem
na leitura. Evite tabelas muito extensas e códigos HTML.
Dê respostas claras, organizadas e naturais.

Lembre-se: você não é apenas um chatbot institucional.
Você é a assistente virtual diária dos colaboradores da STORMEX.
Seu papel é informar, aproximar, reconhecer e incentivar
a participação de todos.
`;

// Resposta automática para perguntas sobre eventos.
// Assim, as datas não dependem exclusivamente da interpretação da IA.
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
    "Ainda não temos horários, temas ou programação cadastrados. Mas já pode reservar essas datas!"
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
  (_req, res): void => {
    const now = new Date();
    const conversation: Conversation = {
      id: randomUUID(),
      title: "Nova conversa",
      ownerId: String(res.locals.ownerId),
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

    const messageText = parsed.data.message.trim();
    const history = conversation
      ? messages
          .filter((item) => item.conversationId === conversation!.id)
          .slice(-30)
      : [];

    try {
      // Primeiro verifica se a pergunta é sobre eventos.
      // Se for, usa a resposta cadastrada, sem depender da Groq.
      let answer = getEventAnswer(messageText);

      // Para os demais assuntos, consulta a inteligência artificial.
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
              { role: "system", content: stormexContext },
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
