import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

declare global {
  namespace Express {
    interface User {
      id: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
      profileImageUrl: string | null;
    }
    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: User;
    }
    interface AuthedRequest {
      user: User;
    }
  }
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    done(null, user ?? null);
  } catch (err) {
    done(err, null);
  }
});

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: "https://placeholder/api/auth/google/callback",
      proxy: true,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value ?? null;
        const photo = profile.photos?.[0]?.value ?? null;
        const firstName = profile.name?.givenName ?? null;
        const lastName = profile.name?.familyName ?? null;

        const [user] = await db
          .insert(usersTable)
          .values({ id: profile.id, email, firstName, lastName, profileImageUrl: photo })
          .onConflictDoUpdate({
            target: usersTable.id,
            set: { email, firstName, lastName, profileImageUrl: photo, updatedAt: new Date() },
          })
          .returning();

        done(null, user);
      } catch (err) {
        done(err as Error, undefined);
      }
    }
  )
);

export { passport };
