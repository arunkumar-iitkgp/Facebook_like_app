import { Router, type IRouter } from "express";
import { eq, sql, and, or, inArray, ne } from "drizzle-orm";
import { db, postsTable, usersTable, likesTable, commentsTable, friendshipsTable, notificationsTable } from "@workspace/db";
import { GetFeedQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

async function serializePost(post: typeof postsTable.$inferSelect, meId?: number) {
  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, post.authorId));
  const [likeCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(likesTable).where(eq(likesTable.postId, post.id));
  const [commentCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(commentsTable).where(eq(commentsTable.postId, post.id));
  const isLiked = meId
    ? (await db.select().from(likesTable).where(and(eq(likesTable.postId, post.id), eq(likesTable.userId, meId)))).length > 0
    : false;

  return {
    id: post.id,
    content: post.content,
    imageUrl: post.imageUrl ?? null,
    authorId: post.authorId,
    authorName: author?.name ?? "",
    authorAvatarUrl: author?.avatarUrl ?? null,
    likeCount: likeCountRow?.count ?? 0,
    commentCount: commentCountRow?.count ?? 0,
    isLikedByMe: isLiked,
    createdAt: post.createdAt.toISOString(),
  };
}

router.get("/feed", async (req, res): Promise<void> => {
  const meId = (req.session as Record<string, unknown>).userId as number | undefined;
  const params = GetFeedQueryParams.safeParse(req.query);
  const limit = params.success ? (params.data.limit ?? 20) : 20;
  const offset = params.success ? (params.data.offset ?? 0) : 0;

  let friendIds: number[] = [];
  if (meId) {
    const friendships = await db
      .select()
      .from(friendshipsTable)
      .where(or(eq(friendshipsTable.userId1, meId), eq(friendshipsTable.userId2, meId)));
    friendIds = friendships.map((f) => (f.userId1 === meId ? f.userId2 : f.userId1));
  }

  const authorIds = meId ? [...friendIds, meId] : [];

  const posts = authorIds.length > 0
    ? await db
        .select()
        .from(postsTable)
        .where(inArray(postsTable.authorId, authorIds))
        .orderBy(sql`${postsTable.createdAt} DESC`)
        .limit(limit)
        .offset(offset)
    : await db
        .select()
        .from(postsTable)
        .orderBy(sql`${postsTable.createdAt} DESC`)
        .limit(limit)
        .offset(offset);

  const result = await Promise.all(posts.map((p) => serializePost(p, meId)));
  res.json(result);
});

router.get("/feed/suggestions", async (req, res): Promise<void> => {
  const meId = (req.session as Record<string, unknown>).userId as number | undefined;

  if (!meId) {
    const users = await db.select().from(usersTable).limit(5);
    const result = await Promise.all(
      users.map(async (u) => {
        const [friendCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(friendshipsTable).where(sql`${friendshipsTable.userId1} = ${u.id} OR ${friendshipsTable.userId2} = ${u.id}`);
        const [postCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable).where(eq(postsTable.authorId, u.id));
        return { id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl ?? null, coverUrl: u.coverUrl ?? null, bio: u.bio ?? null, location: u.location ?? null, website: u.website ?? null, isAdmin: u.isAdmin, isBanned: u.isBanned, friendCount: friendCountRow?.count ?? 0, postCount: postCountRow?.count ?? 0, createdAt: u.createdAt.toISOString() };
      })
    );
    res.json(result);
    return;
  }

  const friendships = await db
    .select()
    .from(friendshipsTable)
    .where(or(eq(friendshipsTable.userId1, meId), eq(friendshipsTable.userId2, meId)));
  const friendIds = friendships.map((f) => (f.userId1 === meId ? f.userId2 : f.userId1));
  const excludeIds = [...friendIds, meId];

  const candidates = await db
    .select()
    .from(usersTable)
    .where(
      excludeIds.length > 0
        ? sql`${usersTable.id} NOT IN (${sql.join(excludeIds.map((id) => sql`${id}`), sql`, `)})`
        : sql`1=1`
    )
    .limit(6);

  const result = await Promise.all(
    candidates.map(async (u) => {
      const [friendCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(friendshipsTable).where(sql`${friendshipsTable.userId1} = ${u.id} OR ${friendshipsTable.userId2} = ${u.id}`);
      const [postCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable).where(eq(postsTable.authorId, u.id));
      return { id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl ?? null, coverUrl: u.coverUrl ?? null, bio: u.bio ?? null, location: u.location ?? null, website: u.website ?? null, isAdmin: u.isAdmin, isBanned: u.isBanned, friendCount: friendCountRow?.count ?? 0, postCount: postCountRow?.count ?? 0, createdAt: u.createdAt.toISOString() };
    })
  );

  res.json(result);
});

router.get("/feed/stats", async (_req, res): Promise<void> => {
  const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  const [postCount] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable);
  const [friendCount] = await db.select({ count: sql<number>`count(*)::int` }).from(friendshipsTable);
  const [postsToday] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable).where(sql`${postsTable.createdAt} >= NOW() - INTERVAL '1 day'`);

  res.json({
    totalUsers: userCount?.count ?? 0,
    totalPosts: postCount?.count ?? 0,
    totalFriendships: friendCount?.count ?? 0,
    postsToday: postsToday?.count ?? 0,
  });
});

export default router;
