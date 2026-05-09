import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { MarkNotificationReadParams } from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): number | null {
  const userId = (req.session as Record<string, unknown>).userId as number | undefined;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return null;
  }
  return userId;
}

router.get("/notifications", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, meId))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(50);

  const result = await Promise.all(
    notifications.map(async (n) => {
      let actorName: string | null = null;
      let actorAvatarUrl: string | null = null;
      if (n.actorId) {
        const [actor] = await db.select().from(usersTable).where(eq(usersTable.id, n.actorId));
        actorName = actor?.name ?? null;
        actorAvatarUrl = actor?.avatarUrl ?? null;
      }
      return {
        id: n.id,
        type: n.type,
        message: n.message,
        isRead: n.isRead,
        actorId: n.actorId ?? null,
        actorName,
        actorAvatarUrl,
        postId: n.postId ?? null,
        createdAt: n.createdAt.toISOString(),
      };
    })
  );

  res.json(result);
});

router.post("/notifications/read-all", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.userId, meId));

  res.json({ message: "All notifications marked as read" });
});

router.post("/notifications/:notificationId/read", async (req, res): Promise<void> => {
  const meId = requireAuth(req, res);
  if (!meId) return;

  const params = MarkNotificationReadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid notification id" });
    return;
  }

  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.id, params.data.notificationId));

  res.json({ message: "Notification marked as read" });
});

export default router;
