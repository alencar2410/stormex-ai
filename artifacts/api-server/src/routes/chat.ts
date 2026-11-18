import { and, asc, desc, eq } from "drizzle-orm";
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
import { conversationsTable, db, messagesTable } from "@workspace/db";
import { chatRateLimit } from "../middlewares/session-rate-limit";
import { ownerSession } from "../middlewares/owner-session";
import { sameOriginWrite } from "../middlewares/same-origin-write";

const router: IRouter = Router();
const GROQ_MODEL = "openai/gpt-oss-20b";
const MAX_CONTEXT_MESSAGES = 30;
const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";

type GroqChatCompletion = {
  choices?: Array<{
    message?: { content?: unknown };
  }>;
  error?: { code?: string; type?: string };
};

function extractText(response: GroqChatCompletion): string {
  const content = response.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.trim() : "";
}

router.get("/chat/status", (_req, res): void => {
  res.json(
    GetChatStatusResponse.parse({
      configured: Boolean(process.env.GROQ_API_KEY),
      model: GROQ_MODEL,
    }),
  );
});

router.get("/conversations", ownerSession, async (_req, res): Promise<void> => {
  const ownerId = String(res.locals.ownerId);
  const conversations = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.ownerId, ownerId))
    .orderBy(desc(conversationsTable.updatedAt));

  res.json(ListConversationsResponse.parse(conversations));
});

router.post(
  "/conversations",
  sameOriginWrite,
  ownerSession,
  chatRateLimit,
  async (_req, res): Promise<void> => {
    const [conversation] = await db
      .insert(conversationsTable)
      .values({ ownerId: String(res.locals.ownerId) })
      .returning();

    res
      .status(201)
      .json(CreateConversationResponse.parse(conversation));
  },
);

router.get(
  "/conversations/:conversationId/messages",
  ownerSession,
  async (req, res): Promise<void> => {
    const params = GetConversationMessagesParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({
        error: "O identificador da conversa é inválido.",
        code: "INVALID_CONVERSATION_ID",
      });
      return;
    }

    const ownerId = String(res.locals.ownerId);
    const [conversation] = await db
      .select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(
        and(
          eq(conversationsTable.id, params.data.conversationId),
          eq(conversationsTable.ownerId, ownerId),
        ),
      );

    if (!conversation) {
      res.status(404).json({
        error: "Conversa não encontrada.",
        code: "CONVERSATION_NOT_FOUND",
      });
      return;
    }

    const messages = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, params.data.conversationId))
      .orderBy(asc(messagesTable.createdAt));

    res.json(GetConversationMessagesResponse.parse(messages));
  },
);

router.post(
  "/chat",
  sameOriginWrite,
  ownerSession,
  chatRateLimit,
  async (req, res): Promise<void> => {
    const parsed = SendChatMessageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Revise a mensagem. Ela precisa ter entre 1 e 4.000 caracteres.",
        code: "INVALID_MESSAGE",
      });
      return;
    }

    const messageText = parsed.data.message.trim();
    if (!messageText) {
      res.status(400).json({
        error: "Escreva uma mensagem antes de enviar.",
        code: "EMPTY_MESSAGE",
      });
      return;
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: "A integração ainda não está configurada. Adicione GROQ_API_KEY em Secrets para ativar o chat.",
        code: "AI_NOT_CONFIGURED",
      });
      return;
    }

    const ownerId = String(res.locals.ownerId);
    let existingConversation:
      | typeof conversationsTable.$inferSelect
      | undefined;
    let history: Array<typeof messagesTable.$inferSelect> = [];

    if (parsed.data.conversationId) {
      const [conversation] = await db
        .select()
        .from(conversationsTable)
        .where(
          and(
            eq(conversationsTable.id, parsed.data.conversationId),
            eq(conversationsTable.ownerId, ownerId),
          ),
        );

      if (!conversation) {
        res.status(404).json({
          error: "Conversa não encontrada.",
          code: "CONVERSATION_NOT_FOUND",
        });
        return;
      }

      existingConversation = conversation;
      history = await db
        .select()
        .from(messagesTable)
        .where(eq(messagesTable.conversationId, conversation.id))
        .orderBy(asc(messagesTable.createdAt));
    }

    const messages = [
      {
        role: "system" as const,
        content:
          "Você é a STORMEX AI, uma assistente corporativa clara e cuidadosa. Responda em português do Brasil, a menos que o usuário peça outro idioma. Não invente fatos e indique incertezas.",
      },
      ...history.slice(-MAX_CONTEXT_MESSAGES).map((item) => ({
        role: item.role,
        content: item.content,
      })),
      { role: "user" as const, content: messageText },
    ];

    let providerResponse: Response;
    try {
      providerResponse = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages,
          max_completion_tokens: 1024,
        }),
        signal: AbortSignal.timeout(45_000),
      });
    } catch (error) {
      req.log.error({ err: error }, "Groq request failed");
      const timedOut =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      res.status(timedOut ? 504 : 502).json({
        error: timedOut
          ? "A resposta demorou demais. Tente novamente."
          : "Não foi possível conectar ao serviço de IA. Tente novamente.",
        code: timedOut ? "AI_TIMEOUT" : "AI_CONNECTION_FAILED",
      });
      return;
    }

    let providerData: GroqChatCompletion | null = null;
    try {
      providerData = (await providerResponse.json()) as GroqChatCompletion;
    } catch {
      providerData = null;
    }

    if (!providerResponse.ok || !providerData) {
      const providerCode = providerData?.error?.code;
      req.log.warn(
        {
          status: providerResponse.status,
          providerCode,
        },
        "Groq returned an unsuccessful response",
      );
      const isRateLimited = providerResponse.status === 429;
      const isAuthError =
        providerResponse.status === 401 || providerResponse.status === 403;
      res.status(isRateLimited ? 429 : 502).json({
        error: isRateLimited
          ? "O limite de uso da Groq foi atingido. Aguarde a renovação do limite gratuito ou confira os limites da sua conta."
          : isAuthError
            ? "A chave GROQ_API_KEY foi rejeitada pela Groq. Revise a chave nos Secrets."
            : "A Groq não conseguiu responder. Verifique a conexão, o modelo e os limites da conta.",
        code: isRateLimited
          ? "GROQ_RATE_LIMITED"
          : isAuthError
            ? "GROQ_KEY_REJECTED"
            : "GROQ_PROVIDER_ERROR",
      });
      return;
    }

    const assistantText = extractText(providerData);
    if (!assistantText) {
      res.status(502).json({
        error: "O serviço de IA retornou uma resposta vazia. Tente novamente.",
        code: "AI_EMPTY_RESPONSE",
      });
      return;
    }

    const saved = await db.transaction(async (tx) => {
      let conversation = existingConversation;

      if (!conversation) {
        const [created] = await tx
          .insert(conversationsTable)
          .values({
            ownerId,
            title: messageText.slice(0, 80),
          })
          .returning();
        conversation = created;
      } else {
        const [updated] = await tx
          .update(conversationsTable)
          .set({
            title:
              conversation.title === "Nova conversa"
                ? messageText.slice(0, 80)
                : conversation.title,
            updatedAt: new Date(),
          })
          .where(eq(conversationsTable.id, conversation.id))
          .returning();
        conversation = updated;
      }

      const [userMessage] = await tx
        .insert(messagesTable)
        .values({
          conversationId: conversation.id,
          role: "user",
          content: messageText,
        })
        .returning();
      const [assistantMessage] = await tx
        .insert(messagesTable)
        .values({
          conversationId: conversation.id,
          role: "assistant",
          content: assistantText,
        })
        .returning();

      return { conversation, userMessage, assistantMessage };
    });

    res.json(
      SendChatMessageResponse.parse({
        conversation: saved.conversation,
        userMessage: saved.userMessage,
        assistantMessage: saved.assistantMessage,
      }),
    );
  },
);

export default router;
