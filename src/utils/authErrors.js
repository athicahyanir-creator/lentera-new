/**
 * Menerjemahkan pesan error Supabase Auth ke bahasa Indonesia yang jelas dan informatif.
 */
export function translateAuthError(error, context = 'general') {
  const rawOriginal = error?.message || '';
  const rawMessage = rawOriginal.toLowerCase();
  const code = (error?.code || '').toLowerCase();

  if (
    rawMessage.includes('invalid login credentials') ||
    code === 'invalid_credentials'
  ) {
    return 'Email atau password yang Anda masukkan salah.';
  }

  if (
    rawMessage.includes('email not confirmed') ||
    code === 'email_not_confirmed'
  ) {
    return 'Email Anda belum dikonfirmasi. Silakan periksa kotak masuk atau folder spam email Anda terlebih dahulu.';
  }

  if (
    rawMessage.includes('user already registered') ||
    rawMessage.includes('already been registered') ||
    code === 'user_already_exists' ||
    code === 'email_exists'
  ) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.';
  }

  if (
    rawMessage.includes('database error saving new user') ||
    rawMessage.includes('handle_new_user')
  ) {
    return 'Gagal menyimpan profil pengguna baru di database (trigger handle_new_user). Pastikan fungsi trigger handle_new_user() dan tabel roles/profiles di Supabase sudah sesuai.';
  }

  if (
    rawMessage.includes('error sending confirmation') ||
    rawMessage.includes('confirmation email')
  ) {
    return 'Gagal mengirim email konfirmasi pendaftaran. Periksa pengaturan Email/SMTP di Supabase atau matikan Confirm Email untuk pengujian.';
  }

  if (
    rawMessage.includes('password should be at least') ||
    code === 'weak_password'
  ) {
    return 'Password terlalu lemah. Gunakan minimal 8 karakter yang lebih aman.';
  }

  if (
    rawMessage.includes('unable to validate email address') ||
    rawMessage.includes('invalid format') ||
    rawMessage.includes('is invalid') ||
    code === 'email_address_invalid' ||
    code === 'validation_failed'
  ) {
    return 'Format alamat email tidak valid atau domain email ditolak oleh Supabase Auth. Gunakan alamat email yang valid (misal gmail.com).';
  }

  if (
    rawMessage.includes('rate limit') ||
    rawMessage.includes('too many requests') ||
    rawMessage.includes('you can only request this after') ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit'
  ) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu beberapa saat lalu coba lagi.';
  }

  if (rawMessage.includes('signup is disabled') || code === 'signup_disabled') {
    return 'Pendaftaran akun baru saat ini sedang dinonaktifkan di Supabase Auth.';
  }

  if (
    rawMessage.includes('failed to fetch') ||
    rawMessage.includes('network') ||
    rawMessage.includes('fetch')
  ) {
    return 'Gagal terhubung ke server autentikasi. Periksa koneksi internet dan konfigurasi Supabase Anda.';
  }

  if (context === 'login') {
    return rawOriginal
      ? `Gagal masuk ke akun: ${rawOriginal}`
      : 'Gagal masuk ke akun. Periksa kembali email dan password Anda.';
  }

  if (context === 'register') {
    return rawOriginal
      ? `Pendaftaran gagal: ${rawOriginal}`
      : 'Pendaftaran gagal diproses. Silakan periksa data Anda dan coba lagi.';
  }

  return rawOriginal || 'Terjadi kesalahan pada proses autentikasi.';
}
