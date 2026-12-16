/* auth.js — MoA 전 페이지 공통 로그인 · 회원가입 모달 (.header-cta & Supabase Auth 연동) */
(() => {
  const DEMO_USER_KEY = 'moa_demo_user';
  const PROFILE_KEY = 'moa_user_profile_v1';

  // 0. 현재 로그인 사용자 조회 (Supabase Auth 우선 -> 발표 시연용 계정 폴백)
  window.getMoaCurrentUser = async function () {
    const sb = window.moaSupabase;
    if (sb && sb.auth && typeof sb.auth.getUser === 'function') {
      try {
        const { data } = await sb.auth.getUser();
        const u = data && data.user ? data.user : null;
        if (u) {
          const metaName =
            (u.user_metadata && (u.user_metadata.display_name || u.user_metadata.name)) ||
            (u.email ? u.email.split('@')[0] : '모아 회원');
          return {
            id: u.id,
            email: u.email || '',
            name: metaName,
            isDemo: false,
          };
        }
      } catch (e) {}
    }

    try {
      const raw = localStorage.getItem(DEMO_USER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.email) return parsed;
      }
    } catch (e) {}

    return null;
  };

  // 로그인/가입 직후 Supabase profiles 테이블에 계정 기본 정보 동기화
  async function ensureUserProfileInSupabase(user) {
    if (!user || user.isDemo) return;
    const sb = window.moaSupabase;
    if (!sb || typeof sb.from !== 'function') return;

    try {
      const { data: existing } = await sb
        .from('profiles')
        .select('id, name, role')
        .eq('id', user.id)
        .maybeSingle();

      const resolvedName = (existing && existing.name) || user.name || '김태하';
      const resolvedRole = (existing && existing.role) || '수어 학습자 · 미디어 기획';

      await sb.from('profiles').upsert(
        {
          id: user.id,
          email: user.email,
          name: resolvedName,
          role: resolvedRole,
        },
        { onConflict: 'id' }
      );

      localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify({ name: resolvedName, role: resolvedRole })
      );
    } catch (e) {
      console.warn('프로필 자동 동기화 대기:', e);
    }
  }

  // 1. 로그인/회원가입 모달 HTML 자동 주입
  function injectAuthModal() {
    if (document.getElementById('moaAuthModal')) return;

    const modalHtml = `
      <div class="moa-auth-backdrop" id="moaAuthModal" aria-hidden="true">
        <div class="moa-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="moaAuthHeading">
          <button type="button" class="moa-auth-close" id="btnCloseAuthModal" aria-label="닫기">✕</button>

          <div class="moa-auth-brand">
            <span class="moa-logo-mark">∞</span> <strong>MoA</strong> Account
          </div>
          <h2 id="moaAuthHeading" class="moa-auth-title">모아 계정 로그인</h2>
          <p class="moa-auth-desc">로그인하면 나만의 수어 아바타 설정과 커뮤니티 활동이 계정에 안전하게 동기화됩니다.</p>

          <div class="moa-auth-tabs">
            <button type="button" class="moa-auth-tab active" data-auth-mode="login">로그인</button>
            <button type="button" class="moa-auth-tab" data-auth-mode="signup">회원가입</button>
          </div>

          <form id="moaAuthForm" class="moa-auth-form">
            <label class="moa-auth-field" id="authNameField" style="display: none;">
              <span>닉네임</span>
              <input type="text" id="authDisplayName" placeholder="예: 김태하" autocomplete="name" />
            </label>

            <label class="moa-auth-field">
              <span>이메일</span>
              <input type="email" id="authEmail" placeholder="example@moa.kr" required autocomplete="email" />
            </label>

            <label class="moa-auth-field">
              <span>비밀번호 (6자 이상)</span>
              <input type="password" id="authPassword" placeholder="••••••••" minlength="6" required autocomplete="current-password" />
            </label>

            <p class="moa-auth-feedback" id="authFeedback" role="status"></p>

            <button type="submit" class="btn btn-primary moa-auth-submit" id="btnAuthSubmit">로그인</button>
          </form>

          <div class="moa-auth-divider"><span>또는 빠른 시연</span></div>

          <button type="button" class="btn btn-secondary moa-auth-demo-btn" id="btnDemoLogin">
            ⚡ 발표 시연용 계정으로 즉시 로그인
          </button>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  // 2. 상단 네비게이션(.header-cta) 및 프로필 페이지 상태 동기화
  async function syncNavbarAuthUI() {
    const actionsEl = document.querySelector('.header-cta') || document.querySelector('.moa-nav-actions');
    if (!actionsEl) return;

    const user = await window.getMoaCurrentUser();
    let slot = document.getElementById('navAuthSlot');
    if (!slot) {
      slot = document.createElement('div');
      slot.id = 'navAuthSlot';
      slot.className = 'nav-auth-slot';
      actionsEl.prepend(slot);
    }

    if (user) {
      slot.innerHTML = `
        <span class="nav-user-badge" title="${user.email}">
          <span class="nav-user-dot"></span>${user.name}님
        </span>
        <button type="button" class="btn btn-secondary btn-sm" id="btnNavLogout">로그아웃</button>
      `;
      document.getElementById('btnNavLogout')?.addEventListener('click', handleLogout);
    } else {
      slot.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" id="btnNavOpenLogin">로그인 · 회원가입</button>
      `;
      document.getElementById('btnNavOpenLogin')?.addEventListener('click', () => openAuthModal('login'));
    }

    const profileNameEl = document.getElementById('profileUserName');
    const profileEmailEl = document.getElementById('profileUserEmail');
    const profNameInput = document.getElementById('profName');
    const postAuthorInput = document.getElementById('postAuthor');

    if (profileNameEl) profileNameEl.textContent = user ? `${user.name}님` : '비회원 게스트';
    if (profileEmailEl) {
      profileEmailEl.textContent = user ? user.email : '로그인 후 설정을 클라우드에 동기화하세요';
    }
    if (user && profNameInput && !profNameInput.dataset.userEdited) {
      profNameInput.value = user.name;
    }
    if (user && postAuthorInput && !postAuthorInput.value) {
      postAuthorInput.value = user.name;
    }
  }

  let currentMode = 'login';

  function openAuthModal(mode = 'login') {
    const modal = document.getElementById('moaAuthModal');
    if (!modal) return;
    setAuthMode(mode);
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('authEmail')?.focus();
  }

  function closeAuthModal() {
    const modal = document.getElementById('moaAuthModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    setFeedback('', false);
  }

  function setAuthMode(mode) {
    currentMode = mode;
    const isSignup = mode === 'signup';

    document.querySelectorAll('.moa-auth-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.authMode === mode);
    });

    document.getElementById('moaAuthHeading').textContent = isSignup ? 'MoA 회원가입' : '모아 계정 로그인';
    document.getElementById('btnAuthSubmit').textContent = isSignup ? '가입하고 바로 시작하기' : '로그인';
    document.getElementById('authNameField').style.display = isSignup ? 'flex' : 'none';
    document.getElementById('authPassword').setAttribute(
      'autocomplete',
      isSignup ? 'new-password' : 'current-password'
    );
    setFeedback('', false);
  }

  function setFeedback(msg, isError = false) {
    const el = document.getElementById('authFeedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'moa-auth-feedback' + (msg ? (isError ? ' is-error' : ' is-success') : '');
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const displayName = document.getElementById('authDisplayName').value.trim() || email.split('@')[0];
    const submitBtn = document.getElementById('btnAuthSubmit');

    if (!window.moaSupabase) {
      setFeedback('Supabase 연결이 확인되지 않았습니다. 아래 빠른 시연 로그인을 이용해 주세요.', true);
      return;
    }

    submitBtn.disabled = true;
    setFeedback('처리 중입니다...', false);

    try {
      if (currentMode === 'signup') {
        const { data, error } = await window.moaSupabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
          },
        });
        if (error) throw error;

        localStorage.removeItem(DEMO_USER_KEY);

        if (data.session && data.user) {
          await ensureUserProfileInSupabase({
            id: data.user.id,
            email: data.user.email,
            name: displayName,
            isDemo: false,
          });
          setFeedback('회원가입 및 자동 로그인이 완료되었습니다!', false);
          await syncNavbarAuthUI();
          window.dispatchEvent(new CustomEvent('moa:auth-changed'));
          setTimeout(closeAuthModal, 600);
        } else {
          setFeedback('가입 완료! Supabase Authentication에서 Confirm email을 끄면 즉시 로그인됩니다.', false);
        }
      } else {
        const { data, error } = await window.moaSupabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        localStorage.removeItem(DEMO_USER_KEY);

        if (data && data.user) {
          const name =
            (data.user.user_metadata && data.user.user_metadata.display_name) ||
            email.split('@')[0];
          await ensureUserProfileInSupabase({
            id: data.user.id,
            email: data.user.email,
            name,
            isDemo: false,
          });
        }

        setFeedback('로그인되었습니다!', false);
        await syncNavbarAuthUI();
        window.dispatchEvent(new CustomEvent('moa:auth-changed'));
        setTimeout(closeAuthModal, 500);
      }
    } catch (err) {
      const msg = err?.message || '인증 중 오류가 발생했습니다.';
      if (msg.includes('Invalid login credentials')) {
        setFeedback('이메일 또는 비밀번호가 올바르지 않습니다.', true);
      } else if (msg.includes('User already registered')) {
        setFeedback('이미 가입된 이메일입니다. 로그인 탭에서 로그인해 주세요.', true);
      } else if (msg.includes('Email not confirmed')) {
        setFeedback('이메일 인증이 필요합니다. Supabase에서 Confirm email 설정을 꺼주세요.', true);
      } else {
        setFeedback(msg, true);
      }
    } finally {
      submitBtn.disabled = false;
    }
  }

  async function handleDemoLogin() {
    localStorage.setItem(
      DEMO_USER_KEY,
      JSON.stringify({
        id: 'demo_taeha_2026',
        email: 'taeha@moa-ott.kr',
        name: '김태하',
        isDemo: true,
      })
    );
    await syncNavbarAuthUI();
    window.dispatchEvent(new CustomEvent('moa:auth-changed'));
    closeAuthModal();
  }

  async function handleLogout() {
    if (window.moaSupabase) {
      try {
        await window.moaSupabase.auth.signOut();
      } catch (e) {}
    }
    localStorage.removeItem(DEMO_USER_KEY);
    await syncNavbarAuthUI();
    window.dispatchEvent(new CustomEvent('moa:auth-changed'));
  }

  window.openMoaAuthModal = openAuthModal;

  document.addEventListener('DOMContentLoaded', () => {
    injectAuthModal();
    syncNavbarAuthUI();

    if (window.moaSupabase && window.moaSupabase.auth) {
      window.moaSupabase.auth.onAuthStateChange(() => {
        syncNavbarAuthUI();
      });
    }

    document.getElementById('btnCloseAuthModal')?.addEventListener('click', closeAuthModal);
    document.getElementById('moaAuthModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'moaAuthModal') closeAuthModal();
    });

    document.querySelectorAll('.moa-auth-tab').forEach((tab) => {
      tab.addEventListener('click', () => setAuthMode(tab.dataset.authMode));
    });

    document.getElementById('moaAuthForm')?.addEventListener('submit', handleFormSubmit);
    document.getElementById('btnDemoLogin')?.addEventListener('click', handleDemoLogin);
  });
})();
