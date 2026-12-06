-- ============================================================================
-- LENTERA — Pengaturan Autentikasi, Trigger Registrasi, & RLS Role Aman
--
-- Catatan:
-- - Tidak mengubah struktur tabel yang sudah ada.
-- - Tidak menghapus data pengguna maupun akun Masyarakat yang sudah ada.
-- - Tidak menonaktifkan Row Level Security (RLS).
-- - Seluruh fungsi pengecekan role menggunakan SECURITY DEFINER + search_path
--   agar bebas dari error infinite recursion pada kebijakan RLS profiles.
-- ============================================================================

-- 1. Pastikan 4 role tersedia di tabel public.roles (admin, petugas, masyarakat, mitra)
INSERT INTO public.roles (name)
SELECT v.name
FROM (
  VALUES ('admin'), ('petugas'), ('masyarakat'), ('mitra')
) AS v(name)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.roles r
  WHERE LOWER(r.name) = v.name
);

-- 2. Perbaiki fungsi trigger handle_new_user() sesuai struktur tabel profiles:
--    (id, role_id, full_name, phone, institution, avatar_url, created_at, updated_at)
--    Registrasi publik selalu mendapat role default 'masyarakat' (bukan 'admin').
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  default_role_id public.roles.id%TYPE;
  resolved_name text;
BEGIN
  SELECT id
  INTO default_role_id
  FROM public.roles
  WHERE LOWER(name) = 'masyarakat'
  LIMIT 1;

  IF default_role_id IS NULL THEN
    INSERT INTO public.roles (name)
    VALUES ('masyarakat')
    RETURNING id INTO default_role_id;
  END IF;

  resolved_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Pengguna LENTERA'
  );

  INSERT INTO public.profiles (
    id,
    role_id,
    full_name,
    phone,
    institution
  )
  VALUES (
    NEW.id,
    default_role_id,
    resolved_name,
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'institution'), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 3. Fungsi helper SECURITY DEFINER untuk membaca role & role_id pengguna login
--    tanpa memicu rekursi RLS pada tabel public.profiles.
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT LOWER(r.name)
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_current_user_role_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role_id
  FROM public.profiles p
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_current_user_role_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_current_user_role_id() TO authenticated;

-- 4. Fungsi RPC aman khusus Admin untuk mengubah role pengguna
CREATE OR REPLACE FUNCTION public.admin_update_user_role(
  target_user_id uuid,
  new_role_name text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  normalized_role text;
  target_role_id public.roles.id%TYPE;
BEGIN
  caller_role := public.get_current_user_role();
  IF caller_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat mengubah role pengguna.';
  END IF;

  normalized_role := LOWER(TRIM(COALESCE(new_role_name, '')));
  IF normalized_role NOT IN ('admin', 'petugas', 'masyarakat', 'mitra') THEN
    RAISE EXCEPTION 'Role tidak valid: %', new_role_name;
  END IF;

  IF target_user_id = auth.uid() AND normalized_role <> 'admin' THEN
    RAISE EXCEPTION 'Admin tidak dapat menurunkan role akunnya sendiri.';
  END IF;

  SELECT id
  INTO target_role_id
  FROM public.roles
  WHERE LOWER(name) = normalized_role
  LIMIT 1;

  IF target_role_id IS NULL THEN
    RAISE EXCEPTION 'Role % belum ditemukan pada tabel roles.', normalized_role;
  END IF;

  UPDATE public.profiles
  SET role_id = target_role_id,
      updated_at = NOW()
  WHERE id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil pengguna tidak ditemukan.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_role(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_role(uuid, text) TO authenticated;

-- 5. Kebijakan RLS tabel roles dan profiles tanpa rekursi
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Kebijakan tabel roles
DROP POLICY IF EXISTS "Authenticated users can read roles" ON public.roles;
CREATE POLICY "Authenticated users can read roles"
  ON public.roles
  FOR SELECT
  TO authenticated
  USING (true);

-- Kebijakan tabel profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS "Admin and petugas can view all profiles" ON public.profiles;
CREATE POLICY "Admin and petugas can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'));

DROP POLICY IF EXISTS "Users can update own non-role profile fields" ON public.profiles;
CREATE POLICY "Users can update own non-role profile fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role_id IS NOT DISTINCT FROM public.get_current_user_role_id()
  );

DROP POLICY IF EXISTS "Admin can update all profiles" ON public.profiles;
CREATE POLICY "Admin can update all profiles"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');
