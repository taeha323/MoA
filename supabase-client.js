/* supabase-client.js — MoA & Supabase 연결 설정 */
(function () {
  const SUPABASE_URL = 'https://jdawvroxjusyyyfzdwfa.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_mJ6GjWUpMduTuU9HXbMXrw_W3qjLWmM';

  if (!window.supabase) {
    console.warn('Supabase SDK가 아직 로드되지 않았습니다.');
    return;
  }

  window.moaSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
})();
