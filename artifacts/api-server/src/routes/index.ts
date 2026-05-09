import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import postsRouter from "./posts";
import commentsRouter from "./comments";
import friendsRouter from "./friends";
import notificationsRouter from "./notifications";
import messagesRouter from "./messages";
import feedRouter from "./feed";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(postsRouter);
router.use(commentsRouter);
router.use(friendsRouter);
router.use(notificationsRouter);
router.use(messagesRouter);
router.use(feedRouter);
router.use(adminRouter);

export default router;
