/**
 * خيارات الاتصال من DATABASE_URL. sslmode=require يعني تشفيراً دون التحقق من الشهادة (كما في libpq)،
 * وverify-full يتحقق منها. بدون sslmode: تشفير لخوادم Supabase فقط.
 */
export function pgConfig(url: string) {
  const u = new URL(url)
  const mode = u.searchParams.get('sslmode') || (/\.supabase\.(com|co)$/i.test(u.hostname) ? 'require' : 'disable')
  return {
    host: u.hostname,
    port: Number(u.port || 5432),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)) || 'postgres',
    ssl: mode === 'disable' ? false : mode === 'verify-full' || mode === 'verify-ca' ? { rejectUnauthorized: true } : { rejectUnauthorized: false },
  }
}
