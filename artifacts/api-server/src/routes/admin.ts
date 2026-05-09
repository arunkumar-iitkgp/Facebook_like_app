import { Router, type IRouter } from "express";
import { eq, sql, desc, or } from "drizzle-orm";
import { db, usersTable, postsTable, commentsTable, friendshipsTable, likesTable } from "@workspace/db";
import { BanUserParams, BanUserBody, ListAdminUsersQueryParams, ListAdminPostsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

function requireAdmin(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): Promise<number | null> {
  return (async () => {
    const userId = (req.session as Record<string, unknown>).userId as number | undefined;
    if (!userId) {
      res.status(401).json({ error: "Not authenticated" });
      return null;
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user?.isAdmin) {
      res.status(403).json({ error: "Admin access required" });
      return null;
    }
    return userId;
  })();
}

router.get("/admin/stats", async (req, res): Promise<void> => {
  const adminId = await requireAdmin(req, res);
  if (!adminId) return;

  const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  const [postCount] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable);
  const [commentCount] = await db.select({ count: sql<number>`count(*)::int` }).from(commentsTable);
  const [friendCount] = await db.select({ count: sql<number>`count(*)::int` }).from(friendshipsTable);
  const [newUsersToday] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable).where(sql`${usersTable.createdAt} >= NOW() - INTERVAL '1 day'`);
  const [newPostsToday] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable).where(sql`${postsTable.createdAt} >= NOW() - INTERVAL '1 day'`);
  const [bannedCount] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.isBanned, true));
  const [activeThisWeek] = await db.select({ count: sql<number>`count(distinct author_id)::int` }).from(postsTable).where(sql`${postsTable.createdAt} >= NOW() - INTERVAL '7 days'`);

  res.json({
    totalUsers: userCount?.count ?? 0,
    totalPosts: postCount?.count ?? 0,
    totalComments: commentCount?.count ?? 0,
    totalFriendships: friendCount?.count ?? 0,
    newUsersToday: newUsersToday?.count ?? 0,
    newPostsToday: newPostsToday?.count ?? 0,
    bannedUsers: bannedCount?.count ?? 0,
    activeUsersThisWeek: activeThisWeek?.count ?? 0,
  });
});

router.get("/admin/users", async (req, res): Promise<void> => {
  const adminId = await requireAdmin(req, res);
  if (!adminId) return;

  const params = ListAdminUsersQueryParams.safeParse(req.query);
  const limit = params.success ? (params.data.limit ?? 20) : 20;
  const offset = params.success ? (params.data.offset ?? 0) : 0;

  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt)).limit(limit).offset(offset);

  const result = await Promise.all(
    users.map(async (u) => {
      const [friendCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(friendshipsTable).where(sql`${friendshipsTable.userId1} = ${u.id} OR ${friendshipsTable.userId2} = ${u.id}`);
      const [postCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(postsTable).where(eq(postsTable.authorId, u.id));
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        avatarUrl: u.avatarUrl ?? null,
        isAdmin: u.isAdmin,
        isBanned: u.isBanned,
        friendCount: friendCountRow?.count ?? 0,
        postCount: postCountRow?.count ?? 0,
        createdAt: u.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

router.post("/admin/users/:userId/ban", async (req, res): Promise<void> => {
  const adminId = await requireAdmin(req, res);
  if (!adminId) return;

  const params = BanUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const body = BanUserBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  await db.update(usersTable).set({ isBanned: body.data.banned }).where(eq(usersTable.id, params.data.userId));
  res.json({ message: body.data.banned ? "User banned" : "User unbanned" });
});

router.get("/admin/posts", async (req, res): Promise<void> => {
  const adminId = await requireAdmin(req, res);
  if (!adminId) return;

  const params = ListAdminPostsQueryParams.safeParse(req.query);
  const limit = params.success ? (params.data.limit ?? 20) : 20;
  const offset = params.success ? (params.data.offset ?? 0) : 0;

  const posts = await db.select().from(postsTable).orderBy(desc(postsTable.createdAt)).limit(limit).offset(offset);

  const result = await Promise.all(
    posts.map(async (post) => {
      const [author] = await db.select().from(usersTable).where(eq(usersTable.id, post.authorId));
      const [likeCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(likesTable).where(eq(likesTable.postId, post.id));
      const [commentCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(commentsTable).where(eq(commentsTable.postId, post.id));
      return {
        id: post.id,
        content: post.content,
        imageUrl: post.imageUrl ?? null,
        authorId: post.authorId,
        authorName: author?.name ?? "",
        authorAvatarUrl: author?.avatarUrl ?? null,
        likeCount: likeCountRow?.count ?? 0,
        commentCount: commentCountRow?.count ?? 0,
        isLikedByMe: false,
        createdAt: post.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

export default router;
