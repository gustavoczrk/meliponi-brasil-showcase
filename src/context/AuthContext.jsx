import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AuthContext } from './auth-context';

/** @param {string} userId */
async function fetchUserProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('role, nome, empresa_id')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return { ...data, id: userId };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const sessionUserIdRef = useRef(null);

  const applySession = (newSession) => {
    const nextUserId = newSession?.user?.id ?? null;
    const prevUserId = sessionUserIdRef.current;
    sessionUserIdRef.current = nextUserId;

    setSession(newSession ?? null);
    setIsSessionReady(true);

    if (!nextUserId || nextUserId !== prevUserId) {
      setLoadedUserId(null);
      setProfile(null);
    }
  };

  // Sincroniza sessão sem chamadas async ao Supabase dentro do listener
  // (await em onAuthStateChange causa deadlock e sessão instável no localStorage)
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session: initialSession }, error }) => {
      if (!mounted) return;
      if (error) {
        console.error('Erro ao restaurar sessão:', error.message);
        applySession(null);
        return;
      }
      applySession(initialSession);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return;
      applySession(newSession);
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  // Carrega perfil fora do listener, sempre que o usuário da sessão mudar
  useEffect(() => {
    if (!isSessionReady) return;

    const userId = session?.user?.id;
    if (!userId || loadedUserId === userId) return;

    let cancelled = false;

    fetchUserProfile(userId)
      .then((userProfile) => {
        if (!cancelled) {
          setLoadedUserId(userId);
          setProfile(userProfile);
        }
      })
      .catch((err) => {
        console.error('Erro ao carregar perfil:', err);
        if (!cancelled) setProfile(null);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, isSessionReady, loadedUserId]);

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;

    const newSession = data?.session;
    if (!newSession?.user) {
      throw new Error('Sessão inválida após login.');
    }

    const userProfile = await fetchUserProfile(newSession.user.id);

    sessionUserIdRef.current = newSession.user.id;
    setSession(newSession);
    setLoadedUserId(newSession.user.id);
    setProfile(userProfile);
    setIsSessionReady(true);

    return userProfile;
  };

  const signOut = async () => supabase.auth.signOut();

  const isProfilePending =
    Boolean(session?.user?.id) && loadedUserId !== session.user.id;
  const isLoading = !isSessionReady || isProfilePending;

  const contextValue = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      role: profile?.role ?? null,
      isProdutorVinculado: profile?.role !== 'produtor' || Boolean(profile?.empresa_id),
      isAuthenticated: Boolean(session?.user),
      isLoading,
      signIn,
      signOut,
    }),
    [session, profile, isLoading]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}
