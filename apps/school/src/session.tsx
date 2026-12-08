import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { coreClient, type CoreClient, type Locale, type Session, type SchoolRole, type Role } from '@minha-escolinha/api-client';
import { translator, type Translate } from '@minha-escolinha/ui';

const cache = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 20000 } } });
const origin = process.env.EXPO_PUBLIC_API_URL?.trim();
type Account = {
  api: CoreClient; locale: Locale; t: Translate; changeLanguage: () => void; session?: Session; expired: boolean;
  login: (session: Session) => void; logout: () => void; context?: Role; chooseContext: (role?: Role) => void;
  memberships: ReturnType<typeof useMemberships>;
};
const Context = createContext<Account | undefined>(undefined);
function useMemberships(api: CoreClient, locale: Locale, session?: Session) {
  return useQuery<SchoolRole[]>({ queryKey: ['memberships', session?.user.id, locale], enabled: !!session,
    queryFn: ({ signal }) => api.roles(signal), refetchOnMount: 'always' });
}
function SessionState({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>();
  const [expired, setExpired] = useState(false);
  const [context, chooseContext] = useState<Role>();
  const [locale, setLocale] = useState<Locale>('pt-BR');
  const currentToken = useRef<string | undefined>(undefined);
  const api = useMemo(() => coreClient({ origin, locale, token: session?.token, onExpired: () => {
    if (currentToken.current !== session?.token) return;
    currentToken.current = undefined; cache.clear(); chooseContext(undefined); setSession(undefined); setExpired(true);
  } }), [locale, session?.token]);
  const memberships = useMemberships(api, locale, session);
  const changeLanguage = () => {
    const next = locale === 'en' ? 'pt-BR' : 'en';
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = next;
    setLocale(next);
  };
  return <Context.Provider value={{ api, locale, t: translator(locale), expired, changeLanguage, session, memberships, context, chooseContext,
    login: value => { currentToken.current = value.token; cache.clear(); setExpired(false); chooseContext(undefined); setSession(value); },
    logout: () => { void api.logout().catch(() => undefined); currentToken.current = undefined; cache.clear(); setExpired(false); chooseContext(undefined); setSession(undefined); },
  }}>{children}</Context.Provider>;
}
export function SessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const focus = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
    return () => { focus.remove(); focusManager.setFocused(undefined); };
  }, []);
  return <QueryClientProvider client={cache}><SessionState>{children}</SessionState></QueryClientProvider>;
}
export function useAccount() {
  const account = useContext(Context);
  if (!account) throw new Error('Missing session provider');
  return account;
}
export const publicClient = (locale: Locale, token?: string) => coreClient({ origin, locale, token });
