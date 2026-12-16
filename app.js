/* app.js — MoA 전체 페이지 통합 인터랙션 (Supabase DB contents + posts + profiles + ads 연동) */
(function () {
  const PREFS_KEY = 'moa_pip_prefs_v6';
  const SUB_KEY = 'moa_pass_subscribed';
  const PROFILE_KEY = 'moa_user_profile_v1';
  const DEVICE_UUID_KEY = 'moa_device_profile_uuid_v1';
  const POSTS_KEY = 'moa_community_posts_v2';
  const MY_POST_IDS_KEY = 'moa_my_post_ids_v1';
  const VOTES_KEY = 'moa_post_votes_v1';
  const DEFAULT_YOUTUBE_ID = '3baTA3lOho4';
  const ACTIVE_YOUTUBE_ID = new URLSearchParams(window.location.search).get('v') || DEFAULT_YOUTUBE_ID;

  /* 4종 투명 PNG AI 수어 아바타 메타데이터 (여성 2명 + 남성 2명) */
  const AVATAR_META = {
    moa: {
      name: '모아',
      tag: '표준형 · 여성',
      image: 'avatar-moa.png',
      accent: '#818cf8',
      skin: '#f6d2be',
      hair: '#1e2433',
      hairBack: '#151924',
      hairStyle: 'bob',
      outfit: '#2f3e46'
    },
    seoyeon: {
      name: '서연',
      tag: '앵커형 · 여성',
      image: 'avatar-seoyeon.png',
      accent: '#60a5fa',
      skin: '#fae0d2',
      hair: '#1e293b',
      hairBack: '#0f172a',
      hairStyle: 'sleek',
      outfit: '#1e3a5f'
    },
    dohyun: {
      name: '도현',
      tag: '선명형 · 남성',
      image: 'avatar-dohyun.png',
      accent: '#34d399',
      skin: '#ecc2a6',
      hair: '#141820',
      hairBack: '#0e1117',
      hairStyle: 'short',
      outfit: '#1e293b'
    },
    nova: {
      name: '노바',
      tag: '가이드형 · 남성',
      image: 'avatar-nova.png',
      accent: '#a78bfa',
      skin: '#f0cbb2',
      hair: '#181c26',
      hairBack: '#10131a',
      hairStyle: 'short',
      outfit: '#262b36'
    }
  };

  /* 투명도 기준: 0% = 가장 선명, 100% = 가장 투명 */
  const DEFAULT_PREFS = {
    enabled: true,
    character: 'moa',
    scale: 100,
    opacity: 5,
    bgOpacity: 25,
    position: 'bottom-right',
    customX: null,
    customY: null,
    relX: null,
    relY: null,
    locked: false,
    speed: 1.0
  };

  function getSupabaseClient() {
    const sb = window.moaSupabase || window.supabaseClient || window._supabase;
    return sb && typeof sb.from === 'function' ? sb : null;
  }

  function getOrCreateDeviceUuid() {
    try {
      let id = localStorage.getItem(DEVICE_UUID_KEY);
      if (!id) {
        id = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
          ? crypto.randomUUID()
          : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              const v = c === 'x' ? r : (r & 0x3) | 0x8;
              return v.toString(16);
            });
        localStorage.setItem(DEVICE_UUID_KEY, id);
      }
      return id;
    } catch (e) {
      return null;
    }
  }

  async function resolveCurrentUserContext() {
    const sb = getSupabaseClient();
    if (!sb || !sb.auth || typeof sb.auth.getUser !== 'function') {
      return { authUserId: null, email: null, profileId: getOrCreateDeviceUuid() };
    }
    try {
      const { data } = await sb.auth.getUser();
      const user = data && data.user ? data.user : null;
      if (user && user.id) {
        return { authUserId: user.id, email: user.email || null, profileId: user.id };
      }
    } catch (e) {}
    return { authUserId: null, email: null, profileId: getOrCreateDeviceUuid() };
  }

  async function syncProfileToSupabase(overrides) {
    const sb = getSupabaseClient();
    if (!sb) {
      window.__lastSupabaseError = 'Supabase 연결 객체(moaSupabase) 없음 — HTML 스크립트 순서 확인 필요';
      return false;
    }

    const ctx = await resolveCurrentUserContext();
    if (!ctx.profileId) {
      window.__lastSupabaseError = '사용자 UUID 생성 실패';
      return false;
    }

    let localProfile = { name: '김태하', role: '수어 학습자 · 미디어 기획' };
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
      if (saved) localProfile = Object.assign(localProfile, saved);
    } catch (e) {}

    const currentPrefs = (overrides && overrides.pip_prefs) ? overrides.pip_prefs : getPrefs();
    const payload = {
      id: ctx.profileId,
      email: (overrides && overrides.email !== undefined) ? overrides.email : ctx.email,
      name: (overrides && overrides.name !== undefined) ? overrides.name : localProfile.name,
      role: (overrides && overrides.role !== undefined) ? overrides.role : localProfile.role,
      is_subscribed: (overrides && overrides.is_subscribed !== undefined) ? Boolean(overrides.is_subscribed) : isSubscribed(),
      pip_prefs: currentPrefs
    };

    try {
      const { error } = await sb.from('profiles').upsert(payload, { onConflict: 'id' });
      if (error) {
        console.error('Supabase profiles 저장 오류:', error);
        window.__lastSupabaseError = `${error.message} (${error.code || 'DB_ERROR'})`;
        return false;
      }
      window.__lastSupabaseError = null;
      return true;
    } catch (e) {
      window.__lastSupabaseError = e.message || String(e);
      return false;
    }
  }

  async function hydrateProfileFromSupabase() {
    const sb = getSupabaseClient();
    if (!sb) return null;

    const ctx = await resolveCurrentUserContext();
    if (!ctx.profileId) return null;

    try {
      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .eq('id', ctx.profileId)
        .maybeSingle();

      if (error || !data) return null;

      if (data.name || data.role) {
        try {
          const prev = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
          localStorage.setItem(PROFILE_KEY, JSON.stringify({
            name: data.name || prev.name || '김태하',
            role: data.role || prev.role || '수어 학습자 · 미디어 기획'
          }));
        } catch (e) {}
      }

      if (typeof data.is_subscribed === 'boolean') {
        if (!data.is_subscribed && isSubscribed()) {
          await syncProfileToSupabase({ is_subscribed: true });
        } else {
          localStorage.setItem(SUB_KEY, data.is_subscribed ? 'true' : 'false');
          applyMembershipAdState();
        }
      }

      if (data.pip_prefs && typeof data.pip_prefs === 'object') {
        savePrefs(Object.assign({}, getPrefs(), data.pip_prefs));
      }

      return data;
    } catch (e) {
      return null;
    }
  }

  function transparencyToAlpha(transparencyPercent, fallbackPercent) {
    const raw = transparencyPercent !== undefined && transparencyPercent !== null
      ? Number(transparencyPercent)
      : fallbackPercent;
    const clamped = Math.min(100, Math.max(0, isNaN(raw) ? fallbackPercent : raw));
    return (100 - clamped) / 100;
  }

  function unlockOpacitySliders() {
    document.querySelectorAll('input[type="range"][id*="Opacity"], input[type="range"][id*="opacity"]').forEach((el) => {
      el.min = '0';
      el.max = '100';
    });
  }

  function getPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      return Object.assign({}, DEFAULT_PREFS, saved || {});
    } catch (e) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function isSubscribed() {
    return localStorage.getItem(SUB_KEY) === 'true';
  }

  function applyMembershipAdState() {
    const sub = isSubscribed();
    document.body.classList.toggle('is-subscribed', sub);
    if (sub && typeof window.__moaClosePopupAd === 'function') {
      window.__moaClosePopupAd(true);
    }
  }

  /* Supabase ads 테이블에서 활성 광고 불러오기 */
  async function fetchActiveAdsFromSupabase() {
    const sb = getSupabaseClient();
    if (!sb) return [];

    try {
      const { data, error } = await sb
        .from('ads')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: false });

      if (error || !Array.isArray(data)) return [];
      return data;
    } catch (e) {
      console.warn('Supabase ads 로드 대기:', e);
      return [];
    }
  }

  /* 메인 화면 좌·우 사이드 광고 배너에 DB 광고 적용 */
  function renderSideAdsFromDb(ads) {
    const rails = document.querySelectorAll('.side-ad-rail');
    if (!rails.length || !Array.isArray(ads) || !ads.length) return;

    const leftAd =
      ads.find((a) => a.placement === 'side_left') ||
      ads.find((a) => a.placement === 'side');
    const rightAd =
      ads.find((a) => a.placement === 'side_right') ||
      ads.filter((a) => a.placement === 'side')[1] ||
      leftAd;

    const targets = [
      { rail: rails[0], ad: leftAd },
      { rail: rails[1], ad: rightAd }
    ];

    targets.forEach(({ rail, ad }) => {
      if (!rail || !ad) return;

      if (ad.image_url) {
        rail.style.backgroundImage = `linear-gradient(180deg, rgba(7,9,15,0.42) 0%, rgba(7,9,15,0.95) 68%), url('${ad.image_url}')`;
      }

      const eyebrowEl = rail.querySelector('.side-ad-eyebrow');
      const titleEl = rail.querySelector('.side-ad-title');
      const descEl = rail.querySelector('.side-ad-desc');
      const ctaEl = rail.querySelector('a.btn, .side-ad-cta');

      if (eyebrowEl && ad.eyebrow) {
        eyebrowEl.textContent = ad.eyebrow;
        if (ad.accent_color) eyebrowEl.style.color = ad.accent_color;
      }
      if (titleEl && ad.title) {
        titleEl.innerHTML = String(ad.title).replace(/\n/g, '<br/>');
      }
      if (descEl && ad.description) {
        descEl.textContent = ad.description;
      }
      if (ctaEl) {
        if (ad.cta_text) ctaEl.textContent = ad.cta_text;
        if (ad.cta_href) {
          ctaEl.href = ad.cta_href;
          if (/^https?:\/\//i.test(ad.cta_href)) {
            ctaEl.target = '_blank';
            ctaEl.rel = 'noopener noreferrer';
          } else {
            ctaEl.removeAttribute('target');
            ctaEl.removeAttribute('rel');
          }
        }
      }
    });
  }

  /* 투명 PNG 아바타 모션 + PIP 플레이어 아바타 표시 보장 + 우측 부착형 설정창 CSS */
  function injectAvatarMotionStyles() {
    if (document.getElementById('moaAvatarMotionStyles')) return;
    const style = document.createElement('style');
    style.id = 'moaAvatarMotionStyles';
    style.textContent = `
      /* 배경 박스 불투명도와 아바타 불투명도 분리 */
      #liveDemoPip.pip-widget,
      #pipWidget.pip-widget,
      .hero-preview .pip-widget,
      #moaPreviewModalPip.pip-widget {
        background: rgba(15, 23, 42, var(--pip-bg-alpha, 0.75)) !important;
        transition: background-color 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
      }

      /* player.html 기본 PIP 플레이어(#liveDemoPip) 가시성 및 크기·레이어 강제 보장 */
      #liveDemoPip {
        position: absolute !important;
        width: 210px !important;
        height: 162px !important;
        min-width: 180px !important;
        min-height: 140px !important;
        border-radius: 14px !important;
        border: 1px solid rgba(255, 255, 255, 0.22) !important;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5) !important;
        z-index: 25 !important;
        overflow: hidden !important;
        cursor: grab !important;
        transform-origin: bottom right !important;
        display: block !important;
        visibility: visible !important;
        opacity: 1 !important;
      }
      #liveDemoPip:active {
        cursor: grabbing !important;
      }
      #liveDemoPip.is-hidden {
        display: none !important;
      }

      /* youtube.html 우측 상단을 기준점으로 고정 -> 크기를 키우면 좌측 하단으로만 확장 */
      #pipWidget.pip-widget {
        overflow: visible !important;
        z-index: 30 !important;
        transform-origin: top right !important;
        transform: scale(var(--pip-scale, 1)) !important;
      }

      #liveDemoPip.bg-transparent,
      #pipWidget.pip-widget.bg-transparent {
        border-color: rgba(255, 255, 255, 0.08) !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
      }

      /* 상단 짙은 바 제거 */
      #pipWidget .pip-hover-toolbar {
        background: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: none !important;
        box-shadow: none !important;
        padding: 8px 10px !important;
        z-index: 35 !important;
        pointer-events: auto !important;
      }
      #pipWidget .pip-hover-toolbar .pip-badge,
      #pipWidget .pip-hover-toolbar button {
        background: rgba(15, 23, 42, 0.55) !important;
        backdrop-filter: blur(4px);
        border: 1px solid rgba(255, 255, 255, 0.16) !important;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important;
      }

      /* 설정창을 PIP 오른쪽에 직접 부착 + 역비율 스케일로 크기·위치 고정 */
      #pipWidget > #pipPopover.pip-popover,
      #pipWidget .pip-popover {
        position: absolute !important;
        top: 0 !important;
        left: calc(100% + 12px) !important;
        right: auto !important;
        bottom: auto !important;
        z-index: 50 !important;
        width: 256px !important;
        height: auto !important;
        min-height: fit-content !important;
        max-height: none !important;
        overflow: visible !important;
        transform-origin: top left !important;
        transform: scale(calc(1 / var(--pip-scale, 1))) !important;
        background: rgba(13, 18, 30, 0.96) !important;
        border: 1px solid rgba(129, 140, 248, 0.35) !important;
        border-radius: 16px !important;
        box-shadow: 0 20px 48px rgba(0, 0, 0, 0.68) !important;
        padding: 16px !important;
        box-sizing: border-box !important;
      }

      /* 잠금 상태 등에서 오른쪽 공간이 전혀 없을 때만 왼쪽으로 반전 */
      #pipWidget.popover-flip-left > #pipPopover.pip-popover,
      #pipWidget.popover-flip-left .pip-popover {
        left: auto !important;
        right: calc(100% + 12px) !important;
        transform-origin: top right !important;
      }

      #pipWidget .pip-popover:not(.is-open) {
        display: none !important;
      }
      #pipWidget .pip-popover.is-open {
        display: block !important;
      }

      #liveDemoPip .avatar-figure,
      #pipWidget .pip-avatar-viewport,
      .hero-preview .avatar-figure,
      #moaPreviewModalPip .avatar-figure {
        opacity: var(--pip-avatar-alpha, 0.95) !important;
        background: transparent !important;
        border-radius: inherit;
        overflow: hidden;
      }
      #liveDemoPip .avatar-figure,
      #pipWidget .pip-avatar-viewport,
      #moaPreviewModalPip .avatar-figure {
        position: absolute !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        z-index: 1;
        pointer-events: none;
      }
      .moa-photo-avatar-stage {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: transparent !important;
      }
      .moa-photo-avatar-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 12%;
        transform-origin: 50% 90%;
        will-change: transform;
        display: block;
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.35));
      }
      .moa-photo-avatar-stage.is-signing .moa-photo-avatar-img {
        animation: moaKslSigningBody calc(2.4s / var(--sign-speed, 1)) ease-in-out infinite;
      }
      .moa-photo-avatar-stage.mood-focus .moa-photo-avatar-img {
        animation-duration: calc(1.9s / var(--sign-speed, 1));
      }
      .moa-photo-avatar-stage.mood-emphasis .moa-photo-avatar-img {
        animation-duration: calc(1.5s / var(--sign-speed, 1));
      }

      @keyframes moaKslSigningBody {
        0% {
          transform: scale(1.03) translateY(0px) rotate(0deg);
        }
        25% {
          transform: scale(1.055) translateY(-2px) rotate(-1deg);
        }
        50% {
          transform: scale(1.04) translateY(-1px) rotate(0.4deg);
        }
        75% {
          transform: scale(1.06) translateY(-2.5px) rotate(1.1deg);
        }
        100% {
          transform: scale(1.03) translateY(0px) rotate(0deg);
        }
      }

      /* 모아 오리지널 전용 시연 모달 */
      .moa-original-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9998;
        background: rgba(7, 9, 15, 0.84);
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .moa-original-modal {
        width: 100%;
        max-width: 820px;
        background: #0f1422;
        border: 1px solid rgba(129, 140, 248, 0.32);
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
        color: #f8fafc;
      }
      .moa-original-modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }
      .moa-original-modal-close {
        width: 34px;
        height: 34px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(255, 255, 255, 0.06);
        color: #f8fafc;
        font-size: 16px;
        cursor: pointer;
        display: grid;
        place-items: center;
      }
      .moa-original-modal-close:hover {
        background: rgba(99, 102, 241, 0.35);
      }
      .moa-original-modal-stage {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        background-size: cover;
        background-position: center;
        display: flex;
        align-items: flex-end;
        padding: 20px;
        box-sizing: border-box;
      }
      .moa-original-modal-stage video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .moa-original-modal-caption {
        position: relative;
        z-index: 3;
        max-width: calc(100% - 210px);
        background: rgba(11, 15, 25, 0.82);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 12px;
        padding: 12px 16px;
        font-size: 14px;
        line-height: 1.5;
        color: #f1f5f9;
      }
      #moaPreviewModalPip {
        position: absolute;
        right: 18px;
        bottom: 18px;
        width: 180px;
        height: 140px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.24);
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
        z-index: 4;
        overflow: hidden;
      }
    `;
    document.head.appendChild(style);
  }

  /* 배지 텍스트에서 '실시간 ' 문구 자동 정리 */
  function stripRealtimeText(rootEl) {
    if (!rootEl) return;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.includes('실시간')) {
        node.nodeValue = node.nodeValue.replace(/실시간\s*/g, '');
      }
    }
  }

  /* YouTube 실제 영상 제목 & 유튜버(채널) 이름을 자동 동기화 */
  async function syncYoutubeOEmbedMetadata(onUpdated) {
    const contents = (window.MOA_DATA && Array.isArray(window.MOA_DATA.contents))
      ? window.MOA_DATA.contents
      : [];
    const ytItems = contents.filter((c) => c.youtubeId);
    if (!ytItems.length) return;

    await Promise.all(ytItems.map(async (item) => {
      try {
        const targetUrl = `https://www.youtube.com/watch?v=${item.youtubeId}`;
        const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`);
        if (!res.ok) return;
        const meta = await res.json();
        if (meta.title) item.title = meta.title;
        if (meta.author_name) item.channelName = meta.author_name;
      } catch (e) {}
    }));

    if (typeof onUpdated === 'function') onUpdated();
  }

  /* PNG 파일 미배치 시 자동 대체되는 백업 벡터 아바타 */
  function buildFallbackAvatarSVG(charKey, mood) {
    const c = AVATAR_META[charKey] || AVATAR_META.moa;
    const m = mood || 'smile';

    const mouthPath = m === 'emphasis'
      ? '<ellipse cx="100" cy="59.5" rx="4.4" ry="3.2" fill="#9f4a54"/>'
      : '<path d="M 94 58 Q 100 63.2 106 58" stroke="#b45362" stroke-width="2.1" stroke-linecap="round" fill="none"/>';

    const hairBackSvg = c.hairStyle === 'bob'
      ? `<path d="M 74 38 C 71 54 73 67 79 73 L 121 73 C 127 67 129 54 126 38 Z" fill="${c.hairBack}"/>`
      : '';

    return `
      <svg class="human-avatar-svg is-signing" viewBox="0 0 200 156" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        ${hairBackSvg}
        <path d="M 48 156 C 50 107 64 86 85 83 L 115 83 C 136 86 150 107 152 156 Z" fill="${c.outfit}"/>
        <path d="M 92 67 L 92 84 Q 100 90 108 84 L 108 67 Z" fill="${c.skin}"/>
        <path d="M 79 37 C 79 22 121 22 121 37 C 121 54 112 69 100 70 C 88 69 79 54 79 37 Z" fill="${c.skin}"/>
        <circle cx="88.5" cy="44" r="2.7" fill="#1e293b"/>
        <circle cx="111.5" cy="44" r="2.7" fill="#1e293b"/>
        ${mouthPath}
        <path d="M 77 43 C 75 22 88 17 100 17 C 112 17 125 22 123 43 C 120 30 112 27.5 103 30 C 95 32.5 86 29 77 43 Z" fill="${c.hair}"/>
        <g class="av-limb-left">
          <path d="M 65 130 L 65 104 C 65 97 77 97 77 104 L 77 130 Z" fill="${c.skin}"/>
        </g>
        <g class="av-limb-right">
          <path d="M 135 127 L 135 101 C 135 94 123 94 123 101 L 123 127 Z" fill="${c.skin}"/>
        </g>
      </svg>
    `;
  }

  function applyAvatarCharacterTheme(pipEl, charKey, mood) {
    if (!pipEl) return;
    injectAvatarMotionStyles();

    const key = AVATAR_META[charKey] ? charKey : 'moa';
    const meta = AVATAR_META[key];
    const currentMood = mood || 'smile';

    pipEl.classList.remove('char-moa', 'char-seoyeon', 'char-dohyun', 'char-nova');
    pipEl.classList.add(`char-${key}`);

    let fig = pipEl.querySelector('.avatar-figure') || pipEl.querySelector('.pip-avatar-viewport');
    if (!fig) {
      fig = document.createElement('div');
      fig.className = 'avatar-figure';
      pipEl.appendChild(fig);
    }

    const existingStage = fig.querySelector('.moa-photo-avatar-stage');
    if (existingStage && existingStage.dataset.char === key) {
      existingStage.classList.remove('mood-smile', 'mood-focus', 'mood-emphasis');
      existingStage.classList.add(`mood-${currentMood}`);
      return;
    }

    fig.innerHTML = `
      <div class="moa-photo-avatar-stage is-signing mood-${currentMood}" data-char="${key}">
        <img class="moa-photo-avatar-img" src="${meta.image}" alt="${meta.name} 수어 아바타" />
      </div>
    `;

    const imgEl = fig.querySelector('.moa-photo-avatar-img');
    if (imgEl) {
      imgEl.addEventListener('error', () => {
        fig.innerHTML = buildFallbackAvatarSVG(key, currentMood);
      }, { once: true });
    }
  }

  /* 유튜브 링크나 ID에서 순수 11자리 영상 ID 추출 */
  function extractYoutubeId(input) {
    if (!input) return '';
    const str = String(input).trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
    const match = str.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : '';
  }

  /* 모아 오리지널 콘텐츠인지 판별 */
  function isMoaOriginalItem(item) {
    if (!item) return false;
    return (
      item.platform === '모아' ||
      Boolean(item.isDemo && item.platform !== 'YouTube') ||
      (item.demoUrl && item.demoUrl.includes('player.html')) ||
      (item.officialUrl && item.officialUrl.includes('player.html'))
    );
  }

  /* 카드 클릭 시 이동할 최종 주소 계산 */
  function resolveItemHref(item) {
    if (!item) return '#';
    const ytId = extractYoutubeId(item.youtubeId || item.videoUrl || item.officialUrl);
    if (item.platform === 'YouTube' && ytId) {
      return `youtube.html?v=${encodeURIComponent(ytId)}`;
    }
    return item.officialUrl || '#';
  }

  /* player.html로 이동하지 않고 현재 화면에서 바로 여는 모아 오리지널 시연 모달 */
  function openMoaOriginalModal(item) {
    if (!item) return;
    injectAvatarMotionStyles();

    const existing = document.getElementById('moaOriginalModalBackdrop');
    if (existing) existing.remove();

    const prefs = getPrefs();
    const cleanSummary = (item.summary || '').replace(/실시간\s*/g, '');
    const cleanGenre = (item.genre || '').replace(/실시간\s*/g, '');

    const backdrop = document.createElement('div');
    backdrop.id = 'moaOriginalModalBackdrop';
    backdrop.className = 'moa-original-modal-backdrop';
    backdrop.innerHTML = `
      <div class="moa-original-modal" role="dialog" aria-modal="true" aria-label="${item.title}">
        <div class="moa-original-modal-header">
          <div>
            <div style="font-size:12px; font-weight:700; color:#818cf8; margin-bottom:2px;">${item.platform} · ${cleanGenre} · ${item.year || '2026'} (${item.duration || ''})</div>
            <h3 style="margin:0; font-size:18px; color:#ffffff;">${item.title}</h3>
          </div>
          <button type="button" class="moa-original-modal-close" aria-label="닫기">✕</button>
        </div>
        <div class="moa-original-modal-stage" style="background-image: linear-gradient(rgba(7,9,15,0.28), rgba(7,9,15,0.65)), url('${item.poster}');">
          ${item.videoUrl ? `<video src="${item.videoUrl}" autoplay loop muted playsinline></video>` : ''}
          <div class="moa-original-modal-caption">
            <div style="font-size:11px; font-weight:700; color:#a5b4fc; margin-bottom:4px;">KSL 수어 지원 · ${AVATAR_META[prefs.character]?.name || '모아'} 아바타 동기화 중</div>
            <div>${cleanSummary}</div>
          </div>
          <div id="moaPreviewModalPip" class="pip-widget"></div>
        </div>
      </div>
    `;

    const closeModal = () => backdrop.remove();
    backdrop.querySelector('.moa-original-modal-close')?.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    document.body.appendChild(backdrop);

    const modalPip = document.getElementById('moaPreviewModalPip');
    if (modalPip) {
      const bgAlpha = transparencyToAlpha(prefs.bgOpacity, 25);
      const avAlpha = transparencyToAlpha(prefs.opacity, 5);
      modalPip.style.setProperty('--pip-bg-alpha', String(bgAlpha));
      modalPip.style.setProperty('--pip-avatar-alpha', String(avAlpha));
      modalPip.style.setProperty('--sign-speed', String(Number(prefs.speed) || 1.0));
      applyAvatarCharacterTheme(modalPip, prefs.character, 'smile');
    }
  }

  /* 1. 메인 홈 (index.html) — Supabase DB contents + side ads 실시간 연동 */
  function initHome() {
    const grid = document.getElementById('catalogPageGrid');
    const heroBg = document.getElementById('heroBg');
    if (!grid && !heroBg) return;

    const prefs = getPrefs();
    const heroPip = document.querySelector('#ottHeroSection .pip-widget');
    if (heroPip) {
      const bgAlpha = transparencyToAlpha(prefs.bgOpacity, 25);
      const avAlpha = transparencyToAlpha(prefs.opacity, 5);
      heroPip.style.setProperty('--pip-bg-alpha', String(bgAlpha));
      heroPip.style.setProperty('--pip-avatar-alpha', String(avAlpha));
      heroPip.style.overflow = 'hidden';
      heroPip.style.padding = '0';
      applyAvatarCharacterTheme(heroPip, prefs.character, 'smile');
    }

    let allContents = (window.MOA_DATA && Array.isArray(window.MOA_DATA.contents))
      ? [...window.MOA_DATA.contents]
      : [];

    const heroPlatform = document.getElementById('heroPlatform');
    const heroGenre = document.getElementById('heroGenre');
    const heroTitle = document.getElementById('heroTitle');
    const heroDesc = document.getElementById('heroDesc');
    const heroWatchBtn = document.getElementById('heroWatchBtn');
    const heroDots = document.getElementById('heroDots');

    let slideIdx = 0;
    let slideTimer = null;

    function getHeroSlides() {
      return allContents.slice(0, 5);
    }

    function renderHero(idx) {
      const heroSlides = getHeroSlides();
      if (!heroSlides.length) return;
      const item = heroSlides[idx % heroSlides.length];
      if (heroBg) heroBg.style.backgroundImage = `url('${item.poster}')`;
      if (heroPlatform) heroPlatform.textContent = item.platform;
      if (heroGenre) heroGenre.textContent = `${item.genre} · ${item.year}`;
      if (heroTitle) heroTitle.textContent = item.title;
      if (heroDesc) {
        if (item.platform === 'YouTube' && item.channelName) {
          heroDesc.textContent = `유튜버: ${item.channelName}`;
        } else {
          heroDesc.textContent = (item.summary || '').replace(/실시간\s*/g, '');
        }
      }

      if (heroWatchBtn) {
        heroWatchBtn.textContent = '바로가기';
        if (isMoaOriginalItem(item)) {
          heroWatchBtn.href = '#';
          heroWatchBtn.removeAttribute('target');
          heroWatchBtn.removeAttribute('rel');
          heroWatchBtn.onclick = (e) => {
            e.preventDefault();
            openMoaOriginalModal(item);
          };
        } else {
          const targetHref = resolveItemHref(item);
          heroWatchBtn.href = targetHref;
          if (targetHref.startsWith('youtube.html')) {
            heroWatchBtn.removeAttribute('target');
            heroWatchBtn.removeAttribute('rel');
          } else {
            heroWatchBtn.target = '_blank';
            heroWatchBtn.rel = 'noopener noreferrer';
          }
          heroWatchBtn.onclick = null;
        }
      }

      if (heroDots) {
        heroDots.querySelectorAll('.hero-dot').forEach((dot, i) => {
          dot.classList.toggle('active', i === idx);
        });
      }
    }

    function rebuildHeroDots() {
      const heroSlides = getHeroSlides();
      if (heroDots && heroSlides.length) {
        heroDots.innerHTML = heroSlides
          .map((_, i) => `<button type="button" class="hero-dot ${i === 0 ? 'active' : ''}" aria-label="슬라이드 ${i + 1}"></button>`)
          .join('');
        heroDots.querySelectorAll('.hero-dot').forEach((dot, i) => {
          dot.addEventListener('click', () => {
            slideIdx = i;
            renderHero(slideIdx);
            restartSlider();
          });
        });
      }
    }

    function restartSlider() {
      if (slideTimer) clearInterval(slideTimer);
      const heroSlides = getHeroSlides();
      if (heroSlides.length > 1) {
        slideTimer = setInterval(() => {
          slideIdx = (slideIdx + 1) % heroSlides.length;
          renderHero(slideIdx);
        }, 4000);
      }
    }

    let currentPlatform = 'ALL';
    let currentQuery = '';
    const searchInput = document.getElementById('catalogSearchInput');
    const filterChips = document.querySelectorAll('.filter-chip[data-platform]');

    function renderGrid() {
      if (!grid) return;
      const q = currentQuery.trim().toLowerCase();
      const filtered = allContents.filter((item) => {
        const matchPlatform = currentPlatform === 'ALL' || item.platform === currentPlatform;
        const matchQuery = !q ||
          (item.title || '').toLowerCase().includes(q) ||
          (item.genre || '').toLowerCase().includes(q) ||
          (item.platform || '').toLowerCase().includes(q) ||
          (item.channelName && item.channelName.toLowerCase().includes(q));
        return matchPlatform && matchQuery;
      });

      if (!filtered.length) {
        grid.innerHTML = `
          <div style="grid-column: 1 / -1; text-align:center; padding:48px 20px; background:var(--bg-surface); border:1px solid var(--border-subtle); border-radius:var(--radius-md); color:var(--text-secondary);">
            조건에 일치하는 수어 지원 작품이 없습니다. 다른 필터나 검색어를 입력해 주세요.
          </div>`;
        return;
      }

      grid.innerHTML = filtered.map((item) => {
        const isMoaItem = isMoaOriginalItem(item);
        const targetHref = resolveItemHref(item);
        const linkAttrs = isMoaItem
          ? `href="#" data-moa-modal-id="${item.id}"`
          : (targetHref.startsWith('youtube.html')
              ? `href="${targetHref}"`
              : `href="${targetHref}" target="_blank" rel="noopener noreferrer"`);

        const cleanSummary = (item.summary || '').replace(/실시간\s*/g, '');
        const subInfoHtml = item.platform === 'YouTube'
          ? `<div style="font-size:13px; color:#cbd5e1; font-weight:600; margin:0; display:flex; align-items:center; gap:6px;">
               <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#ef4444;"></span>
               <span>${item.channelName || 'YouTube 크리에이터'}</span>
             </div>`
          : `<p style="margin-bottom:0;">${cleanSummary}</p>`;

        return `
          <a ${linkAttrs} class="poster-card" aria-label="${item.title} 시청하기" style="display:flex; flex-direction:column; text-decoration:none; color:inherit; cursor:pointer;">
            <div class="poster-media" style="background-image:url('${item.poster}');">
              <span class="ott-pill">${item.platform}</span>
              <span class="sign-pill">${item.isDemo ? 'PIP 시연작' : 'KSL 수어 지원'}</span>
            </div>
            <div class="poster-info">
              <div class="poster-meta">${item.genre} · ${item.year} (${item.duration})</div>
              <h3>${item.title}</h3>
              ${subInfoHtml}
            </div>
          </a>
        `;
      }).join('');

      grid.querySelectorAll('a[data-moa-modal-id]').forEach((cardEl) => {
        cardEl.addEventListener('click', (e) => {
          e.preventDefault();
          const targetId = cardEl.getAttribute('data-moa-modal-id');
          const targetItem = allContents.find((c) => String(c.id) === String(targetId));
          if (targetItem) openMoaOriginalModal(targetItem);
        });
      });
    }

    filterChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        filterChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentPlatform = chip.getAttribute('data-platform') || 'ALL';
        renderGrid();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        currentQuery = e.target.value || '';
        renderGrid();
      });
    }

    rebuildHeroDots();
    renderHero(0);
    restartSlider();
    renderGrid();

    /* Supabase ads 테이블에서 사이드 배너 로드 */
    fetchActiveAdsFromSupabase().then((ads) => {
      renderSideAdsFromDb(ads);
    });

    /* Supabase contents 테이블에서 데이터 불러오기 */
    async function loadFromSupabaseContents() {
      const sb = getSupabaseClient();
      if (!sb) return;

      try {
        const { data, error } = await sb
          .from('contents')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data) && data.length > 0) {
          const dbItems = data.map((row) => ({
            id: row.id,
            title: row.title,
            platform: row.platform || 'YouTube',
            genre: row.genre || '큐레이션',
            year: row.year || 2026,
            duration: row.duration || '',
            summary: row.summary || '',
            poster: row.poster || (row.youtube_id ? `https://img.youtube.com/vi/${row.youtube_id}/maxresdefault.jpg` : ''),
            officialUrl: row.official_url || '',
            videoUrl: row.video_url || '',
            youtubeId: row.youtube_id || '',
            channelName: row.channel_name || '',
            isDemo: Boolean(row.is_demo)
          }));

          allContents = [...dbItems, ...allContents];
          if (window.MOA_DATA) window.MOA_DATA.contents = allContents;
          slideIdx = 0;
          rebuildHeroDots();
          renderHero(0);
          restartSlider();
          renderGrid();
        }
      } catch (err) {
        console.warn('Supabase contents 로드 대기:', err);
      }
    }

    loadFromSupabaseContents().then(() => {
      syncYoutubeOEmbedMetadata(() => {
        renderHero(slideIdx);
        renderGrid();
      });
    });
  }

  /* 2-A. 아바타 설정 페이지 (player.html) */
  function initStandardPlayer() {
    const root = document.getElementById('playerPageRoot');
    if (!root) return;

    stripRealtimeText(root);
    unlockOpacitySliders();

    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('id')) || 1;
    const contents = (window.MOA_DATA && window.MOA_DATA.contents) || [];
    const item = contents.find((c) => c.id === id) || contents[0] || {
      title: '아바타 설정',
      platform: '모아',
      genre: 'MOA 오리지널 · 수어 시연',
      summary: '',
      poster: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1200&q=80'
    };

    const titleEl = document.getElementById('playerTitle');
    const metaEl = document.getElementById('playerMeta');
    const summaryEl = document.getElementById('playerSummary');
    const videoEl = document.getElementById('demoVideoEl');
    const screenBox = document.getElementById('demoPlayerScreen') || (videoEl ? videoEl.parentElement : null);
    const playPauseBtn = document.getElementById('videoPlayPauseBtn');
    const seekBar = document.getElementById('videoSeekBar');
    const timeText = document.getElementById('videoTimeText');
    const dialogueEl = document.getElementById('playerDialogue');
    const glossEl = document.getElementById('playerGloss');

    if (metaEl) metaEl.style.display = 'none';
    if (titleEl) titleEl.textContent = '아바타 설정';
    if (summaryEl) summaryEl.style.display = 'none';

    const prefs = getPrefs();
    prefs.enabled = true;

    let currentMood = 'smile';
    let suppressNextScreenClick = false;

    let pipBox = document.getElementById('liveDemoPip');
    if (!pipBox && screenBox) {
      pipBox = document.createElement('div');
      pipBox.id = 'liveDemoPip';
      pipBox.className = 'pip-widget';
      screenBox.appendChild(pipBox);
    }

    if (screenBox && getComputedStyle(screenBox).position === 'static') {
      screenBox.style.position = 'relative';
    }

    const pipToggle = document.getElementById('demoPipToggle');
    const charBtns = document.querySelectorAll('.char-btn[data-char]');
    const charActiveText = document.getElementById('demoCharActiveLabel');
    const scaleRange = document.getElementById('demoScaleRange');
    const scaleLabel = document.getElementById('demoScaleLabel');
    const opacityRange = document.getElementById('demoOpacityRange');
    const opacityLabel = document.getElementById('demoOpacityLabel');
    const bgOpacityRange = document.getElementById('demoBgOpacityRange');
    const bgOpacityLabel = document.getElementById('demoBgOpacityLabel');
    const speedRange = document.getElementById('demoSpeedRange');
    const speedLabel = document.getElementById('demoSpeedLabel');
    const saveBtn = document.getElementById('demoSavePrefsBtn');
    const saveStatus = document.getElementById('demoSaveStatus');

    function applyPipStyles(forceRebuildAvatar) {
      if (!pipBox) return;
      unlockOpacitySliders();
      pipBox.classList.toggle('is-hidden', !prefs.enabled);

      const screenW = screenBox ? screenBox.clientWidth : 760;
      const screenH = screenBox ? screenBox.clientHeight : 430;
      const isValidCustom =
        prefs.position === 'custom' &&
        typeof prefs.customX === 'number' &&
        typeof prefs.customY === 'number' &&
        prefs.customX >= 0 &&
        prefs.customY >= 0 &&
        prefs.customX <= Math.max(0, screenW - 120) &&
        prefs.customY <= Math.max(0, screenH - 100);

      if (isValidCustom) {
        pipBox.style.left = `${prefs.customX}px`;
        pipBox.style.top = `${prefs.customY}px`;
        pipBox.style.right = 'auto';
        pipBox.style.bottom = 'auto';
      } else if (prefs.position === 'top-left') {
        pipBox.style.left = '18px';
        pipBox.style.top = '18px';
        pipBox.style.right = 'auto';
        pipBox.style.bottom = 'auto';
      } else if (prefs.position === 'top-right') {
        pipBox.style.left = 'auto';
        pipBox.style.top = '18px';
        pipBox.style.right = '18px';
        pipBox.style.bottom = 'auto';
      } else if (prefs.position === 'bottom-left') {
        pipBox.style.left = '18px';
        pipBox.style.top = 'auto';
        pipBox.style.right = 'auto';
        pipBox.style.bottom = '64px';
      } else {
        pipBox.style.left = 'auto';
        pipBox.style.top = 'auto';
        pipBox.style.right = '18px';
        pipBox.style.bottom = '64px';
      }

      const bgAlpha = transparencyToAlpha(prefs.bgOpacity, 25);
      const avAlpha = transparencyToAlpha(prefs.opacity, 5);

      pipBox.style.transform = `scale(${prefs.scale / 100})`;
      pipBox.style.setProperty('--pip-avatar-alpha', String(avAlpha));
      pipBox.style.setProperty('--pip-bg-alpha', String(bgAlpha));
      pipBox.style.setProperty('--sign-speed', String(Number(prefs.speed) || 1.0));
      pipBox.classList.toggle('bg-transparent', bgAlpha <= 0.05);

      if (forceRebuildAvatar) {
        applyAvatarCharacterTheme(pipBox, prefs.character, currentMood);
      }

      const meta = AVATAR_META[prefs.character] || AVATAR_META.moa;
      if (charActiveText) charActiveText.textContent = `${meta.name} (${meta.tag})`;
      charBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-char') === prefs.character);
      });

      if (pipToggle) {
        pipToggle.textContent = prefs.enabled ? '아바타 ON' : '아바타 OFF';
      }
      if (scaleRange) scaleRange.value = String(prefs.scale);
      if (scaleLabel) scaleLabel.textContent = `${prefs.scale}%`;
      if (opacityRange) {
        opacityRange.min = '0';
        opacityRange.max = '100';
        opacityRange.value = String(prefs.opacity ?? 5);
      }
      if (opacityLabel) opacityLabel.textContent = `${prefs.opacity ?? 5}%`;
      if (bgOpacityRange) {
        bgOpacityRange.min = '0';
        bgOpacityRange.max = '100';
        bgOpacityRange.value = String(prefs.bgOpacity ?? 25);
      }
      if (bgOpacityLabel) bgOpacityLabel.textContent = `${prefs.bgOpacity ?? 25}%`;
      if (speedRange) speedRange.value = String(prefs.speed);
      if (speedLabel) speedLabel.textContent = `${Number(prefs.speed).toFixed(1)}x`;
      if (videoEl) {
        try { videoEl.playbackRate = Number(prefs.speed) || 1.0; } catch (e) {}
      }
    }

    if (pipBox && screenBox) {
      let dragging = false;
      let startClientX = 0;
      let startClientY = 0;
      let startLeft = 0;
      let startTop = 0;
      let movedDistance = 0;

      function beginDrag(clientX, clientY) {
        const screenRect = screenBox.getBoundingClientRect();
        const pipRect = pipBox.getBoundingClientRect();
        startClientX = clientX;
        startClientY = clientY;
        startLeft = pipRect.left - screenRect.left;
        startTop = pipRect.top - screenRect.top;
        movedDistance = 0;
        dragging = true;
      }

      function moveDrag(clientX, clientY) {
        if (!dragging) return;
        const dx = clientX - startClientX;
        const dy = clientY - startClientY;
        movedDistance = Math.hypot(dx, dy);

        const scaleFactor = (prefs.scale || 100) / 100;
        const renderedWidth = pipBox.offsetWidth * scaleFactor;
        const renderedHeight = pipBox.offsetHeight * scaleFactor;

        const maxLeft = Math.max(0, screenBox.clientWidth - renderedWidth);
        const maxTop = Math.max(0, screenBox.clientHeight - renderedHeight);

        prefs.position = 'custom';
        prefs.customX = Math.round(Math.min(Math.max(0, startLeft + dx), maxLeft));
        prefs.customY = Math.round(Math.min(Math.max(0, startTop + dy), maxTop));
        applyPipStyles(false);
      }

      function endDrag() {
        if (!dragging) return;
        dragging = false;
        if (movedDistance > 3) suppressNextScreenClick = true;
      }

      pipBox.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        beginDrag(e.clientX, e.clientY);
      });

      document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        e.preventDefault();
        moveDrag(e.clientX, e.clientY);
      });

      document.addEventListener('mouseup', endDrag);
      pipBox.addEventListener('click', (e) => e.stopPropagation());
    }

    pipToggle?.addEventListener('click', () => {
      prefs.enabled = !prefs.enabled;
      applyPipStyles(false);
    });
    charBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.character = btn.getAttribute('data-char') || 'moa';
        applyPipStyles(true);
      });
    });
    scaleRange?.addEventListener('input', (e) => { prefs.scale = Number(e.target.value); applyPipStyles(false); });
    opacityRange?.addEventListener('input', (e) => { prefs.opacity = Number(e.target.value); applyPipStyles(false); });
    bgOpacityRange?.addEventListener('input', (e) => { prefs.bgOpacity = Number(e.target.value); applyPipStyles(false); });
    speedRange?.addEventListener('input', (e) => { prefs.speed = Number(e.target.value); applyPipStyles(false); });
    saveBtn?.addEventListener('click', async () => {
      savePrefs(prefs);
      const synced = await syncProfileToSupabase({ pip_prefs: prefs });
      if (saveStatus) {
        saveStatus.textContent = synced
          ? '✓ 캐릭터 및 수어 PIP 위치·설정값이 Supabase DB에 저장되었습니다.'
          : `✓ 로컬 저장 완료 (DB: ${window.__lastSupabaseError || '대기'})`;
      }
    });

    applyPipStyles(true);

    function formatSec(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }

    const defaultTimeline = [
      { time: 0, dialogue: '“자막을 넘어, 표정과 손끝의 감정까지 하나의 화면으로 모아냅니다.”', gloss: '[수어] 자막 · 넘다 · 표정 · 손짓 · 감정 · 하나로 · 모으다' },
      { time: 2, dialogue: '“원하는 위치로 수어 창을 끌어다 놓고 배경 투명도를 자유롭게 조절하세요.”', gloss: '[수어] 원하다 · 위치 · 수어창 · 이동 · 투명도 · 자유 · 조절' }
    ];

    function setAvatarSigningState(isPlaying) {
      const stageEl = pipBox?.querySelector('.moa-photo-avatar-stage') || pipBox?.querySelector('.human-avatar-svg');
      if (stageEl) stageEl.classList.toggle('is-signing', Boolean(isPlaying));
    }

    function updateCueByTime(cur, dur) {
      if (seekBar) seekBar.value = String((cur / dur) * 100);
      if (timeText) timeText.textContent = `${formatSec(cur)} / ${formatSec(dur)}`;

      const timeline = item.timeline || defaultTimeline;
      let activeCue = timeline[0];
      let cueIndex = 0;
      for (let i = 0; i < timeline.length; i++) {
        if (cur >= timeline[i].time) {
          activeCue = timeline[i];
          cueIndex = i;
        }
      }

      const moods = ['smile', 'focus', 'emphasis', 'smile'];
      const nextMood = moods[cueIndex % moods.length];
      if (nextMood !== currentMood) {
        currentMood = nextMood;
        applyAvatarCharacterTheme(pipBox, prefs.character, currentMood);
      }

      if (activeCue) {
        if (dialogueEl) dialogueEl.textContent = activeCue.dialogue;
        if (glossEl) glossEl.textContent = activeCue.gloss;
      }
    }

    if (videoEl) {
      if (screenBox && item.poster) {
        screenBox.style.backgroundImage = `linear-gradient(rgba(7,9,15,0.35), rgba(7,9,15,0.55)), url('${item.poster}')`;
        screenBox.style.backgroundSize = 'cover';
        screenBox.style.backgroundPosition = 'center';
      }

      const fallbackUrls = [
        item.videoUrl,
        'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
        'https://www.w3schools.com/html/mov_bbb.mp4'
      ].filter(Boolean);

      let urlIdx = 0;
      let usingSimTimer = false;
      let simPlaying = true;
      let simTime = 0;
      const simDuration = 5;

      function startSimFallback() {
        if (usingSimTimer) return;
        usingSimTimer = true;
        videoEl.style.display = 'none';
        if (playPauseBtn) playPauseBtn.textContent = '❚❚ 일시정지';
        setAvatarSigningState(true);
        setInterval(() => {
          if (!simPlaying) return;
          simTime += 0.25 * (Number(prefs.speed) || 1.0);
          if (simTime >= simDuration) simTime = 0;
          updateCueByTime(simTime, simDuration);
        }, 250);
      }

      function tryLoadVideo(idx) {
        if (idx >= fallbackUrls.length) {
          startSimFallback();
          return;
        }
        videoEl.src = fallbackUrls[idx];
        videoEl.load();
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.then(() => {
            if (playPauseBtn) playPauseBtn.textContent = '❚❚ 일시정지';
            setAvatarSigningState(true);
          }).catch(() => {
            if (playPauseBtn) playPauseBtn.textContent = '▶ 재생';
          });
        }
      }

      videoEl.addEventListener('error', () => {
        urlIdx += 1;
        tryLoadVideo(urlIdx);
      });

      tryLoadVideo(0);

      const togglePlay = (e) => {
        if (suppressNextScreenClick) {
          suppressNextScreenClick = false;
          return;
        }
        if (e && pipBox && pipBox.contains(e.target)) return;

        if (usingSimTimer) {
          simPlaying = !simPlaying;
          if (playPauseBtn) playPauseBtn.textContent = simPlaying ? '❚❚ 일시정지' : '▶ 재생';
          setAvatarSigningState(simPlaying);
          return;
        }
        if (videoEl.paused) {
          videoEl.play().then(() => {
            if (playPauseBtn) playPauseBtn.textContent = '❚❚ 일시정지';
            setAvatarSigningState(true);
          }).catch(startSimFallback);
        } else {
          videoEl.pause();
          if (playPauseBtn) playPauseBtn.textContent = '▶ 재생';
          setAvatarSigningState(false);
        }
      };

      screenBox?.addEventListener('click', togglePlay);
      playPauseBtn?.addEventListener('click', togglePlay);

      videoEl.addEventListener('timeupdate', () => {
        if (usingSimTimer) return;
        const cur = videoEl.currentTime || 0;
        const dur = (videoEl.duration && isFinite(videoEl.duration)) ? videoEl.duration : 5;
        updateCueByTime(cur, dur);
      });

      seekBar?.addEventListener('input', (e) => {
        const pct = Number(e.target.value) / 100;
        if (usingSimTimer) {
          simTime = pct * simDuration;
          updateCueByTime(simTime, simDuration);
          return;
        }
        const dur = (videoEl.duration && isFinite(videoEl.duration)) ? videoEl.duration : 5;
        videoEl.currentTime = pct * dur;
      });
    }
  }

  /* 2-B. YouTube 와이드 PIP 플레이어 (youtube.html) */
  function initYoutubePlayer() {
    const stage = document.getElementById('ottStage');
    const pipBox = document.getElementById('pipWidget');
    const popover = document.getElementById('pipPopover');
    if (!stage || !pipBox) return;

    stripRealtimeText(stage);
    unlockOpacitySliders();

    /* 좌측 하단 자막 박스 완전 제거 */
    const captionMainEl = document.getElementById('kslCaptionMain');
    if (captionMainEl) {
      const captionBox = captionMainEl.closest('.ksl-caption-box, .caption-overlay, .ksl-subtitle-box') || captionMainEl.parentElement;
      if (captionBox && captionBox !== stage) {
        captionBox.style.display = 'none';
      }
    }

    if (popover && popover.parentElement !== pipBox) {
      pipBox.appendChild(popover);
    }

    syncYoutubeOEmbedMetadata(() => {
      const contents = (window.MOA_DATA && Array.isArray(window.MOA_DATA.contents)) ? window.MOA_DATA.contents : [];
      const ytItem = contents.find((c) => c.youtubeId === ACTIVE_YOUTUBE_ID);
      const headingEl = document.querySelector('#youtubePlayerRoot h1');
      const subEl = document.querySelector('#youtubePlayerRoot p');
      if (ytItem && headingEl) headingEl.textContent = ytItem.title;
      if (ytItem && subEl && ytItem.channelName) {
        subEl.textContent = `유튜버: ${ytItem.channelName} · PIP 창에 마우스를 올려 세부 설정을 조정하거나 우측 하단 버튼으로 전체화면을 켜세요.`;
      }
    });

    const prefs = getPrefs();
    let currentMood = 'smile';
    let ytPlayer = null;
    let cueTimer = null;

    function getPipBounds() {
      const stageRect = stage.getBoundingClientRect();
      const scaleRatio = (prefs.scale || 100) / 100;
      const baseW = pipBox.offsetWidth || 220;
      const baseH = pipBox.offsetHeight || 168;
      const scaledW = baseW * scaleRatio;
      const scaledH = baseH * scaleRatio;

      const minCssLeft = scaledW - baseW;
      const maxCssLeft = Math.max(minCssLeft, stageRect.width - baseW);
      const minCssTop = 0;
      const maxCssTop = Math.max(0, stageRect.height - scaledH);

      return { stageRect, baseW, baseH, scaledW, scaledH, minCssLeft, maxCssLeft, minCssTop, maxCssTop };
    }

    function updateNormalizedPosition(cssLeft, cssTop) {
      const { minCssLeft, maxCssLeft, minCssTop, maxCssTop } = getPipBounds();
      const spanX = maxCssLeft - minCssLeft;
      const spanY = maxCssTop - minCssTop;

      prefs.relX = spanX > 0 ? Math.min(1, Math.max(0, (cssLeft - minCssLeft) / spanX)) : 1;
      prefs.relY = spanY > 0 ? Math.min(1, Math.max(0, (cssTop - minCssTop) / spanY)) : 1;
      prefs.customX = Math.round(cssLeft);
      prefs.customY = Math.round(cssTop);
    }

    function updatePopoverSide() {
      const stageRect = stage.getBoundingClientRect();
      const pipRect = pipBox.getBoundingClientRect();
      const spaceRight = stageRect.right - pipRect.right;
      pipBox.classList.toggle('popover-flip-left', Boolean(prefs.locked) && spaceRight < 276);
    }

    function applyPipStyles(forceRebuildAvatar) {
      unlockOpacitySliders();
      const rootEl = document.documentElement;
      const scaleRatio = (prefs.scale || 100) / 100;
      const bgAlpha = transparencyToAlpha(prefs.bgOpacity, 25);
      const avAlpha = transparencyToAlpha(prefs.opacity, 5);

      rootEl.style.setProperty('--pip-scale', scaleRatio.toFixed(2));
      rootEl.style.setProperty('--pip-avatar-opacity', avAlpha.toFixed(2));
      rootEl.style.setProperty('--pip-bg-opacity', bgAlpha.toFixed(2));

      pipBox.style.setProperty('--pip-scale', String(scaleRatio));
      pipBox.style.setProperty('--pip-avatar-alpha', String(avAlpha));
      pipBox.style.setProperty('--pip-bg-alpha', String(bgAlpha));
      pipBox.style.setProperty('--sign-speed', String(Number(prefs.speed) || 1.0));
      pipBox.style.overflow = 'visible';
      pipBox.classList.toggle('is-hidden', !prefs.enabled);
      pipBox.classList.toggle('bg-transparent', bgAlpha <= 0.05);

      const { baseW, baseH, scaledW, scaledH, minCssLeft, maxCssLeft, minCssTop, maxCssTop } = getPipBounds();

      if (prefs.position === 'custom') {
        let targetLeft;
        let targetTop;

        if (typeof prefs.relX === 'number' && typeof prefs.relY === 'number') {
          targetLeft = minCssLeft + (maxCssLeft - minCssLeft) * prefs.relX;
          targetTop = minCssTop + (maxCssTop - minCssTop) * prefs.relY;
        } else if (typeof prefs.customX === 'number' && typeof prefs.customY === 'number') {
          targetLeft = prefs.customX;
          targetTop = prefs.customY;
        }

        if (typeof targetLeft === 'number' && typeof targetTop === 'number') {
          const clampedLeft = Math.round(Math.min(Math.max(minCssLeft, targetLeft), maxCssLeft));
          const clampedTop = Math.round(Math.min(Math.max(minCssTop, targetTop), maxCssTop));
          pipBox.style.right = 'auto';
          pipBox.style.bottom = 'auto';
          pipBox.style.left = `${clampedLeft}px`;
          pipBox.style.top = `${clampedTop}px`;
          updateNormalizedPosition(clampedLeft, clampedTop);
        }
      } else if (prefs.position === 'top-left') {
        const leftPx = Math.round(20 + Math.max(0, scaledW - baseW));
        pipBox.style.left = `${leftPx}px`;
        pipBox.style.top = '20px';
        pipBox.style.right = 'auto';
        pipBox.style.bottom = 'auto';
      } else if (prefs.position === 'top-right') {
        pipBox.style.left = 'auto';
        pipBox.style.top = '20px';
        pipBox.style.right = '20px';
        pipBox.style.bottom = 'auto';
      } else if (prefs.position === 'bottom-left') {
        const leftPx = Math.round(20 + Math.max(0, scaledW - baseW));
        const bottomPx = Math.round(56 + Math.max(0, scaledH - baseH));
        pipBox.style.left = `${leftPx}px`;
        pipBox.style.top = 'auto';
        pipBox.style.right = 'auto';
        pipBox.style.bottom = `${bottomPx}px`;
      } else {
        const bottomPx = Math.round(56 + Math.max(0, scaledH - baseH));
        pipBox.style.left = 'auto';
        pipBox.style.top = 'auto';
        pipBox.style.right = '20px';
        pipBox.style.bottom = `${bottomPx}px`;
      }

      if (forceRebuildAvatar) {
        applyAvatarCharacterTheme(pipBox, prefs.character, currentMood);
      }

      const scaleInput = document.getElementById('rangeScale');
      const avatarOpInput = document.getElementById('rangeAvatarOpacity');
      const bgOpInput = document.getElementById('rangeBgOpacity');
      const speedInput = document.getElementById('rangeSpeed');
      const lockInput = document.getElementById('chkLockPosition');
      const btnTogglePip = document.getElementById('btnTogglePip');

      if (scaleInput) {
        scaleInput.value = String(prefs.scale);
        document.getElementById('valScale').textContent = `${prefs.scale}%`;
      }
      if (avatarOpInput) {
        avatarOpInput.min = '0';
        avatarOpInput.max = '100';
        avatarOpInput.value = String(prefs.opacity);
        document.getElementById('valAvatarOpacity').textContent = `${prefs.opacity}%`;
      }
      if (bgOpInput) {
        bgOpInput.min = '0';
        bgOpInput.max = '100';
        bgOpInput.value = String(prefs.bgOpacity);
        document.getElementById('valBgOpacity').textContent = `${prefs.bgOpacity}%`;
      }
      if (speedInput) {
        speedInput.value = String(prefs.speed);
        document.getElementById('valSpeed').textContent = `${Number(prefs.speed).toFixed(1)}x`;
      }
      if (lockInput) {
        lockInput.checked = Boolean(prefs.locked);
      }
      if (btnTogglePip) {
        btnTogglePip.textContent = prefs.enabled ? '수어 PIP ON' : '수어 PIP OFF';
      }

      document.querySelectorAll('.char-pill[data-char]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.char === prefs.character);
      });

      if (ytPlayer && typeof ytPlayer.setPlaybackRate === 'function') {
        try { ytPlayer.setPlaybackRate(Number(prefs.speed) || 1.0); } catch (e) {}
      }

      updatePopoverSide();
    }

    if (document.getElementById('ytPlayer')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);

      window.onYouTubeIframeAPIReady = () => {
        ytPlayer = new YT.Player('ytPlayer', {
          videoId: ACTIVE_YOUTUBE_ID,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            fs: 0
          },
          events: {
            onStateChange: (event) => {
              const stageEl = pipBox.querySelector('.moa-photo-avatar-stage') || pipBox.querySelector('.human-avatar-svg');
              if (event.data === YT.PlayerState.PLAYING) {
                if (stageEl) stageEl.classList.add('is-signing');
                startCueSync();
              } else {
                if (stageEl) stageEl.classList.remove('is-signing');
                stopCueSync();
              }
            }
          }
        });
      };
    }

    const btnFullscreen = document.getElementById('btnStageFullscreen');
    const fsSymbolIcon = document.getElementById('fsSymbolIcon');
    function handleStageViewportChange() {
      if (btnFullscreen && fsSymbolIcon) {
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        btnFullscreen.setAttribute('aria-label', isFs ? '전체화면 종료' : '전체화면 전환');
        fsSymbolIcon.innerHTML = isFs
          ? '<polyline points="4 10 10 10 10 4"></polyline><line x1="10" y1="10" x2="3" y2="3"></line><polyline points="20 14 14 14 14 20"></polyline><line x1="14" y1="14" x2="21" y2="21"></line>'
          : '<polyline points="10 4 4 4 4 10"></polyline><line x1="4" y1="4" x2="10" y2="10"></line><polyline points="14 20 20 20 20 14"></polyline><line x1="20" y1="20" x2="14" y2="14"></line>';
      }
      requestAnimationFrame(() => applyPipStyles(false));
      setTimeout(() => applyPipStyles(false), 120);
    }

    btnFullscreen?.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
          if (stage.requestFullscreen) {
            await stage.requestFullscreen();
          } else if (stage.webkitRequestFullscreen) {
            stage.webkitRequestFullscreen();
          }
        } else {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
          }
        }
      } catch (err) {}
    });

    document.addEventListener('fullscreenchange', handleStageViewportChange);
    document.addEventListener('webkitfullscreenchange', handleStageViewportChange);
    window.addEventListener('resize', handleStageViewportChange);

    if (typeof ResizeObserver === 'function') {
      const stageResizeObserver = new ResizeObserver(() => {
        applyPipStyles(false);
      });
      stageResizeObserver.observe(stage);
    }

    function startCueSync() {
      stopCueSync();
      cueTimer = setInterval(() => {
        if (!ytPlayer || typeof ytPlayer.getCurrentTime !== 'function') return;
        const now = ytPlayer.getCurrentTime();
        const cueIdx = Math.floor(now / 15);
        const moods = ['smile', 'focus', 'emphasis'];
        const nextMood = moods[cueIdx % moods.length];
        if (nextMood !== currentMood) {
          currentMood = nextMood;
          applyAvatarCharacterTheme(pipBox, prefs.character, currentMood);
        }
      }, 600);
    }

    function stopCueSync() {
      if (cueTimer) {
        clearInterval(cueTimer);
        cueTimer = null;
      }
    }

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let originCssLeft = 0;
    let originCssTop = 0;

    pipBox.addEventListener('pointerdown', (e) => {
      if (prefs.locked) return;
      if (e.target.closest('.pip-hover-toolbar') || e.target.closest('.pip-popover')) return;

      dragging = true;
      pipBox.setPointerCapture(e.pointerId);

      const stageRect = stage.getBoundingClientRect();
      const pipRect = pipBox.getBoundingClientRect();
      originCssLeft = (pipRect.right - stageRect.left) - pipBox.offsetWidth;
      originCssTop = pipRect.top - stageRect.top;
      startX = e.clientX;
      startY = e.clientY;
    });

    pipBox.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const { minCssLeft, maxCssLeft, minCssTop, maxCssTop } = getPipBounds();

      const nextLeft = Math.round(Math.min(Math.max(minCssLeft, originCssLeft + (e.clientX - startX)), maxCssLeft));
      const nextTop = Math.round(Math.min(Math.max(minCssTop, originCssTop + (e.clientY - startY)), maxCssTop));

      prefs.position = 'custom';
      updateNormalizedPosition(nextLeft, nextTop);
      applyPipStyles(false);
    });

    pipBox.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      pipBox.releasePointerCapture(e.pointerId);
      savePrefs(prefs);
    });

    const btnMenu = document.getElementById('btnPipMenu');
    const btnClosePopover = document.getElementById('btnClosePopover');
    const btnPipClose = document.getElementById('btnPipClose');
    const btnTogglePip = document.getElementById('btnTogglePip');

    btnMenu?.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockOpacitySliders();
      const isOpen = popover.classList.toggle('is-open');
      pipBox.classList.toggle('menu-open', isOpen);
      popover.setAttribute('aria-hidden', String(!isOpen));

      if (isOpen && !prefs.locked) {
        const stageRect = stage.getBoundingClientRect();
        const pipRect = pipBox.getBoundingClientRect();
        const spaceRight = stageRect.right - pipRect.right;
        const neededRight = 276;

        if (spaceRight < neededRight) {
          const shiftLeft = neededRight - spaceRight;
          const currentCssLeft = (pipRect.right - stageRect.left) - pipBox.offsetWidth;
          const { minCssLeft } = getPipBounds();
          const nextLeft = Math.round(Math.max(minCssLeft, currentCssLeft - shiftLeft));
          const nextTop = Math.round(pipRect.top - stageRect.top);

          prefs.position = 'custom';
          updateNormalizedPosition(nextLeft, nextTop);
          applyPipStyles(false);
        }
      }
      updatePopoverSide();
    });

    btnClosePopover?.addEventListener('click', () => {
      popover.classList.remove('is-open');
      pipBox.classList.remove('menu-open');
      popover.setAttribute('aria-hidden', 'true');
    });

    btnPipClose?.addEventListener('click', () => {
      prefs.enabled = false;
      popover.classList.remove('is-open');
      pipBox.classList.remove('menu-open');
      savePrefs(prefs);
      applyPipStyles(false);
    });

    btnTogglePip?.addEventListener('click', () => {
      prefs.enabled = !prefs.enabled;
      if (!prefs.enabled) {
        popover.classList.remove('is-open');
        pipBox.classList.remove('menu-open');
      }
      savePrefs(prefs);
      applyPipStyles(false);
    });

    document.querySelectorAll('.char-pill[data-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.character = btn.dataset.char || 'moa';
        applyPipStyles(true);
        savePrefs(prefs);
      });
    });

    document.getElementById('rangeScale')?.addEventListener('input', (e) => {
      prefs.scale = Number(e.target.value);
      applyPipStyles(false);
    });

    document.getElementById('rangeAvatarOpacity')?.addEventListener('input', (e) => {
      prefs.opacity = Number(e.target.value);
      applyPipStyles(false);
    });

    document.getElementById('rangeBgOpacity')?.addEventListener('input', (e) => {
      prefs.bgOpacity = Number(e.target.value);
      applyPipStyles(false);
    });

    document.getElementById('rangeSpeed')?.addEventListener('input', (e) => {
      prefs.speed = Number(e.target.value);
      applyPipStyles(false);
    });

    document.getElementById('chkLockPosition')?.addEventListener('change', (e) => {
      prefs.locked = e.target.checked;
      updatePopoverSide();
      savePrefs(prefs);
    });

    document.getElementById('btnSavePipPrefs')?.addEventListener('click', async () => {
      savePrefs(prefs);
      const synced = await syncProfileToSupabase({ pip_prefs: prefs });
      const btn = document.getElementById('btnSavePipPrefs');
      btn.textContent = synced ? 'DB 저장 완료 ✓' : '로컬 저장 완료 ✓';
      setTimeout(() => {
        btn.textContent = '현재 설정 저장';
      }, 1400);
    });

    applyPipStyles(true);
  }

  /* 3. 멤버십 & 결제 페이지 (pricing.html + checkout.html) */
  function initPricing() {
    const root = document.getElementById('pricingPageRoot');
    if (!root) return;

    const btn = document.getElementById('subscribePassBtn');
    const msg = document.getElementById('pricingStatusMsg');
    const cancelBtn = document.getElementById('cancelPassBtn');

    function sync() {
      const active = isSubscribed();
      if (active) {
        if (btn) {
          btn.textContent = '✓ 현재 MoA Pass 이용 중';
          btn.href = 'index.html';
        }
        if (msg) msg.textContent = '팝업 광고 차단 및 4종 수어 아바타 커스텀 혜택이 활성화되어 있습니다.';
        if (cancelBtn) cancelBtn.style.display = 'inline-block';
      } else {
        if (btn) {
          btn.textContent = 'MoA Pass 결제하기 (월 3,990원)';
          btn.href = '#';
        }
        if (msg) msg.textContent = '';
        if (cancelBtn) cancelBtn.style.display = 'none';
      }
    }

    btn?.addEventListener('click', async (e) => {
      if (isSubscribed()) return;
      e.preventDefault();

      btn.textContent = '구독 처리 중...';
      localStorage.setItem(SUB_KEY, 'true');
      applyMembershipAdState();

      const synced = await syncProfileToSupabase({ is_subscribed: true });
      sync();

      if (msg) {
        msg.textContent = synced
          ? '✓ MoA Pass 구독이 완료되었습니다! (계정 DB 동기화 완료)'
          : '✓ MoA Pass 구독이 활성화되었습니다.';
      }
    });

    cancelBtn?.addEventListener('click', async () => {
      localStorage.setItem(SUB_KEY, 'false');
      applyMembershipAdState();
      await syncProfileToSupabase({ is_subscribed: false });
      sync();
    });

    sync();
  }

  function initCheckout() {
    const root = document.getElementById('checkoutPageRoot');
    if (!root) return;

    const methodBtns = document.querySelectorAll('.pay-method-btn[data-method]');
    const methodLabel = document.getElementById('selectedPayMethodLabel');
    const completeBtn = document.getElementById('btnCompleteCheckout');
    const formWrap = document.getElementById('checkoutFormWrap');
    const completeBox = document.getElementById('checkoutCompleteBox');

    methodBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        methodBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (methodLabel) methodLabel.textContent = btn.dataset.method || '신용/체크카드';
      });
    });

    completeBtn?.addEventListener('click', async () => {
      const agree = document.getElementById('chkAgreeTerms');
      if (agree && !agree.checked) {
        alert('정기결제 이용약관에 동의해 주세요.');
        return;
      }
      localStorage.setItem(SUB_KEY, 'true');
      await syncProfileToSupabase({ is_subscribed: true });
      if (formWrap) formWrap.style.display = 'none';
      if (completeBox) completeBox.style.display = 'block';
    });
  }

  /* 4. 커뮤니티 (community.html) — Supabase posts 표 실시간 연동 */
  function initCommunity() {
    const root = document.getElementById('communityPageRoot');
    if (!root) return;

    const listEl = document.getElementById('communityPostList');
    const formEl = document.getElementById('communityPostForm');
    const filterBtns = document.querySelectorAll('.comm-filter[data-cat]');
    let activeCat = 'ALL';
    let editingPostId = null;
    let currentAuthUserId = null;

    function loadMyPostIds() {
      try {
        const arr = JSON.parse(localStorage.getItem(MY_POST_IDS_KEY) || '[]');
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
      } catch (e) {
        return new Set();
      }
    }

    function saveMyPostIds(idSet) {
      try {
        localStorage.setItem(MY_POST_IDS_KEY, JSON.stringify(Array.from(idSet)));
      } catch (e) {}
    }

    const myPostIds = loadMyPostIds();

    function loadLocalPosts() {
      try {
        const saved = JSON.parse(localStorage.getItem(POSTS_KEY) || 'null');
        if (Array.isArray(saved) && saved.length) return saved;
      } catch (e) {}
      return (window.MOA_DATA && window.MOA_DATA.defaultPosts)
        ? window.MOA_DATA.defaultPosts.map((p) => Object.assign({ dislikes: 0, isMine: false, fromDb: false }, p))
        : [];
    }

    function loadVotes() {
      try {
        return JSON.parse(localStorage.getItem(VOTES_KEY) || '{}') || {};
      } catch (e) {
        return {};
      }
    }

    let posts = loadLocalPosts();
    let userVotes = loadVotes();

    function savePosts() {
      try { localStorage.setItem(POSTS_KEY, JSON.stringify(posts)); } catch (e) {}
    }

    function saveVotes() {
      try { localStorage.setItem(VOTES_KEY, JSON.stringify(userVotes)); } catch (e) {}
    }

    function formatPostDate(raw) {
      if (!raw) return '방금 전';
      const d = new Date(raw);
      if (isNaN(d.getTime())) return String(raw);
      return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function renderPosts() {
      if (!listEl) return;
      const filtered = posts.filter((p) => activeCat === 'ALL' || p.category === activeCat);

      if (!filtered.length) {
        listEl.innerHTML = `<div class="post-card" style="text-align:center; color:#94a3b8; padding:40px;">등록된 게시글이 없습니다.</div>`;
        return;
      }

      listEl.innerHTML = filtered.map((p) => {
        const myVote = userVotes[p.id] || null;
        const likeActive = myVote === 'like' ? 'active-like' : '';
        const dislikeActive = myVote === 'dislike' ? 'active-dislike' : '';
        const isOwner = Boolean(
          p.isMine ||
          myPostIds.has(String(p.id)) ||
          (currentAuthUserId && p.userId && p.userId === currentAuthUserId)
        );

        if (editingPostId === p.id) {
          return `
            <article class="post-card">
              <div style="font-size:13px; font-weight:700; color:#818cf8; margin-bottom:10px;">내 게시글 수정</div>
              <select id="editCat_${p.id}" class="comm-input">
                <option value="작품 추천 & 후기" ${p.category === '작품 추천 & 후기' ? 'selected' : ''}>작품 추천 & 후기</option>
                <option value="수어 표현 질문" ${p.category === '수어 표현 질문' ? 'selected' : ''}>수어 표현 질문</option>
                <option value="함께 수어 공부" ${p.category === '함께 수어 공부' ? 'selected' : ''}>함께 수어 공부</option>
              </select>
              <input type="text" id="editTitle_${p.id}" class="comm-input" value="${escapeHtml(p.title)}" />
              <textarea id="editBody_${p.id}" class="comm-input" rows="4">${escapeHtml(p.body)}</textarea>
              <div style="display:flex; gap:8px; justify-content:flex-end;">
                <button type="button" class="btn btn-secondary btn-sm" data-cancel-edit="${p.id}">취소</button>
                <button type="button" class="btn btn-primary btn-sm" data-save-edit="${p.id}">수정 완료</button>
              </div>
            </article>
          `;
        }

        const ownerControls = isOwner
          ? `<div class="owner-actions">
               <button type="button" class="owner-btn" data-edit-id="${p.id}">수정</button>
               <button type="button" class="owner-btn delete" data-delete-id="${p.id}">삭제</button>
             </div>`
          : '';

        return `
          <article class="post-card">
            <div class="post-header">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="post-badge">${escapeHtml(p.category)}</span>
                ${isOwner ? '<span class="mine-badge">내 글</span>' : ''}
              </div>
              <div style="display:flex; align-items:center; gap:10px;">
                <span style="font-size:12px; color:#94a3b8;">${escapeHtml(p.createdAt || '방금 전')}</span>
                ${ownerControls}
              </div>
            </div>
            <h3 class="post-title">${escapeHtml(p.title)}</h3>
            <p class="post-body">${escapeHtml(p.body)}</p>
            <div class="post-footer">
              <span>작성자: ${escapeHtml(p.author)}</span>
              <div class="vote-group">
                <button type="button" class="vote-btn ${likeActive}" data-vote="like" data-post-id="${p.id}">
                  👍 추천 ${p.likes || 0}
                </button>
                <button type="button" class="vote-btn ${dislikeActive}" data-vote="dislike" data-post-id="${p.id}">
                  👎 비추천 ${p.dislikes || 0}
                </button>
              </div>
            </div>
          </article>
        `;
      }).join('');

      listEl.querySelectorAll('.vote-btn[data-post-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const pid = Number(btn.getAttribute('data-post-id'));
          const voteType = btn.getAttribute('data-vote');
          const target = posts.find((item) => Number(item.id) === pid);
          if (!target) return;

          target.likes = target.likes || 0;
          target.dislikes = target.dislikes || 0;
          const prev = userVotes[pid] || null;

          if (prev === voteType) {
            if (voteType === 'like') target.likes = Math.max(0, target.likes - 1);
            if (voteType === 'dislike') target.dislikes = Math.max(0, target.dislikes - 1);
            delete userVotes[pid];
          } else {
            if (prev === 'like') target.likes = Math.max(0, target.likes - 1);
            if (prev === 'dislike') target.dislikes = Math.max(0, target.dislikes - 1);

            if (voteType === 'like') target.likes += 1;
            if (voteType === 'dislike') target.dislikes += 1;
            userVotes[pid] = voteType;
          }

          savePosts();
          saveVotes();
          renderPosts();

          const sb = getSupabaseClient();
          if (sb && target.fromDb) {
            try {
              await sb.from('posts').update({ likes: target.likes, dislikes: target.dislikes }).eq('id', pid);
            } catch (e) {}
          }
        });
      });

      listEl.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingPostId = Number(btn.getAttribute('data-edit-id'));
          renderPosts();
        });
      });

      listEl.querySelectorAll('[data-cancel-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingPostId = null;
          renderPosts();
        });
      });

      listEl.querySelectorAll('[data-save-edit]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const pid = Number(btn.getAttribute('data-save-edit'));
          const target = posts.find((item) => Number(item.id) === pid);
          if (!target) return;

          const newCat = document.getElementById(`editCat_${pid}`)?.value || target.category;
          const newTitle = document.getElementById(`editTitle_${pid}`)?.value.trim();
          const newBody = document.getElementById(`editBody_${pid}`)?.value.trim();
          if (!newTitle || !newBody) return;

          target.category = newCat;
          target.title = newTitle;
          target.body = newBody;
          editingPostId = null;
          savePosts();
          renderPosts();

          const sb = getSupabaseClient();
          if (sb && target.fromDb) {
            try {
              await sb.from('posts').update({ category: newCat, title: newTitle, body: newBody }).eq('id', pid);
            } catch (e) {}
          }
        });
      });

      listEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const pid = Number(btn.getAttribute('data-delete-id'));
          const target = posts.find((item) => Number(item.id) === pid);
          posts = posts.filter((item) => Number(item.id) !== pid);
          delete userVotes[pid];
          myPostIds.delete(String(pid));
          saveMyPostIds(myPostIds);
          savePosts();
          saveVotes();
          renderPosts();

          const sb = getSupabaseClient();
          if (sb && target && target.fromDb) {
            try {
              await sb.from('posts').delete().eq('id', pid);
            } catch (e) {}
          }
        });
      });
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeCat = btn.getAttribute('data-cat') || 'ALL';
        renderPosts();
      });
    });

    if (formEl) {
      formEl.addEventListener('submit', async (e) => {
        e.preventDefault();
        const cat = document.getElementById('postCategory').value;
        const author = document.getElementById('postAuthor').value.trim() || '김태하';
        const title = document.getElementById('postTitle').value.trim();
        const body = document.getElementById('postBody').value.trim();
        if (!title || !body) return;

        const sb = getSupabaseClient();
        let insertedRow = null;
        let dbInsertError = null;

        if (sb) {
          const basePayload = {
            user_id: currentAuthUserId || null,
            category: cat,
            author,
            title,
            body
          };

          let res = await sb
            .from('posts')
            .insert([Object.assign({}, basePayload, { likes: 0, dislikes: 0 })])
            .select()
            .single();

          if (res.error) {
            res = await sb.from('posts').insert([basePayload]).select().single();
          }

          if (!res.error && res.data) {
            insertedRow = res.data;
          } else if (res.error) {
            dbInsertError = `${res.error.message} (${res.error.code || 'POST_INSERT_ERR'})`;
            console.error('Supabase posts 저장 오류:', res.error);
          }
        } else {
          dbInsertError = 'Supabase 연결 객체(moaSupabase) 없음';
        }

        let statusBanner = document.getElementById('communityDbStatusMsg');
        if (!statusBanner) {
          statusBanner = document.createElement('div');
          statusBanner.id = 'communityDbStatusMsg';
          statusBanner.style.cssText = 'margin-top:10px; font-size:12.5px; color:#a5b4fc;';
          formEl.appendChild(statusBanner);
        }
        statusBanner.textContent = insertedRow
          ? '✓ 게시글이 Supabase DB에 저장되었습니다.'
          : `⚠ DB 저장 실패: ${dbInsertError}`;

        const newPost = insertedRow
          ? {
              id: insertedRow.id,
              userId: insertedRow.user_id || null,
              category: insertedRow.category || cat,
              author: insertedRow.author || author,
              title: insertedRow.title || title,
              body: insertedRow.body || body,
              likes: insertedRow.likes || 0,
              dislikes: insertedRow.dislikes || 0,
              isMine: true,
              fromDb: true,
              createdAt: formatPostDate(insertedRow.created_at)
            }
          : {
              id: Date.now(),
              userId: currentAuthUserId || null,
              category: cat,
              author,
              title,
              body,
              likes: 0,
              dislikes: 0,
              isMine: true,
              fromDb: false,
              createdAt: '방금 전'
            };

        myPostIds.add(String(newPost.id));
        saveMyPostIds(myPostIds);
        posts.unshift(newPost);
        savePosts();
        formEl.reset();
        renderPosts();
      });
    }

    async function loadFromSupabasePosts() {
      const ctx = await resolveCurrentUserContext();
      currentAuthUserId = ctx.authUserId;

      const sb = getSupabaseClient();
      if (!sb) return;

      try {
        const { data, error } = await sb
          .from('posts')
          .select('*')
          .order('id', { ascending: false });

        if (!error && Array.isArray(data) && data.length > 0) {
          const dbPosts = data.map((row) => ({
            id: row.id,
            userId: row.user_id || null,
            category: row.category || '작품 추천 & 후기',
            author: row.author || '모아 사용자',
            title: row.title || '',
            body: row.body || '',
            likes: Number(row.likes) || 0,
            dislikes: Number(row.dislikes) || 0,
            isMine: Boolean(
              myPostIds.has(String(row.id)) ||
              (currentAuthUserId && row.user_id === currentAuthUserId)
            ),
            fromDb: true,
            createdAt: formatPostDate(row.created_at)
          }));

          const fallbackDefaults = (window.MOA_DATA && window.MOA_DATA.defaultPosts)
            ? window.MOA_DATA.defaultPosts.map((p) => Object.assign({ dislikes: 0, isMine: false, fromDb: false }, p))
            : [];

          posts = [...dbPosts, ...fallbackDefaults];
          savePosts();
          renderPosts();
        }
      } catch (err) {
        console.warn('Supabase posts 로드 대기:', err);
      }
    }

    renderPosts();
    loadFromSupabasePosts();
  }

  /* 5. 프로필 & 설정 (profile.html) — Supabase profiles 표 실시간 연동 */
  function initProfile() {
    const root = document.getElementById('profilePageRoot');
    if (!root) return;

    unlockOpacitySliders();

    const badge = document.getElementById('profilePlanBadge');
    const nameInput = document.getElementById('profName');
    const roleInput = document.getElementById('profRole');
    const charInput = document.getElementById('profCharacter');
    const scaleInput = document.getElementById('profScale');
    const opacityInput = document.getElementById('profOpacity');
    const posInput = document.getElementById('profPosition');
    const speedInput = document.getElementById('profSpeed');
    const form = document.getElementById('profileForm');
    const msg = document.getElementById('profileSaveMsg');

    function populateProfileForm() {
      if (badge) {
        badge.textContent = isSubscribed()
          ? 'MoA Pass 구독 중 (월 3,990원 · 팝업 광고 차단 활성화)'
          : 'Basic 무료 플랜 이용 중';
      }

      let profile = { name: '김태하', role: '수어 학습자 · 미디어 기획' };
      try {
        const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
        if (saved) profile = Object.assign(profile, saved);
      } catch (e) {}

      const prefs = getPrefs();
      if (nameInput) nameInput.value = profile.name;
      if (roleInput) roleInput.value = profile.role;
      if (charInput) charInput.value = prefs.character || 'moa';
      if (scaleInput) scaleInput.value = String(prefs.scale);
      if (opacityInput) {
        opacityInput.min = '0';
        opacityInput.max = '100';
        opacityInput.value = String(prefs.bgOpacity ?? 25);
      }
      if (posInput) posInput.value = prefs.position === 'custom' ? 'bottom-right' : prefs.position;
      if (speedInput) speedInput.value = String(prefs.speed);
    }

    populateProfileForm();

    hydrateProfileFromSupabase().then((dbProfile) => {
      if (dbProfile) populateProfileForm();
    });

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nextName = (nameInput && nameInput.value.trim()) || '사용자';
        const nextRole = (roleInput && roleInput.value) || '수어 학습자 · 미디어 기획';

        try {
          localStorage.setItem(PROFILE_KEY, JSON.stringify({
            name: nextName,
            role: nextRole
          }));
        } catch (err) {}

        const parsedBgTransparency = opacityInput ? Number(opacityInput.value) : 25;
        const currentPrefs = getPrefs();
        const nextPrefs = Object.assign({}, currentPrefs, {
          enabled: true,
          character: (charInput ? charInput.value : 'moa') || 'moa',
          scale: Number(scaleInput ? scaleInput.value : 100) || 100,
          bgOpacity: isNaN(parsedBgTransparency) ? 25 : parsedBgTransparency,
          position: (posInput ? posInput.value : 'bottom-right') || 'bottom-right',
          customX: null,
          customY: null,
          relX: null,
          relY: null,
          speed: Number(speedInput ? speedInput.value : 1.0) || 1.0
        });

        savePrefs(nextPrefs);
        const synced = await syncProfileToSupabase({
          name: nextName,
          role: nextRole,
          is_subscribed: isSubscribed(),
          pip_prefs: nextPrefs
        });

        if (msg) {
          msg.textContent = synced
            ? '✓ 프로필과 기본 수어 설정이 Supabase DB에 저장되었습니다.'
            : `⚠ DB 저장 실패: ${window.__lastSupabaseError || 'Supabase 연결 객체(moaSupabase) 없음'}`;
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyMembershipAdState();
    unlockOpacitySliders();
    initHome();
    initStandardPlayer();
    initYoutubePlayer();
    initPricing();
    initCheckout();
    initCommunity();
    initProfile();
  });
})();

/* === MoA 간헐적 팝업 광고 (Supabase ads 테이블 연동) & MoA Pass 구독 시 광고 차단 엔진 === */
(function initMoaPopupAds() {
  const SUB_KEY = 'moa_pass_subscribed';
  const FALLBACK_POPUP_ADS = [
    {
      eyebrow: '2026 배리어프리 영화제 온라인 기획전',
      title: '수어와 자막으로 함께 보는 모두의 상영관',
      desc: '지금 MoA 회원이라면 엄선된 배리어프리 단편·장편 영화 12편을 AI 수어 통역으로 감상할 수 있습니다.',
      image: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=900&q=80',
      ctaText: '기획전 자세히 보기',
      ctaHref: 'about.html'
    },
    {
      eyebrow: '한국수어 온라인 아카데미',
      title: '기초 수어 회화부터 미디어 수어 통역까지',
      desc: '농인 강사진과 함께하는 주 2회 라이브 수어 클래스. 모아 이용자 전용 첫 달 수강료 100% 지원 혜택을 확인하세요.',
      image: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=900&q=80',
      ctaText: '수어 학습 모임 보기',
      ctaHref: 'community.html'
    }
  ];

  let popupAds = [...FALLBACK_POPUP_ADS];
  let popupTimer = null;
  let countdownInterval = null;
  let adIndex = 0;

  function isUserSubscribed() {
    return localStorage.getItem(SUB_KEY) === 'true';
  }

  function isExcludedPage() {
    const path = window.location.pathname.toLowerCase();
    return path.includes('pricing.html') || path.includes('checkout.html');
  }

  async function loadPopupAdsFromSupabase() {
    const sb = window.moaSupabase || window.supabaseClient || window._supabase;
    if (!sb || typeof sb.from !== 'function') return;

    try {
      const { data, error } = await sb
        .from('ads')
        .select('*')
        .eq('is_active', true)
        .eq('placement', 'popup')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        popupAds = data.map((row) => ({
          eyebrow: row.eyebrow || 'SPONSORED',
          title: row.title,
          desc: row.description || '',
          image: row.image_url || FALLBACK_POPUP_ADS[0].image,
          ctaText: row.cta_text || '자세히 보기',
          ctaHref: row.cta_href || 'about.html'
        }));
      }
    } catch (e) {
      console.warn('Supabase 팝업 광고 로드 대기:', e);
    }
  }

  function injectPopupStyles() {
    if (document.getElementById('moaPopupAdStyles')) return;
    const style = document.createElement('style');
    style.id = 'moaPopupAdStyles';
    style.textContent = `
      .moa-popup-ad-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(7, 9, 15, 0.78);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        animation: moaFadeIn 0.22s ease;
      }
      .moa-popup-ad-modal {
        width: 100%;
        max-width: 440px;
        border-radius: 20px;
        overflow: hidden;
        background: #111625;
        border: 1px solid rgba(129, 140, 248, 0.35);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
        color: #f8fafc;
        position: relative;
      }
      .moa-popup-ad-hero {
        position: relative;
        height: 185px;
        background-size: cover;
        background-position: center;
        padding: 14px 16px;
        display: flex;
        justify-content: flex-end;
        align-items: flex-start;
      }
      .moa-popup-ad-close-x {
        width: 34px;
        height: 34px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        background: rgba(7, 9, 15, 0.85);
        color: #f8fafc;
        font-size: 14px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        display: grid;
        place-items: center;
        transition: all 0.15s ease;
      }
      .moa-popup-ad-close-x:disabled {
        cursor: not-allowed;
        color: #94a3b8;
        border-color: rgba(255, 255, 255, 0.12);
      }
      .moa-popup-ad-close-x:not(:disabled) {
        cursor: pointer;
        background: rgba(15, 23, 42, 0.95);
        color: #ffffff;
      }
      .moa-popup-ad-close-x:not(:disabled):hover {
        background: rgba(99, 102, 241, 0.9);
      }
      .moa-popup-ad-body {
        padding: 20px 22px 24px;
      }
      .moa-popup-ad-eyebrow {
        font-size: 12px;
        font-weight: 700;
        color: #a78bfa;
        margin-bottom: 6px;
      }
      .moa-popup-ad-title {
        margin: 0 0 8px;
        font-size: 19px;
        line-height: 1.35;
        color: #ffffff;
      }
      .moa-popup-ad-desc {
        margin: 0 0 18px;
        font-size: 13.5px;
        line-height: 1.55;
        color: #cbd5e1;
      }
      .moa-popup-ad-cta-btn {
        display: block;
        width: 100%;
        text-align: center;
        padding: 12px 14px;
        border-radius: 10px;
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        color: #ffffff;
        font-weight: 700;
        font-size: 13.5px;
        text-decoration: none;
      }
      @keyframes moaFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
    `;
    document.head.appendChild(style);
  }

  function closePopupAd(stopFuture) {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
    const existing = document.getElementById('moaPopupAdBackdrop');
    if (existing) existing.remove();
    if (stopFuture && popupTimer) {
      clearTimeout(popupTimer);
      popupTimer = null;
    }
  }

  window.__moaClosePopupAd = closePopupAd;

  function scheduleNextPopup(delayMs) {
    if (popupTimer) clearTimeout(popupTimer);
    if (isUserSubscribed() || isExcludedPage()) return;

    popupTimer = setTimeout(() => {
      showPopupAd();
    }, delayMs);
  }

  function showPopupAd() {
    if (isUserSubscribed() || isExcludedPage()) return;
    if (document.getElementById('moaPopupAdBackdrop')) return;
    if (!popupAds.length) return;

    injectPopupStyles();
    const ad = popupAds[adIndex % popupAds.length];
    adIndex += 1;

    let remaining = 5;
    let canClose = false;
    const isExternalLink = /^https?:\/\//i.test(ad.ctaHref || '');

    const backdrop = document.createElement('div');
    backdrop.id = 'moaPopupAdBackdrop';
    backdrop.className = 'moa-popup-ad-backdrop';
    backdrop.innerHTML = `
      <div class="moa-popup-ad-modal" role="dialog" aria-modal="true" aria-label="스폰서 팝업 광고">
        <div class="moa-popup-ad-hero" style="background-image: linear-gradient(180deg, rgba(7,9,15,0.22) 0%, rgba(17,22,37,0.96) 100%), url('${ad.image}');">
          <button type="button" class="moa-popup-ad-close-x" disabled aria-label="5초 후 닫기 가능">${remaining}</button>
        </div>
        <div class="moa-popup-ad-body">
          <div class="moa-popup-ad-eyebrow">${ad.eyebrow}</div>
          <h3 class="moa-popup-ad-title">${ad.title}</h3>
          <p class="moa-popup-ad-desc">${ad.desc}</p>
          <a href="${ad.ctaHref}" ${isExternalLink ? 'target="_blank" rel="noopener noreferrer"' : ''} class="moa-popup-ad-cta-btn">${ad.ctaText}</a>
        </div>
      </div>
    `;

    const closeBtn = backdrop.querySelector('.moa-popup-ad-close-x');

    const handleClose = () => {
      if (!canClose) return;
      closePopupAd(false);
      scheduleNextPopup(40000);
    };

    closeBtn?.addEventListener('click', handleClose);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && canClose) handleClose();
    });

    document.body.appendChild(backdrop);

    countdownInterval = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        if (closeBtn) {
          closeBtn.textContent = String(remaining);
          closeBtn.setAttribute('aria-label', `${remaining}초 후 닫기 가능`);
        }
      } else {
        clearInterval(countdownInterval);
        countdownInterval = null;
        canClose = true;
        if (closeBtn) {
          closeBtn.disabled = false;
          closeBtn.textContent = '✕';
          closeBtn.setAttribute('aria-label', '광고 닫기');
        }
      }
    }, 1000);
  }

  window.addEventListener('storage', (e) => {
    if (e.key === SUB_KEY && isUserSubscribed()) {
      closePopupAd(true);
    }
  });

  async function bootPopupAds() {
    await loadPopupAdsFromSupabase();
    scheduleNextPopup(2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootPopupAds);
  } else {
    bootPopupAds();
  }
})();
