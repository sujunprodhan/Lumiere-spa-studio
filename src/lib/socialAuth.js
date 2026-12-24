import { getProviders, signIn } from 'next-auth/react';

const OAUTH_ERROR_MESSAGES = {
  OAuthSignin: 'Could not start social sign-in. Please check provider configuration.',
  OAuthCallback: 'Social sign-in callback failed. Please try again.',
  OAuthCreateAccount: 'Could not create an account using this social provider.',
  OAuthAccountNotLinked: 'This email is already registered with another sign-in method.',
  AccessDenied: 'Access was denied during social sign-in.',
  Configuration: 'Authentication provider is not configured on the server.',
};

/**
 * Maps a NextAuth OAuth error query parameter to a user-friendly message.
 */
export function getOAuthErrorMessage(errorCode) {
  if (!errorCode) return '';
  return OAUTH_ERROR_MESSAGES[errorCode] || 'Authentication failed. Please try again.';
}

const PROVIDER_LABELS = {
  google: 'Google',
  github: 'GitHub',
  credentials: 'Email & Password',
};

/**
 * Formats an auth provider ID into a human-readable label.
 */
export function formatProviderName(provider) {
  if (!provider) return 'Email & Password';
  return PROVIDER_LABELS[provider.toLowerCase()] || provider;
}

/**
 * Verifies that the requested NextAuth social provider is enabled before starting OAuth sign-in.
 */
export async function signInWithSocialProvider(providerName, callbackUrl) {
  const providerId = providerName.toLowerCase();
  const providers = await getProviders();

  if (!providers || !providers[providerId]) {
    const envHint =
      providerId === 'google'
        ? 'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET'
        : 'GITHUB_ID and GITHUB_SECRET';
    return {
      ok: false,
      error: `${providerName} sign-in is not configured yet. Please add ${envHint} to your .env file.`,
    };
  }

  await signIn(providerId, { callbackUrl });
  return { ok: true };
}
