import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import GitHubProvider from 'next-auth/providers/github';
import bcrypt from 'bcryptjs';
import { collections, dbConnect } from '@/lib/dbConnect';

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Please enter both email and password.');
        }

        const normalizedEmail = credentials.email.toLowerCase().trim();
        const userCollection = dbConnect(collections.USERS);
        const user = await userCollection.findOne({ email: normalizedEmail });

        if (!user) {
          throw new Error('No user found with this email address.');
        }

        if (!user.password) {
          throw new Error(
            'No password is set for this account yet. Sign in with Google and set a password in your Dashboard (or link one on the Register page).'
          );
        }

        const isPasswordMatch = await bcrypt.compare(credentials.password, user.password);
        if (!isPasswordMatch) {
          throw new Error('Incorrect password. Please try again.');
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role || 'user',
          provider: 'credentials',
          hasPassword: true,
        };
      },
    }),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            httpOptions: {
              timeout: 10000,
            },
          }),
        ]
      : []),
    ...(process.env.GITHUB_ID && process.env.GITHUB_SECRET
      ? [
          GitHubProvider({
            clientId: process.env.GITHUB_ID,
            clientSecret: process.env.GITHUB_SECRET,
            httpOptions: {
              timeout: 10000,
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === 'google' || account?.provider === 'github') {
        try {
          const userCollection = dbConnect(collections.USERS);
          const normalizedEmail = user.email?.toLowerCase().trim();
          if (!normalizedEmail) {
            return false;
          }
          const existingUser = await userCollection.findOne({ email: normalizedEmail });

          if (!existingUser) {
            const insertResult = await userCollection.insertOne({
              name: user.name || 'User',
              email: normalizedEmail,
              image: user.image || '',
              provider: account.provider,
              providers: [account.provider],
              role: 'user',
              createdAt: new Date(),
            });
            user.id = insertResult.insertedId.toString();
            user.role = 'user';
            user.provider = account.provider;
            user.hasPassword = false;
          } else {
            await userCollection.updateOne(
              { _id: existingUser._id },
              {
                $addToSet: { providers: account.provider },
                $set: {
                  provider: account.provider,
                  ...(user.image && !existingUser.image ? { image: user.image } : {}),
                },
              }
            );
            user.id = existingUser._id.toString();
            user.role = existingUser.role || 'user';
            user.provider = account.provider;
            user.hasPassword = Boolean(existingUser.password);
          }
        } catch (error) {
          console.error('Error syncing social user to DB:', error);
        }
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.role = user.role || 'user';
        token.provider = account?.provider || user.provider || 'credentials';
        token.hasPassword = Boolean(user.hasPassword);
        token.userDeleted = false;
      } else if (token.email) {
        try {
          const userCollection = dbConnect(collections.USERS);
          const dbUser = await userCollection.findOne(
            { email: token.email.toLowerCase().trim() },
            { projection: { _id: 1, role: 1, provider: 1, password: 1 } }
          );
          if (!dbUser) {
            token.userDeleted = true;
            return token;
          }
          token.id = dbUser._id.toString();
          token.role = dbUser.role || 'user';
          token.provider = token.provider || dbUser.provider || 'credentials';
          token.hasPassword = Boolean(dbUser.password);
          token.userDeleted = false;
        } catch (error) {
          console.error('Error verifying user in token:', error);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.userDeleted || !token?.id) {
        return {
          expires: session?.expires,
          user: null,
          error: 'UserDeleted',
        };
      }
      if (session?.user) {
        session.user.id = token.id;
        session.user.role = token.role || 'user';
        session.user.provider = token.provider || 'credentials';
        session.user.hasPassword = Boolean(token.hasPassword);
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/login',
  },
  debug: process.env.NODE_ENV === 'development',
  secret: process.env.NEXTAUTH_SECRET,
};
