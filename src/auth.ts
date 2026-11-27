import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

// Sign-in only asks for basic identity (name, email, picture).
// Reading Gmail/Outlook will need extra, separate permission later.

const providers: Provider[] = [];
if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) providers.push(Google);
if (process.env.AUTH_MICROSOFT_ENTRA_ID_ID && process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET) providers.push(MicrosoftEntraID);

export const configuredProviders = {
  google: providers.includes(Google),
  microsoft: providers.includes(MicrosoftEntraID),
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt" }, // no database needed yet; the session lives in a signed cookie
  pages: { signIn: "/signin", error: "/signin" },
});

// Sign-in is switched off until SIGNIN_ENABLED=true. While it's off, pages skip the
// session check entirely, so production doesn't need any auth secrets yet.
export const signInEnabled = () => process.env.SIGNIN_ENABLED === "true";
export const currentSession = async () => (signInEnabled() ? auth() : null);
