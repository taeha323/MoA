// ===== MoA Supabase 클라이언트 & 인증/DB 헬퍼 =====
const SUPABASE_URL = '여기에_PROJECT_URL_붙여넣기';
const SUPABASE_ANON_KEY = '여기에_ANON_PUBLIC_KEY_붙여넣기';

window.moaSupabase = null;

if (
  window.supabase &&
  SUPABASE_URL.startsWith('http') &&
  SUPABASE_ANON_KEY.length > 20
) {
  window.moaSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// 현재 로그인한 사용자 정보 반환 (Supabase Auth 또는 체험 계정 세션)
window.getMoaCurrentUser = async function () {
  if (window.moaSupabase) {
    const { data } = await window.moaSupabase.auth.getUser();
    if (data?.user) {
      return {
        id: data.user.id,
        email: data.user.email,
        name: data.user.user_metadata?.display_name || data.user.email.split('@')[0],
        isDemo: false,
      };
    }
  }
  try {
    const demo = JSON.parse(localStorage.getItem('moa_demo_user') || 'null');
    return demo;
  } catch {
    return null;
  }
};
