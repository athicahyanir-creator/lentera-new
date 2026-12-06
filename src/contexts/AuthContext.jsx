import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { supabase } from '../lib/supabase';
import { ROLE_META } from '../config/navigation';
import { translateAuthError } from '../utils/authErrors';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const pendingExpectedRoleRef = useRef(null);

  // Mengambil profil pengguna dan role dari Supabase (tabel profiles & roles)
  const fetchUserProfile = useCallback(async (authUser) => {
    if (!authUser) return null;

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select(
        'id, role_id, full_name, phone, institution, avatar_url, created_at, updated_at'
      )
      .eq('id', authUser.id)
      .maybeSingle();

    if (profileError) {
      console.error('Supabase profile fetch error:', profileError);
      throw new Error(
        `Gagal mengambil data profil pengguna dari database (${profileError.message}).`
      );
    }

    if (!profile) {
      throw new Error(
        'Profil pengguna belum ditemukan di tabel profiles. Pastikan trigger handle_new_user() aktif di Supabase.'
      );
    }

    let roleName = 'masyarakat';
    let roleDisplay = ROLE_META.masyarakat?.displayName || 'Masyarakat Umum';

    if (profile.role_id) {
      const { data: roleData, error: roleError } = await supabase
        .from('roles')
        .select('id, name')
        .eq('id', profile.role_id)
        .maybeSingle();

      if (roleError) {
        console.error('Supabase role fetch error:', roleError);
        throw new Error(
          `Gagal mengambil data peran pengguna (${roleError.message}).`
        );
      }

      if (!roleData) {
        throw new Error('Peran pengguna tidak ditemukan di tabel roles.');
      }

      roleName = (roleData.name || 'masyarakat').toLowerCase();
      roleDisplay = ROLE_META[roleName]?.displayName || roleData.name;
    }

    const normalizedRole = ROLE_META[roleName] ? roleName : 'masyarakat';

    return {
      id: profile.id || authUser.id,
      email: authUser.email || '',
      fullName:
        profile.full_name ||
        authUser.user_metadata?.full_name ||
        authUser.email ||
        '',
      phone: profile.phone || '',
      institution:
        profile.institution ||
        authUser.user_metadata?.institution ||
        '',
      avatarUrl: profile.avatar_url || null,
      roleId: profile.role_id || null,
      role: normalizedRole,
      roleDisplay,
      createdAt: profile.created_at || null,
      updatedAt: profile.updated_at || null,
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data?.user) {
      setUser(null);
      return null;
    }
    const profileUser = await fetchUserProfile(data.user);
    setUser(profileUser);
    return profileUser;
  }, [fetchUserProfile]);

  // Memeriksa sesi login saat aplikasi dibuka & memantau perubahan status auth
  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          if (isMounted) setUser(null);
          return;
        }

        const sessionUser = data?.session?.user;
        if (sessionUser) {
          const profileUser = await fetchUserProfile(sessionUser);
          if (isMounted) setUser(profileUser);
        } else if (isMounted) {
          setUser(null);
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (isMounted) setUser(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        setTimeout(async () => {
          try {
            const profileUser = await fetchUserProfile(session.user);
            const expectedRole = pendingExpectedRoleRef.current;
            if (expectedRole && profileUser.role !== expectedRole) {
              return;
            }
            const { data: currentSession } = await supabase.auth.getSession();
            if (!currentSession?.session?.user) {
              return;
            }
            if (isMounted) setUser(profileUser);
          } catch (error) {
            console.error('Profile sync error:', error);
            if (isMounted && event !== 'SIGNED_IN') {
              setUser(null);
            }
          } finally {
            if (isMounted) setLoading(false);
          }
        }, 0);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  // Login menggunakan email dan password
  const loginWithEmail = useCallback(
    async (email, password, options = {}) => {
      const normalizedEmail = email.trim().toLowerCase();
      const expectedRole = options?.expectedRole || null;

      if (!normalizedEmail || !password) {
        return {
          ok: false,
          message: 'Email dan password wajib diisi.',
        };
      }

      pendingExpectedRoleRef.current = expectedRole;

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) {
          console.error('Supabase login error:', error);
          return {
            ok: false,
            message: translateAuthError(error, 'login'),
          };
        }

        if (!data?.user) {
          return {
            ok: false,
            message: 'Sesi pengguna tidak ditemukan setelah login.',
          };
        }

        try {
          const profileUser = await fetchUserProfile(data.user);

          if (expectedRole && profileUser.role !== expectedRole) {
            await supabase.auth.signOut();
            setUser(null);
            const expectedLabel =
              ROLE_META[expectedRole]?.shortLabel || expectedRole;
            return {
              ok: false,
              roleMismatch: true,
              message: `Login ditolak: peran akun di database (${
                profileUser.roleDisplay || profileUser.role || 'tidak diketahui'
              }) tidak sesuai dengan peran ${expectedLabel} yang dipilih.`,
            };
          }

          setUser(profileUser);

          return {
            ok: true,
            user: profileUser,
            redirectTo: ROLE_META[profileUser.role]?.dashboardPath || '/',
          };
        } catch (profileErr) {
          await supabase.auth.signOut();
          setUser(null);

          return {
            ok: false,
            message:
              profileErr?.message ||
              'Profil pengguna belum ditemukan di database.',
          };
        }
      } catch (err) {
        console.error('Unexpected login error:', err);
        return {
          ok: false,
          message:
            err?.message || 'Terjadi kesalahan saat masuk ke akun.',
        };
      } finally {
        pendingExpectedRoleRef.current = null;
      }
    },
    [fetchUserProfile]
  );

  // Registrasi publik pengguna baru (role selalu default masyarakat lewat trigger)
  const registerWithEmail = useCallback(
    async ({ fullName, email, phone, institution, password }) => {
      const trimmedName = fullName.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (!trimmedName || !normalizedEmail || !password) {
        return {
          ok: false,
          message: 'Nama lengkap, email, dan password wajib diisi.',
        };
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName,
              phone: phone?.trim() || null,
              institution: institution?.trim() || null,
            },
          },
        });

        if (error) {
          console.error('Supabase signUp error:', error);
          return {
            ok: false,
            message: translateAuthError(error, 'register'),
          };
        }

        if (
          data?.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            ok: false,
            message:
              'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.',
          };
        }

        // Jika konfirmasi email dinonaktifkan dan sesi langsung tersedia
        if (data?.session && data?.user) {
          let profileUser = null;
          let lastProfileError = null;

          for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
              profileUser = await fetchUserProfile(data.user);
              break;
            } catch (profileErr) {
              lastProfileError = profileErr;
              await new Promise((resolve) => setTimeout(resolve, 450));
            }
          }

          if (profileUser) {
            setUser(profileUser);
            return {
              ok: true,
              needsEmailConfirmation: false,
              redirectTo: ROLE_META[profileUser.role]?.dashboardPath || '/',
              message:
                'Pendaftaran berhasil! Anda akan diarahkan ke dashboard.',
            };
          }

          await supabase.auth.signOut();
          setUser(null);

          return {
            ok: false,
            message:
              lastProfileError?.message ||
              'Akun berhasil dibuat, tetapi profil belum terbentuk di database. Pastikan trigger handle_new_user() berjalan normal.',
          };
        }

        // Jika konfirmasi email diaktifkan di Supabase
        return {
          ok: true,
          needsEmailConfirmation: true,
          message:
            'Pendaftaran berhasil! Silakan periksa kotak masuk atau folder spam email Anda untuk konfirmasi sebelum masuk.',
        };
      } catch (err) {
        console.error('Unexpected register error:', err);
        return {
          ok: false,
          message:
            err?.message ||
            'Terjadi kesalahan saat memproses pendaftaran.',
        };
      }
    },
    [fetchUserProfile]
  );

  // Logout pengguna
  const logout = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        loginWithEmail,
        registerWithEmail,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}
