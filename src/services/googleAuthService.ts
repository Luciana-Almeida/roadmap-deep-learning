import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App safely (singleton)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

export interface GoogleAuthUser {
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
  uid?: string;
}

export type AuthUser = User | GoogleAuthUser;

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/tasks',
];

const provider = new GoogleAuthProvider();
GOOGLE_WORKSPACE_SCOPES.forEach((scope) => {
  provider.addScope(scope);
});
provider.setCustomParameters({
  prompt: 'select_account',
});

// Flag to indicate ongoing sign-in flow
let isSigningIn = false;
// Cache access token strictly in memory (NEVER in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedUser: AuthUser | null = null;
// Google OAuth access tokens are valid ~1h; treat as stale a bit earlier to be safe
let tokenAcquiredAt: number | null = null;
const ACCESS_TOKEN_TTL_MS = 55 * 60 * 1000;

interface AuthSubscriber {
  onSuccess?: (user: AuthUser, token: string) => void;
  onFailure?: () => void;
}
const authSubscribers = new Set<AuthSubscriber>();

function notifyAuthSuccess(user: AuthUser, token: string) {
  authSubscribers.forEach((sub) => {
    try {
      sub.onSuccess?.(user, token);
    } catch (err) {
      console.error('Erro no callback de sucesso de autenticação:', err);
    }
  });
}

function notifyAuthFailure() {
  authSubscribers.forEach((sub) => {
    try {
      sub.onFailure?.();
    } catch (err) {
      console.error('Erro no callback de falha de autenticação:', err);
    }
  });
}

/**
 * Carrega a biblioteca oficial Google Identity Services (GSI) caso ainda não esteja em window
 */
export function loadGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return resolve();
    if ((window as any).google?.accounts?.oauth2) {
      return resolve();
    }
    const existing = document.getElementById('google-gsi-client');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('Falha ao carregar script do Google Identity Services'))
      );
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Falha ao carregar script do Google Identity Services'));
    document.head.appendChild(script);
  });
}

// Inicia pré-carregamento imediato no browser
if (typeof window !== 'undefined') {
  loadGsiScript().catch(() => {});
}

/**
 * Verifica se o host atual é um domínio padrão autorizado no Firebase Console
 */
export const isFirebaseStandardDomain = (): boolean => {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.web.app')
  );
};

/**
 * Verifica se a aplicação está rodando embutida em um iframe
 */
export const isRunningInIframe = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

/**
 * Abre o aplicativo em uma nova aba do navegador para contornar restrições de iframe
 */
export const openAppInNewTab = () => {
  if (typeof window !== 'undefined') {
    window.open(window.location.href, '_blank', 'noopener,noreferrer');
  }
};

/**
 * Autenticação direta via Google Identity Services (GSI Token Client)
 * Executa requestAccessToken() de forma síncrona dentro do evento de clique do usuário
 * para evitar bloqueio de popup pelo navegador.
 */
export const signInViaGsi = (promptType: '' | 'consent' = ''): Promise<{ user: GoogleAuthUser; accessToken: string }> => {
  return new Promise((resolve, reject) => {
    const googleObj = typeof window !== 'undefined' ? (window as any).google : null;
    if (!googleObj?.accounts?.oauth2) {
      return reject(
        new Error(
          'A biblioteca Google Identity Services ainda está inicializando. Por favor, aguarde 2 segundos e tente novamente.'
        )
      );
    }

    let hasSettled = false;

    try {
      const client = googleObj.accounts.oauth2.initTokenClient({
        client_id: firebaseConfig.oAuthClientId,
        scope: GOOGLE_WORKSPACE_SCOPES.join(' '),
        callback: async (tokenResponse: any) => {
          if (hasSettled) return;
          hasSettled = true;

          if (tokenResponse.error) {
            const msg = tokenResponse.error_description || tokenResponse.error;
            reject(new Error(`Erro Google OAuth: ${msg}`));
            return;
          }

          const token = tokenResponse.access_token;
          if (!token) {
            reject(new Error('Nenhum token de acesso retornado pelo Google Identity Services.'));
            return;
          }

          cachedAccessToken = token;
          tokenAcquiredAt = Date.now();

          let userProfile: GoogleAuthUser = {
            displayName: 'Usuário Google',
            email: null,
            photoURL: null,
          };

          try {
            const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (userInfoRes.ok) {
              const info = await userInfoRes.json();
              userProfile = {
                displayName: info.name || info.given_name || 'Usuário Google',
                email: info.email,
                photoURL: info.picture,
                uid: info.sub,
              };
            }
          } catch (e) {
            console.warn('Não foi possível obter dados do perfil do usuário:', e);
          }

          cachedUser = userProfile;
          notifyAuthSuccess(userProfile, token);
          resolve({ user: userProfile, accessToken: token });
        },
        error_callback: (err: any) => {
          if (hasSettled) return;
          hasSettled = true;

          console.warn('[GSI error_callback]', err);
          if (err?.type === 'popup_failed_to_open') {
            const customErr: any = new Error(
              'O navegador bloqueou a abertura da janela pop-up do Google. Clique no ícone de pop-up bloqueado na barra de endereço para permitir, ou abra o aplicativo em uma nova aba.'
            );
            customErr.code = 'popup_blocked';
            reject(customErr);
          } else if (err?.type === 'popup_closed') {
            const customErr: any = new Error('A janela de login do Google foi fechada antes de autorizar.');
            customErr.code = 'popup_closed';
            reject(customErr);
          } else {
            reject(new Error(err?.message || 'Falha ao abrir a janela de autenticação do Google.'));
          }
        },
      });

      // Execução síncrona dentro da pilha do evento do usuário para não perder o gesto de clique
      client.requestAccessToken({ prompt: promptType });
    } catch (err) {
      if (!hasSettled) {
        hasSettled = true;
        reject(err);
      }
    }
  });
};

export const initAuth = (
  onAuthSuccess?: (user: AuthUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  const subscriber: AuthSubscriber = { onSuccess: onAuthSuccess, onFailure: onAuthFailure };
  authSubscribers.add(subscriber);

  // Se já temos um token e usuário em memória, notificar imediatamente
  if (cachedUser && cachedAccessToken) {
    onAuthSuccess?.(cachedUser, cachedAccessToken);
  }

  const unsubscribeFirebase = onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      cachedUser = user;
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else if (cachedUser && cachedAccessToken) {
      // Sessão ativa via GSI
      if (onAuthSuccess) onAuthSuccess(cachedUser, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      cachedUser = null;
      if (onAuthFailure) onAuthFailure();
    }
  });

  return () => {
    authSubscribers.delete(subscriber);
    unsubscribeFirebase();
  };
};

/**
 * Realiza autenticação com o Google.
 * Em ambientes Cloud Run (*.run.app) utiliza diretamente o Google Identity Services (GSI)
 * de forma síncrona para evitar erro de domínio não autorizado do Firebase e bloqueio de pop-up.
 */
export const googleSignIn = async (): Promise<{ user: AuthUser; accessToken: string } | null> => {
  try {
    isSigningIn = true;

    // Em domínios de container Cloud Run (*.run.app), o Firebase Auth requer cadastro prévio no console.
    // Usar GSI direto garante que a chamada requestAccessToken() seja síncrona e não seja bloqueada.
    if (!isFirebaseStandardDomain()) {
      return await signInViaGsi();
    }

    // Domínios padrão (localhost, firebaseapp.com, web.app)
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Falha ao obter token de acesso Google Workspace via Firebase Auth');
      }

      cachedAccessToken = credential.accessToken;
      tokenAcquiredAt = Date.now();
      cachedUser = result.user;
      notifyAuthSuccess(result.user, cachedAccessToken);
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (firebaseErr: any) {
      const isUnauthorizedDomain =
        firebaseErr?.code === 'auth/unauthorized-domain' ||
        firebaseErr?.message?.includes('unauthorized-domain');

      if (isUnauthorizedDomain) {
        console.warn('[GoogleAuth] Firebase unauthorized-domain detectado, tentando via GSI...');
        return await signInViaGsi();
      }
      throw firebaseErr;
    }
  } catch (error: any) {
    console.error('Erro na autenticação Google Workspace:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  if (cachedAccessToken && tokenAcquiredAt && Date.now() - tokenAcquiredAt > ACCESS_TOKEN_TTL_MS) {
    cachedAccessToken = null;
    tokenAcquiredAt = null;
  }
  return cachedAccessToken;
};

export const googleSignOut = async () => {
  try {
    await signOut(auth);
  } catch {
    // ignore
  }
  cachedAccessToken = null;
  cachedUser = null;
  tokenAcquiredAt = null;
  notifyAuthFailure();
};
