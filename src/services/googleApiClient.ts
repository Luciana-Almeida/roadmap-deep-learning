import { getAccessToken } from './googleAuthService';

/**
 * Shared fetch wrapper for authenticated Google Workspace API calls.
 * Gets the cached access token, attaches it, and throws a consistent
 * error (using the API's message when available) on non-2xx responses.
 */
export async function googleApiFetch(
  url: string,
  options: RequestInit = {},
  fallbackErrorMessage: string
): Promise<Response> {
  const token = await getAccessToken();
  if (!token) throw new Error('Autenticação com o Google Workspace necessária');

  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || fallbackErrorMessage);
  }

  return res;
}
