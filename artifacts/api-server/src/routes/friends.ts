import { Router, type IRouter } from "express";
import { eq, sql, and, or } from "drizzle-orm";
import { db, usersTable, friendshipsTable, friendRequestsTable, notificationsTable, postsTable } from "@workspace/db";
import {
  SendFriendRequestParams,
  AcceptFriendRequestParams,
  DeclineFriendRequestParams,
  RemoveFriendParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): number | null {
  const userId = (req.session as Record<string, unknown>).userId as number | undefined;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return null;
  }
  return userId;
}

async function serializeUser(user: typeof usersTable.$inferSelect) {
  const [friendCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(friendshipsTable)
    .where(sql`${friendshipsTable.userId1} = ${user.id} OR ${friendshipsTable.userId2} = ${user.id}`);

  const [postCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(postsTable)
    .where(eq(postsTable.authorId, user.id));

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    coverUrl: user.coverUrl ?? null,
    bio: user.bio ?? null,
    location: user.location ?? null,
    website: user.website ?? null,
    isAdmin: user.isAdmin,
    isBanned: user.isBanned,
    friendCount: friendCountRow?.count ?? 0,
    postCount: postCountRow?.count ?? 0,
    createdAt: user.createdAt.toISOString(),
  };
}

router.get("/friends", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const friendships = await db
    .select()
    .from(friendshipsTable)
    .where(or(eq(friendshipsTable.userId1, meId), eq(friendshipsTable.userId2, meId)));

  const friendIds = friendships.map((f) => (f.userId1 === meId ? f.userId2 : f.userId1));

  if (friendIds.length === 0) {
    res.json([]);
    return;
  }

  const friends = await Promise.all(
    friendIds.map(async (id) => {
      const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
      return user ? serializeUser(user) : null;
    })
  );

  res.json(friends.filter(Boolean));
});

router.get("/friends/requests", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const requests = await db
    .select()
    .from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.receiverId, meId), eq(friendRequestsTable.status, "pending")));

  const result = await Promise.all(
    requests.map(async (r) => {
      const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, r.senderId));
      return {
        id: r.id,
        senderId: r.senderId,
        senderName: sender?.name ?? "",
        senderAvatarUrl: sender?.avatarUrl ?? null,
        receiverId: r.receiverId,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

router.post("/friends/request/:targetUserId", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = SendFriendRequestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const { targetUserId } = params.data;
  if (targetUserId === meId) {
    res.status(400).json({ error: "Cannot send friend request to yourself" });
    return;
  }

  const [existing] = await db
    .select()
    .from(friendRequestsTable)
    .where(
      or(
        and(eq(friendRequestsTable.senderId, meId), eq(friendRequestsTable.receiverId, targetUserId)),
        and(eq(friendRequestsTable.senderId, targetUserId), eq(friendRequestsTable.receiverId, meId))
      )
    );

  if (existing) {
    res.status(400).json({ error: "Friend request already exists" });
    return;
  }

  const [req_] = await db
    .insert(friendRequestsTable)
    .values({ senderId: meId, receiverId: targetUserId })
    .returning();

  const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
  await db.insert(notificationsTable).values({
    userId: targetUserId,
    type: "friend_request",
    message: `${sender?.name ?? "Someone"} sent you a friend request`,
    actorId: meId,
  });

  res.json({
    id: req_.id,
    senderId: req_.senderId,
    senderName: sender?.name ?? "",
    senderAvatarUrl: sender?.avatarUrl ?? null,
    receiverId: req_.receiverId,
    status: req_.status,
    createdAt: req_.createdAt.toISOString(),
  });
});

router.post("/friends/request/:requestId/accept", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = AcceptFriendRequestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid request id" });
    return;
  }

  const [friendReq] = await db
    .select()
    .from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.id, params.data.requestId), eq(friendRequestsTable.receiverId, meId)));

  if (!friendReq) {
    res.status(404).json({ error: "Friend request not found" });
    return;
  }

  await db.update(friendRequestsTable).set({ status: "accepted" }).where(eq(friendRequestsTable.id, friendReq.id));

  const [u1, u2] = friendReq.senderId < friendReq.receiverId
    ? [friendReq.senderId, friendReq.receiverId]
    : [friendReq.receiverId, friendReq.senderId];

  await db.insert(friendshipsTable).values({ userId1: u1, userId2: u2 }).onConflictDoNothing();

  const [accepter] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
  await db.insert(notificationsTable).values({
    userId: friendReq.senderId,
    type: "friend_accepted",
    message: `${accepter?.name ?? "Someone"} accepted your friend request`,
    actorId: meId,
  });

  res.json({ message: "Friend request accepted" });
});

router.post("/friends/request/:requestId/decline", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = DeclineFriendRequestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid request id" });
    return;
  }

  await db.update(friendRequestsTable).set({ status: "declined" }).where(
    and(eq(friendRequestsTable.id, params.data.requestId), eq(friendRequestsTable.receiverId, meId))
  );

  res.json({ message: "Friend request declined" });
});

router.delete("/friends/:friendUserId", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = RemoveFriendParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const { friendUserId } = params.data;

  await db.delete(friendshipsTable).where(
    or(
      and(eq(friendshipsTable.userId1, meId), eq(friendshipsTable.userId2, friendUserId)),
      and(eq(friendshipsTable.userId1, friendUserId), eq(friendshipsTable.userId2, meId))
    )
  );

  res.json({ message: "Friend removed" });
});

export default router;
