import { Router, type IRouter } from "express";
import { eq, ilike, sql, or, and, ne } from "drizzle-orm";
import { db, usersTable, friendshipsTable, postsTable, friendRequestsTable } from "@workspace/db";
import { GetUserParams, UpdateUserParams, UpdateUserBody, ListUsersQueryParams } from "@workspace/api-zod";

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

router.get("/users", async (req, res): Promise<void> => {
  const params = ListUsersQueryParams.safeParse(req.query);
  const q = params.success ? (params.data.q ?? "") : "";
  const limit = params.success ? (params.data.limit ?? 20) : 20;

  const users = q
    ? await db.select().from(usersTable).where(ilike(usersTable.name, `%${q}%`)).limit(limit)
    : await db.select().from(usersTable).limit(limit);

  const result = await Promise.all(users.map(serializeUser));
  res.json(result);
});

router.get("/users/:userId", async (req, res): Promise<void> => {
  const meId = (req.session as Record<string, unknown>).userId as number | undefined;
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const serialized = await serializeUser(user);

  let friendStatus: string | null = null;
  if (meId && meId !== user.id) {
    const [friendship] = await db
      .select()
      .from(friendshipsTable)
      .where(or(
        and(eq(friendshipsTable.userId1, meId), eq(friendshipsTable.userId2, user.id)),
        and(eq(friendshipsTable.userId1, user.id), eq(friendshipsTable.userId2, meId)),
      ));

    if (friendship) {
      friendStatus = "friends";
    } else {
      const [sentReq] = await db
        .select()
        .from(friendRequestsTable)
        .where(and(eq(friendRequestsTable.senderId, meId), eq(friendRequestsTable.receiverId, user.id), eq(friendRequestsTable.status, "pending")));
      if (sentReq) {
        friendStatus = "pending_sent";
      } else {
        const [receivedReq] = await db
          .select()
          .from(friendRequestsTable)
          .where(and(eq(friendRequestsTable.senderId, user.id), eq(friendRequestsTable.receiverId, meId), eq(friendRequestsTable.status, "pending")));
        if (receivedReq) {
          friendStatus = "pending_received";
        }
      }
    }
  }

  res.json({ ...serialized, friendStatus });
});

router.patch("/users/:userId", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  if (params.data.userId !== meId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const body = UpdateUserBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set({
      ...(body.data.name ? { name: body.data.name } : {}),
      ...(body.data.bio !== undefined ? { bio: body.data.bio } : {}),
      ...(body.data.location !== undefined ? { location: body.data.location } : {}),
      ...(body.data.website !== undefined ? { website: body.data.website } : {}),
      ...(body.data.avatarUrl !== undefined ? { avatarUrl: body.data.avatarUrl } : {}),
      ...(body.data.coverUrl !== undefined ? { coverUrl: body.data.coverUrl } : {}),
    })
    .where(eq(usersTable.id, meId))
    .returning();

  res.json(await serializeUser(user));
});

router.get("/users/:userId/posts", async (req, res): Promise<void> => {
  const meId = (req.session as Record<string, unknown>).userId as number | undefined;
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const { userId } = params.data;
  const posts = await db
    .select()
    .from(postsTable)
    .where(eq(postsTable.authorId, userId))
    .orderBy(sql`${postsTable.createdAt} DESC`)
    .limit(20);

  const { commentsTable, likesTable } = await import("@workspace/db");

  const result = await Promise.all(
    posts.map(async (post) => {
      const [author] = await db.select().from(usersTable).where(eq(usersTable.id, post.authorId));
      const [likeCount] = await db.select({ count: sql<number>`count(*)::int` }).from(likesTable).where(eq(likesTable.postId, post.id));
      const [commentCount] = await db.select({ count: sql<number>`count(*)::int` }).from(commentsTable).where(eq(commentsTable.postId, post.id));
      const isLiked = meId ? (await db.select().from(likesTable).where(and(eq(likesTable.postId, post.id), eq(likesTable.userId, meId)))).length > 0 : false;

      return {
        id: post.id,
        content: post.content,
        imageUrl: post.imageUrl ?? null,
        authorId: post.authorId,
        authorName: author?.name ?? "",
        authorAvatarUrl: author?.avatarUrl ?? null,
        likeCount: likeCount?.count ?? 0,
        commentCount: commentCount?.count ?? 0,
        isLikedByMe: isLiked,
        createdAt: post.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

export default router;
