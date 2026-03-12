import { type Request, type Response, type NextFunction } from "express";

export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (!req.isAuthenticated) {
    req.isAuthenticated = function (this: Request) {
      return this.user != null;
    } as Request["isAuthenticated"];
  }
  next();
}
