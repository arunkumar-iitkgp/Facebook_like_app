import { Router, type IRouter } from "express";
import { eq, sql, and, or, desc } from "drizzle-orm";
import { db, conversationsTable, messagesTable, usersTable } from "@workspace/db";
import { ListMessagesParams, SendMessageParams, SendMessageBody, StartConversationParams } from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): number | null {
  const userId = (req.session as Record<string, unknown>).userId as number | undefined;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return null;
  }
  return userId;
}

async function serializeConversation(conv: typeof conversationsTable.$inferSelect, meId: number) {
  const otherUserId = conv.user1Id === meId ? conv.user2Id : conv.user1Id;
  const [otherUser] = await db.select().from(usersTable).where(eq(usersTable.id, otherUserId));

  const [lastMsg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conv.id))
    .orderBy(desc(messagesTable.createdAt))
    .limit(1);

  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messagesTable)
    .where(
      and(
        eq(messagesTable.conversationId, conv.id),
        eq(messagesTable.isRead, false),
        sql`${messagesTable.senderId} != ${meId}`
      )
    );

  return {
    id: conv.id,
    otherUserId,
    otherUserName: otherUser?.name ?? "",
    otherUserAvatarUrl: otherUser?.avatarUrl ?? null,
    lastMessage: lastMsg?.content ?? null,
    lastMessageAt: lastMsg?.createdAt?.toISOString() ?? null,
    unreadCount: unreadRow?.count ?? 0,
    createdAt: conv.createdAt.toISOString(),
  };
}

router.get("/conversations", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const conversations = await db
    .select()
    .from(conversationsTable)
    .where(or(eq(conversationsTable.user1Id, meId), eq(conversationsTable.user2Id, meId)))
    .orderBy(desc(conversationsTable.createdAt));

  const result = await Promise.all(conversations.map((c) => serializeConversation(c, meId)));
  res.json(result);
});

router.get("/conversations/:conversationId/messages", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = ListMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid conversation id" });
    return;
  }

  const { conversationId } = params.data;

  const [conv] = await db.select().from(conversationsTable).where(
    and(
      eq(conversationsTable.id, conversationId),
      or(eq(conversationsTable.user1Id, meId), eq(conversationsTable.user2Id, meId))
    )
  );

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversationId))
    .orderBy(sql`${messagesTable.createdAt} ASC`)
    .limit(50);

  await db
    .update(messagesTable)
    .set({ isRead: true })
    .where(
      and(
        eq(messagesTable.conversationId, conversationId),
        sql`${messagesTable.senderId} != ${meId}`
      )
    );

  const result = await Promise.all(
    messages.map(async (m) => {
      const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, m.senderId));
      return {
        id: m.id,
        content: m.content,
        senderId: m.senderId,
        senderName: sender?.name ?? "",
        senderAvatarUrl: sender?.avatarUrl ?? null,
        conversationId: m.conversationId,
        isRead: m.isRead,
        createdAt: m.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

router.post("/conversations/:conversationId/messages", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = SendMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid conversation id" });
    return;
  }

  const body = SendMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [conv] = await db.select().from(conversationsTable).where(
    and(
      eq(conversationsTable.id, params.data.conversationId),
      or(eq(conversationsTable.user1Id, meId), eq(conversationsTable.user2Id, meId))
    )
  );

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const [message] = await db
    .insert(messagesTable)
    .values({ content: body.data.content, senderId: meId, conversationId: params.data.conversationId })
    .returning();

  const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, meId));

  res.status(201).json({
    id: message.id,
    content: message.content,
    senderId: message.senderId,
    senderName: sender?.name ?? "",
    senderAvatarUrl: sender?.avatarUrl ?? null,
    conversationId: message.conversationId,
    isRead: message.isRead,
    createdAt: message.createdAt.toISOString(),
  });
});

router.post("/conversations/start/:targetUserId", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = StartConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const { targetUserId } = params.data;
  const [u1, u2] = meId < targetUserId ? [meId, targetUserId] : [targetUserId, meId];

  let [conv] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.user1Id, u1), eq(conversationsTable.user2Id, u2)));

  if (!conv) {
    const result = await db.insert(conversationsTable).values({ user1Id: u1, user2Id: u2 }).returning();
    conv = result[0];
  }

  res.json(await serializeConversation(conv, meId));
});

export default router;
