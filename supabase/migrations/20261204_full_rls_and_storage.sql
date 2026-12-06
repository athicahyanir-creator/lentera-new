-- ============================================================================
-- LENTERA — Migrasi Lengkap RLS, Kolom Pendukung, Storage, & Notifikasi
--
-- Prinsip keamanan:
-- - Idempoten (aman dijalankan berulang tanpa menghapus tabel/data).
-- - Tidak menonaktifkan RLS pada tabel mana pun.
-- - Mengandalkan public.get_current_user_role() (SECURITY DEFINER) dari
--   supabase/auth_and_admin_setup.sql agar bebas dari rekursi RLS.
-- ============================================================================

-- 0. Pastikan helper role tersedia (aman bila sudah dibuat sebelumnya)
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

-- ----------------------------------------------------------------------------
-- 1. Penyelarasan kolom aman (tanpa menghapus kolom/data yang ada)
-- ----------------------------------------------------------------------------
ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS scanned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS notes text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'uq_attendance_registration_id'
      AND conrelid = 'public.attendance'::regclass
  ) THEN
    ALTER TABLE public.attendance
      ADD CONSTRAINT uq_attendance_registration_id UNIQUE (registration_id);
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS reservation_code text,
  ADD COLUMN IF NOT EXISTS program_id uuid REFERENCES public.programs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS participants_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS review_note text,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

ALTER TABLE public.activity_reports
  ADD COLUMN IF NOT EXISTS mitra_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS activity_date date,
  ADD COLUMN IF NOT EXISTS total_attendees integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS activity_summary text,
  ADD COLUMN IF NOT EXISTS activity_results text,
  ADD COLUMN IF NOT EXISTS obstacles text,
  ADD COLUMN IF NOT EXISTS documentation_url text,
  ADD COLUMN IF NOT EXISTS documentation_path text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'submitted',
  ADD COLUMN IF NOT EXISTS verification_note text,
  ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

-- Jika tabel activity_reports sebelumnya punya user_id namun mitra_id masih kosong, salin nilainya
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activity_reports' AND column_name = 'user_id'
  ) THEN
    EXECUTE 'UPDATE public.activity_reports SET mitra_id = user_id WHERE mitra_id IS NULL';
  END IF;
END $$;

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'info',
  ADD COLUMN IF NOT EXISTS link text,
  ADD COLUMN IF NOT EXISTS is_read boolean NOT NULL DEFAULT false;

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS entity_type text,
  ADD COLUMN IF NOT EXISTS entity_id text,
  ADD COLUMN IF NOT EXISTS description text;

-- ----------------------------------------------------------------------------
-- 2. Fungsi RPC aman untuk mengirim notifikasi & mencatat log aktivitas
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_user(
  target_user_id uuid,
  notif_title text,
  notif_message text,
  notif_type text DEFAULT 'info',
  notif_link text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR target_user_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type, link, is_read)
  VALUES (
    target_user_id,
    notif_title,
    notif_message,
    COALESCE(NULLIF(notif_type, ''), 'info'),
    notif_link,
    false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.notify_user(uuid, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.notify_user(uuid, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_roles(
  target_roles text[],
  notif_title text,
  notif_message text,
  notif_type text DEFAULT 'info',
  notif_link text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type, link, is_read)
  SELECT p.id, notif_title, notif_message, COALESCE(NULLIF(notif_type, ''), 'info'), notif_link, false
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE LOWER(r.name) = ANY (
    SELECT LOWER(x) FROM unnest(target_roles) AS x
  );
END;
$$;

REVOKE ALL ON FUNCTION public.notify_roles(text[], text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.notify_roles(text[], text, text, text, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Aktifkan RLS & Kebijakan per Tabel
-- ----------------------------------------------------------------------------

-- A. PROGRAMS
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read published programs" ON public.programs;
CREATE POLICY "Public can read published programs"
  ON public.programs
  FOR SELECT
  TO anon, authenticated
  USING (status IN ('published', 'ongoing'));

DROP POLICY IF EXISTS "Admin and petugas can read all programs" ON public.programs;
CREATE POLICY "Admin and petugas can read all programs"
  ON public.programs
  FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'));

DROP POLICY IF EXISTS "Admin and petugas can manage programs" ON public.programs;
CREATE POLICY "Admin and petugas can manage programs"
  ON public.programs
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'petugas'));

-- B. REGISTRATIONS
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own registrations" ON public.registrations;
CREATE POLICY "Users can view own registrations"
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own pending registration" ON public.registrations;
CREATE POLICY "Users can insert own pending registration"
  ON public.registrations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "Users can cancel own pending registration" ON public.registrations;
CREATE POLICY "Users can cancel own pending registration"
  ON public.registrations
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND status = 'pending')
  WITH CHECK (user_id = auth.uid() AND status = 'cancelled');

DROP POLICY IF EXISTS "Admin and petugas can manage registrations" ON public.registrations;
CREATE POLICY "Admin and petugas can manage registrations"
  ON public.registrations
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'petugas'));

-- C. ATTENDANCE
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own attendance" ON public.attendance;
CREATE POLICY "Users can view own attendance"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.registrations rg
      WHERE rg.id = attendance.registration_id
        AND rg.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admin and petugas can manage attendance" ON public.attendance;
CREATE POLICY "Admin and petugas can manage attendance"
  ON public.attendance
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'petugas'));

-- D. RESERVATIONS
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own reservations" ON public.reservations;
CREATE POLICY "Users can view own reservations"
  ON public.reservations
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own pending reservation" ON public.reservations;
CREATE POLICY "Users can create own pending reservation"
  ON public.reservations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "Users can cancel own pending reservation" ON public.reservations;
CREATE POLICY "Users can cancel own pending reservation"
  ON public.reservations
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND status = 'pending')
  WITH CHECK (user_id = auth.uid() AND status = 'cancelled');

DROP POLICY IF EXISTS "Admin and petugas can manage reservations" ON public.reservations;
CREATE POLICY "Admin and petugas can manage reservations"
  ON public.reservations
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'petugas'));

-- E. ACTIVITY_REPORTS
ALTER TABLE public.activity_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Mitra can view own reports" ON public.activity_reports;
CREATE POLICY "Mitra can view own reports"
  ON public.activity_reports
  FOR SELECT
  TO authenticated
  USING (mitra_id = auth.uid());

DROP POLICY IF EXISTS "Mitra can submit own reports" ON public.activity_reports;
CREATE POLICY "Mitra can submit own reports"
  ON public.activity_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    mitra_id = auth.uid()
    AND public.get_current_user_role() = 'mitra'
    AND status = 'submitted'
  );

DROP POLICY IF EXISTS "Admin and petugas can manage reports" ON public.activity_reports;
CREATE POLICY "Admin and petugas can manage reports"
  ON public.activity_reports
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'petugas'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'petugas'));

-- F. NOTIFICATIONS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own notifications" ON public.notifications;
CREATE POLICY "Users can read own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin and petugas can insert notifications" ON public.notifications;
CREATE POLICY "Admin and petugas can insert notifications"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() IN ('admin', 'petugas'));

-- G. ACTIVITY_LOGS
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can insert own activity logs" ON public.activity_logs;
CREATE POLICY "Authenticated users can insert own activity logs"
  ON public.activity_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can read all activity logs" ON public.activity_logs;
CREATE POLICY "Admin can read all activity logs"
  ON public.activity_logs
  FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Users can read own activity logs" ON public.activity_logs;
CREATE POLICY "Users can read own activity logs"
  ON public.activity_logs
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 4. Aktifkan Realtime pada tabel notifications (jika belum aktif)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- 5. Supabase Storage Buckets & Kebijakan Akses
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('report-documentations', 'report-documentations', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Policy untuk report-documentations
DROP POLICY IF EXISTS "Public read report documentations" ON storage.objects;
CREATE POLICY "Public read report documentations"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'report-documentations');

DROP POLICY IF EXISTS "Mitra can upload report documentations" ON storage.objects;
CREATE POLICY "Mitra can upload report documentations"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'report-documentations'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Mitra and admin can delete own report docs" ON storage.objects;
CREATE POLICY "Mitra and admin can delete own report docs"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'report-documentations'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_current_user_role() = 'admin'
    )
  );

-- Policy untuk avatars
DROP POLICY IF EXISTS "Anyone can view avatars" ON storage.objects;
CREATE POLICY "Anyone can view avatars"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload own avatar" ON storage.objects;
CREATE POLICY "Users can upload own avatar"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
CREATE POLICY "Users can update own avatar"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
