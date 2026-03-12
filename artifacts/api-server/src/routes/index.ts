import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import meetingsRouter from "./meetings/index";
import actionItemsRouter from "./action-items/index";
import searchRouter from "./search/index";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use("/meetings", meetingsRouter);
router.use("/action-items", actionItemsRouter);
router.use("/search", searchRouter);

export default router;
