import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { passport } from "../lib/auth";

const router: IRouter = Router();

function getCallbackUrl(req: Request): string {
  const proto = (req.headers["x-forwarded-proto"] as string)?.split(",")[0]?.trim() || req.protocol || "https";
  const host = (req.headers["x-forwarded-host"] as string)?.split(",")[0]?.trim() || req.headers.host || "";
  return `${proto}://${host}/api/auth/google/callback`;
}

router.get("/auth/user", (req: Request, res: Response) => {
  res.json({ user: req.isAuthenticated() ? req.user : null });
});

router.get("/auth/google", (req: Request, res: Response, next: NextFunction) => {
  const callbackURL = getCallbackUrl(req);
  passport.authenticate("google", {
    scope: ["profile", "email"],
    callbackURL,
  })(req, res, next);
});

router.get(
  "/auth/google/callback",
  (req: Request, res: Response, next: NextFunction) => {
    const callbackURL = getCallbackUrl(req);
    passport.authenticate("google", {
      failureRedirect: "/",
      callbackURL,
    })(req, res, next);
  },
  (_req: Request, res: Response) => {
    res.redirect("/");
  }
);

router.get("/logout", (req: Request, res: Response) => {
  req.logout(() => {
    res.redirect("/");
  });
});

export default router;
