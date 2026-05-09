import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, commentsTable, usersTable, postsTable, notificationsTable } from "@workspace/db";
import { CreateCommentBody, CreateCommentParams, DeleteCommentParams, ListCommentsParams } from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): number | null {
  const userId = (req.session as Record<string, unknown>).userId as number | undefined;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return null;
  }
  return userId;
}

router.get("/posts/:postId/comments", async (req, res): Promise<void> => {
  const params = ListCommentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid post id" });
    return;
  }

  const comments = await db
    .select()
    .from(commentsTable)
    .where(eq(commentsTable.postId, params.data.postId))
    .orderBy(sql`${commentsTable.createdAt} ASC`);

  const result = await Promise.all(
    comments.map(async (comment) => {
      const [author] = await db.select().from(usersTable).where(eq(usersTable.id, comment.authorId));
      return {
        id: comment.id,
        content: comment.content,
        authorId: comment.authorId,
        authorName: author?.name ?? "",
        authorAvatarUrl: author?.avatarUrl ?? null,
        postId: comment.postId,
        createdAt: comment.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

router.post("/posts/:postId/comments", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = CreateCommentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid post id" });
    return;
  }

  const body = CreateCommentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, params.data.postId));
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  const [comment] = await db
    .insert(commentsTable)
    .values({ content: body.data.content, authorId: meId, postId: params.data.postId })
    .returning();

  if (post.authorId !== meId) {
    const [actor] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
    await db.insert(notificationsTable).values({
      userId: post.authorId,
      type: "comment",
      message: `${actor?.name ?? "Someone"} commented on your post`,
      actorId: meId,
      postId: params.data.postId,
    });
  }

  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
  res.status(201).json({
    id: comment.id,
    content: comment.content,
    authorId: comment.authorId,
    authorName: author?.name ?? "",
    authorAvatarUrl: author?.avatarUrl ?? null,
    postId: comment.postId,
    createdAt: comment.createdAt.toISOString(),
  });
});

router.delete("/comments/:commentId", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = DeleteCommentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid comment id" });
    return;
  }

  const [comment] = await db.select().from(commentsTable).where(eq(commentsTable.id, params.data.commentId));
  if (!comment) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }

  const [me] = await db.select().from(usersTable).where(eq(usersTable.id, meId));
  if (comment.authorId !== meId && !me?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(commentsTable).where(eq(commentsTable.id, params.data.commentId));
  res.json({ message: "Comment deleted" });
});

export default router;
