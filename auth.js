/* auth.js — MoA 구글·카카오 OAuth & 이메일 로그인/로그아웃/구독 상태 연동 */
(function () {
  const PROFILE_KEY = 'moa_user_profile_v1';
  const SUB_KEY = 'moa_pass_subscribed';
  const AUTH_SESSION_KEY = 'moa_auth_session_v1';

  function getSupabase() {
    const sb = window.moaSupabase || window.supabaseClient || window._supabase;
    return sb && typeof sb.from === 'function' ? sb : null;
  }

  function getStoredSession() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  function setStoredSession(sessionObj) {
    try {
      if (sessionObj) {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionObj));
      } else {
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
    } catch (e) {}
  }

  function clearLocalSubscriptionUI() {
    try {
      localStorage.removeItem(SUB_KEY);
    } catch (e) {}
    document.body.classList.remove('is-subscribed');
  }

  function enforceLoggedOutSubscriptionState() {
    const session = getStoredSession();
    if (!session || (!session.id && !session.email && !session.name)) {
      clearLocalSubscriptionUI();
    }
  }

  function getAuthRedirectUrl() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  function injectAuthStyles() {
    if (document.getElementById('moaAuthModalStyles')) return;
    const style = document.createElement('style');
    style.id = 'moaAuthModalStyles';
    style.textContent = `
      .moa-auth-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: rgba(7, 9, 15, 0.82);
        backdrop-filter: blur(8px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .moa-auth-backdrop.is-open {
        display: flex;
      }
      .moa-auth-card {
        width: 100%;
        max-width: 410px;
        background: #111625;
        border: 1px solid rgba(129, 140, 248, 0.35);
        border-radius: 20px;
        padding: 26px 24px 24px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
        color: #f8fafc;
        position: relative;
      }
      .moa-auth-close {
        position: absolute;
        top: 16px;
        right: 16px;
        width: 32px;
        height: 32px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.05);
        color: #e2e8f0;
        font-size: 15px;
        cursor: pointer;
        display: grid;
        place-items: center;
      }
      .moa-auth-close:hover {
        background: rgba(99, 102, 241, 0.35);
      }
      .moa-auth-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        background: rgba(255, 255, 255, 0.04);
        padding: 4px;
        border-radius: 12px;
        margin: 14px 0 18px;
      }
      .moa-auth-tab {
        padding: 9px 10px;
        border: none;
        border-radius: 9px;
        background: transparent;
        color: #94a3b8;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .moa-auth-tab.active {
        background: rgba(99, 102, 241, 0.28);
        color: #ffffff;
      }
      .moa-social-group {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .moa-google-btn,
      .moa-kakao-btn {
        width: 100%;
        padding: 12px 14px;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        transition: opacity 0.12s ease;
      }
      .moa-google-btn {
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: #ffffff;
        color: #0f172a;
      }
      .moa-kakao-btn {
        border: none;
        background: #FEE500;
        color: #191919;
      }
      .moa-google-btn:hover,
      .moa-kakao-btn:hover {
        opacity: 0.92;
      }
      .moa-auth-divider {
        display: flex;
        align-items: center;
        gap: 10px;
        color: #64748b;
        font-size: 12px;
        margin: 16px 0;
      }
      .moa-auth-divider::before,
      .moa-auth-divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: rgba(255, 255, 255, 0.1);
      }
      .moa-auth-field {
        width: 100%;
        padding: 11px 12px;
        margin-bottom: 10px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(15, 23, 42, 0.78);
        color: #f8fafc;
        font-size: 13.5px;
        box-sizing: border-box;
      }
      .moa-auth-submit {
        width: 100%;
        padding: 12px 14px;
        border: none;
        border-radius: 10px;
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        color: #ffffff;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }
      .moa-auth-msg {
        margin-top: 10px;
        font-size: 12.5px;
        line-height: 1.45;
        color: #a5b4fc;
        min-height: 18px;
      }
      .moa-user-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 6px 10px;
        border-radius: 999px;
        background: rgba(99, 102, 241, 0.16);
        border: 1px solid rgba(129, 140, 248, 0.35);
        color: #e2e8f0;
        font-size: 12.5px;
        font-weight: 600;
      }
      .moa-logout-btn {
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.05);
        color: #cbd5e1;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .moa-logout-btn:hover {
        background: rgba(239, 68, 68, 0.2);
        color: #fecaca;
      }
    `;
    document.head.appendChild(style);
  }

  function createAuthModal() {
    if (document.getElementById('moaAuthModalBackdrop')) return;
    injectAuthStyles();

    const backdrop = document.createElement('div');
    backdrop.id = 'moaAuthModalBackdrop';
    backdrop.className = 'moa-auth-backdrop';
    backdrop.innerHTML = `
      <div class="moa-auth-card" role="dialog" aria-modal="true" aria-label="MoA 계정 로그인">
        <button type="button" class="moa-auth-close" id="moaAuthCloseBtn" aria-label="닫기">✕</button>
        <div style="font-size:11.5px; font-weight:700; color:#818cf8; letter-spacing:0.04em;">MOA ACCOUNT</div>
        <h2 style="margin:4px 0 0; font-size:21px; color:#ffffff;">MoA 시작하기</h2>

        <div class="moa-auth-tabs" role="tablist">
          <button type="button" class="moa-auth-tab active" data-auth-mode="login">로그인</button>
          <button type="button" class="moa-auth-tab" data-auth-mode="signup">회원가입</button>
        </div>

        <div class="moa-social-group">
          <button type="button" class="moa-google-btn" id="moaGoogleLoginBtn">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.5-1.14 2.77-2.4 3.62v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.77z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.26v3.11C3.23 21.31 7.28 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.28c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.61H1.26C.46 8.2 0 10.04 0 12s.46 3.8 1.26 5.39l4.02-3.11z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.28 0 3.23 2.69 1.26 6.61l4.02 3.11c.95-2.85 3.6-4.97 6.72-4.97z"/>
            </svg>
            <span>Google 계정으로 계속하기</span>
          </button>

          <button type="button" class="moa-kakao-btn" id="moaKakaoLoginBtn">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#191919" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.85 5.31 4.62 6.72-.2.73-.73 2.64-.84 3.05-.13.51.19.5.4.36.16-.11 2.57-1.74 3.62-2.45.72.1 1.46.15 2.2.15 5.52 0 10-3.58 10-8s-4.48-8-10-8z"/>
            </svg>
            <span>카카오로 계속하기</span>
          </button>
        </div>

        <div class="moa-auth-divider">또는 이메일로 계속하기</div>

        <form id="moaEmailAuthForm">
          <input type="text" id="moaAuthName" class="moa-auth-field" placeholder="이름 또는 닉네임 (회원가입 시)" style="display:none;" />
          <input type="email" id="moaAuthEmail" class="moa-auth-field" placeholder="이메일 주소" required />
          <input type="password" id="moaAuthPassword" class="moa-auth-field" placeholder="비밀번호 (6자 이상)" minlength="6" required />
          <button type="submit" id="moaEmailAuthSubmit" class="moa-auth-submit">이메일로 로그인</button>
        </form>

        <div id="moaAuthStatusMsg" class="moa-auth-msg"></div>
      </div>
    `;

    document.body.appendChild(backdrop);

    let mode = 'login';
    const tabs = backdrop.querySelectorAll('.moa-auth-tab');
    const nameInput = document.getElementById('moaAuthName');
    const emailInput = document.getElementById('moaAuthEmail');
    const pwInput = document.getElementById('moaAuthPassword');
    const submitBtn = document.getElementById('moaEmailAuthSubmit');
    const statusMsg = document.getElementById('moaAuthStatusMsg');
    const form = document.getElementById('moaEmailAuthForm');
    const googleBtn = document.getElementById('moaGoogleLoginBtn');
    const kakaoBtn = document.getElementById('moaKakaoLoginBtn');

    function setMode(nextMode) {
      mode = nextMode;
      tabs.forEach((t) => t.classList.toggle('active', t.dataset.authMode === mode));
      if (nameInput) nameInput.style.display = mode === 'signup' ? 'block' : 'none';
      if (submitBtn) submitBtn.textContent = mode === 'signup' ? '회원가입 완료' : '이메일로 로그인';
      if (statusMsg) statusMsg.textContent = '';
    }

    tabs.forEach((t) => {
      t.addEventListener('click', () => setMode(t.dataset.authMode || 'login'));
    });

    function closeModal() {
      backdrop.classList.remove('is-open');
    }

    document.getElementById('moaAuthCloseBtn')?.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    googleBtn?.addEventListener('click', async () => {
      const sb = getSupabase();
      if (!sb || !sb.auth || typeof sb.auth.signInWithOAuth !== 'function') {
        if (statusMsg) statusMsg.textContent = 'Supabase Auth 연결을 확인해 주세요.';
        return;
      }

      if (statusMsg) statusMsg.textContent = 'Google 로그인 화면으로 이동 중...';
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAuthRedirectUrl()
        }
      });

      if (error && statusMsg) {
        statusMsg.textContent = `Google 로그인 오류: ${error.message}`;
      }
    });

    kakaoBtn?.addEventListener('click', async () => {
      const sb = getSupabase();
      if (!sb || !sb.auth || typeof sb.auth.signInWithOAuth !== 'function') {
        if (statusMsg) statusMsg.textContent = 'Supabase Auth 연결을 확인해 주세요.';
        return;
      }

      if (statusMsg) statusMsg.textContent = '카카오 로그인 화면으로 이동 중...';
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'kakao',
        options: {
          redirectTo: getAuthRedirectUrl(),
          scopes: 'profile_nickname'
        }
      });

      if (error && statusMsg) {
        statusMsg.textContent = `카카오 로그인 오류: ${error.message}`;
      }
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (emailInput?.value || '').trim();
      const password = pwInput?.value || '';
      const nickname = (nameInput?.value || '').trim();
      if (!email || !password) return;

      const sb = getSupabase();
      if (!sb || !sb.auth) {
        if (statusMsg) statusMsg.textContent = 'Supabase 연결을 확인해 주세요.';
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (statusMsg) statusMsg.textContent = mode === 'signup' ? '가입 처리 중...' : '로그인 중...';

      try {
        if (mode === 'signup') {
          const { data, error } = await sb.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: nickname || email.split('@')[0] }
            }
          });
          if (error) throw error;

          if (data && data.user) {
            await syncLoggedInUserProfile(data.user, nickname);
          }
          if (statusMsg) {
            statusMsg.textContent = '✓ 가입이 완료되었습니다. 바로 로그인되었습니다.';
          }
          renderHeaderAuthUI();
          setTimeout(closeModal, 600);
        } else {
          const { data, error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw error;

          if (data && data.user) {
            await syncLoggedInUserProfile(data.user);
          }
          if (statusMsg) statusMsg.textContent = '✓ 로그인되었습니다.';
          renderHeaderAuthUI();
          setTimeout(closeModal, 500);
        }
      } catch (err) {
        if (statusMsg) statusMsg.textContent = `인증 오류: ${err.message || String(err)}`;
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    window.__moaOpenAuthModal = function (initialMode) {
      setMode(initialMode === 'signup' ? 'signup' : 'login');
      backdrop.classList.add('is-open');
    };
  }

  // 비로그인 상태에서 구독/결제 시 차단하고 로그인 모달 열기
  window.moaRequireLogin = function (actionLabel) {
    const session = getStoredSession();
    if (session && (session.id || session.email || session.name)) {
      return true;
    }
    createAuthModal();
    if (typeof window.__moaOpenAuthModal === 'function') {
      window.__moaOpenAuthModal('login');
      const statusMsg = document.getElementById('moaAuthStatusMsg');
      if (statusMsg) {
        statusMsg.textContent = actionLabel
          ? `${actionLabel} 기능은 로그인 후 이용할 수 있습니다.`
          : '구독 및 결제는 로그인 후 이용할 수 있습니다.';
      }
    }
    return false;
  };

  async function syncLoggedInUserProfile(user, explicitName) {
    if (!user || !user.id) return;
    const metaName =
      explicitName ||
      (user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name || user.user_metadata.preferred_username)) ||
      (user.email ? user.email.split('@')[0] : 'MoA 회원');

    setStoredSession({
      id: user.id,
      email: user.email || '',
      name: metaName
    });

    try {
      const prev = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        name: prev.name || metaName,
        role: prev.role || '수어 학습자 · 미디어 기획'
      }));
    } catch (e) {}

    const sb = getSupabase();
    if (!sb) return;

    try {
      const { data: existing } = await sb
        .from('profiles')
        .select('id, name, is_subscribed, pip_prefs')
        .eq('id', user.id)
        .maybeSingle();

      if (existing) {
        const isSub = existing.is_subscribed === true;
        localStorage.setItem(SUB_KEY, isSub ? 'true' : 'false');
        document.body.classList.toggle('is-subscribed', isSub);

        await sb.from('profiles').upsert({
          id: user.id,
          email: user.email || null,
          name: existing.name || metaName,
          is_subscribed: isSub,
          pip_prefs: existing.pip_prefs || {}
        }, { onConflict: 'id' });
      } else {
        clearLocalSubscriptionUI();
        await sb.from('profiles').upsert({
          id: user.id,
          email: user.email || null,
          name: metaName,
          role: '수어 학습자 · 미디어 기획',
          is_subscribed: false
        }, { onConflict: 'id' });
      }
    } catch (e) {
      console.warn('로그인 프로필 동기화 대기:', e);
    }
  }

  function renderHeaderAuthUI() {
    createAuthModal();
    const ctaContainer = document.querySelector('.header-cta');
    if (!ctaContainer) return;

    const session = getStoredSession();
    let area = document.getElementById('moaHeaderAuthArea');
    if (!area) {
      area = document.createElement('div');
      area.id = 'moaHeaderAuthArea';
      area.style.cssText = 'display:inline-flex; align-items:center; gap:8px;';
      ctaContainer.appendChild(area);
    }

    if (session && (session.email || session.name)) {
      const displayLabel = session.name || session.email;
      area.innerHTML = `
        <span class="moa-user-pill" title="${session.email || ''}">● ${displayLabel}</span>
        <button type="button" class="moa-logout-btn" id="moaLogoutBtn">로그아웃</button>
      `;

      document.getElementById('moaLogoutBtn')?.addEventListener('click', async () => {
        const sb = getSupabase();
        if (sb && sb.auth && typeof sb.auth.signOut === 'function') {
          try { await sb.auth.signOut(); } catch (e) {}
        }
        setStoredSession(null);
        clearLocalSubscriptionUI();
        renderHeaderAuthUI();
        window.dispatchEvent(new CustomEvent('moa:auth-changed', { detail: { loggedIn: false } }));
      });
    } else {
      area.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" id="moaOpenLoginBtn">로그인</button>
      `;

      document.getElementById('moaOpenLoginBtn')?.addEventListener('click', () => {
        if (typeof window.__moaOpenAuthModal === 'function') {
          window.__moaOpenAuthModal('login');
        }
      });
    }
  }

  async function initAuth() {
    enforceLoggedOutSubscriptionState();
    renderHeaderAuthUI();

    const sb = getSupabase();
    if (!sb || !sb.auth) return;

    try {
      const { data } = await sb.auth.getUser();
      if (data && data.user) {
        await syncLoggedInUserProfile(data.user);
        renderHeaderAuthUI();
      } else {
        setStoredSession(null);
        clearLocalSubscriptionUI();
        renderHeaderAuthUI();
      }
    } catch (e) {}

    if (typeof sb.auth.onAuthStateChange === 'function') {
      sb.auth.onAuthStateChange(async (event, session) => {
        if (session && session.user) {
          await syncLoggedInUserProfile(session.user);
        } else if (event === 'SIGNED_OUT') {
          setStoredSession(null);
          clearLocalSubscriptionUI();
        }
        renderHeaderAuthUI();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuth);
  } else {
    initAuth();
  }
})();
