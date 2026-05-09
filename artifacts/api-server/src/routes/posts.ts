import { Router, type IRouter } from "express";
import { eq, sql, and } from "drizzle-orm";
import { db, postsTable, usersTable, likesTable, commentsTable, notificationsTable } from "@workspace/db";
import { CreatePostBody, GetPostParams, DeletePostParams, ListPostsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): number | null {
  const userId = (req.session as Record<string, unknown>).userId as number | undefined;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return null;
  }
  return userId;
}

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

router.get("/posts", async (req, res): Promise<void> => {
  const meId = (req.session as Record<string, unknown>).userId as number | undefined;
  const params = ListPostsQueryParams.safeParse(req.query);
  const limit = params.success ? (params.data.limit ?? 20) : 20;
  const offset = params.success ? (params.data.offset ?? 0) : 0;

  const posts = await db
    .select()
    .from(postsTable)
    .orderBy(sql`${postsTable.createdAt} DESC`)
    .limit(limit)
    .offset(offset);

  const result = await Promise.all(posts.map((p) => serializePost(p, meId)));
  res.json(result);
});

router.post("/posts", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const parsed = CreatePostBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [post] = await db
    .insert(postsTable)
    .values({ content: parsed.data.content, imageUrl: parsed.data.imageUrl, authorId: meId })
    .returning();

  res.status(201).json(await serializePost(post, meId));
});

router.get("/posts/:postId", async (req, res): Promise<void> => {
  const meId = (req.session as Record<string, unknown>).userId as number | undefined;
  const params = GetPostParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid post id" });
    return;
  }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, params.data.postId));
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  res.json(await serializePost(post, meId));
});

router.delete("/posts/:postId", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = DeletePostParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid post id" });
    return;
  }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, params.data.postId));
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  const [me] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
  if (post.authorId !== meId && !me?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(postsTable).where(eq(postsTable.id, params.data.postId));
  res.json({ message: "Post deleted" });
});

// Like toggle
router.post("/posts/:postId/like", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = GetPostParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid post id" });
    return;
  }

  const postId = params.data.postId;
  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId));
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  const [existing] = await db.select().from(likesTable).where(and(eq(likesTable.postId, postId), eq(likesTable.userId, meId)));

  let liked: boolean;
  if (existing) {
    await db.delete(likesTable).where(and(eq(likesTable.postId, postId), eq(likesTable.userId, meId)));
    liked = false;
  } else {
    await db.insert(likesTable).values({ postId, userId: meId });
    liked = true;

    if (post.authorId !== meId) {
      const [actor] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
      await db.insert(notificationsTable).values({
        userId: post.authorId,
        type: "like",
        message: `${actor?.name ?? "Someone"} liked your post`,
        actorId: meId,
        postId,
      });
    }
  }

  const [likeCountRow] = await db.select({ count: sql<number>`count(*)::int` }).from(likesTable).where(eq(likesTable.postId, postId));
  res.json({ liked, likeCount: likeCountRow?.count ?? 0 });
});

export default router;
