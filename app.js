/* app.js — MoA 전체 페이지 통합 인터랙션 (YouTube 실제 제목/채널명 자동 동기화 포함) */
(function () {
  const PREFS_KEY = 'moa_pip_prefs_v4';
  const SUB_KEY = 'moa_pass_subscribed';
  const PROFILE_KEY = 'moa_user_profile_v1';
  const POSTS_KEY = 'moa_community_posts_v1';
  const YOUTUBE_VIDEO_ID = '3baTA3lOho4';

  const AVATAR_META = {
    moa: {
      name: '모아',
      tag: '표준 AI 아바타',
      skin: '#f6d2be',
      skinShadow: '#dfa88e',
      hair: '#1e2433',
      hairBack: '#151924',
      hairStyle: 'bob',
      outfit: '#263868',
      outfitAccent: '#6366f1',
      blush: 'rgba(244, 114, 182, 0.22)'
    },
    seoyeon: {
      name: '서연',
      tag: '감성 드라마형',
      skin: '#fae0d2',
      skinShadow: '#e4b39c',
      hair: '#3b2322',
      hairBack: '#291716',
      hairStyle: 'long',
      outfit: '#9d3b66',
      outfitAccent: '#f472b6',
      blush: 'rgba(251, 113, 133, 0.30)'
    },
    dohyun: {
      name: '도현',
      tag: '선명 전달형',
      skin: '#ecc2a6',
      skinShadow: '#cf9b7a',
      hair: '#141820',
      hairBack: '#0e1117',
      hairStyle: 'short',
      outfit: '#145349',
      outfitAccent: '#34d399',
      blush: 'rgba(225, 130, 110, 0.14)'
    },
    nova: {
      name: '노바',
      tag: '고대비 미니멀',
      skin: '#f3e5dc',
      skinShadow: '#d4beb2',
      hair: '#0f172a',
      hairBack: '#090d16',
      hairStyle: 'sleek',
      outfit: '#1e293b',
      outfitAccent: '#e2e8f0',
      blush: 'rgba(148, 163, 184, 0.18)'
    }
  };

  const DEFAULT_PREFS = {
    enabled: true,
    character: 'moa',
    scale: 100,
    opacity: 95,
    bgOpacity: 75,
    position: 'bottom-right',
    customX: null,
    customY: null,
    locked: false,
    speed: 1.0
  };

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
    } catch (e) {
      console.warn('설정 저장 실패:', e);
    }
  }

  function isSubscribed() {
    return localStorage.getItem(SUB_KEY) === 'true';
  }

  function applyMembershipAdState() {
    if (!isSubscribed()) return;
    document.querySelectorAll('.side-ad-rail, .sponsor-banner').forEach((el) => {
      el.style.display = 'none';
    });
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
      } catch (e) {
        // 네트워크 차단 시 data.js 기본값 유지
      }
    }));

    if (typeof onUpdated === 'function') onUpdated();
  }

  /* 매끄럽게 이어지는 단일 구조 아바타 SVG */
  function buildSmoothAvatarSVG(charKey, mood) {
    const c = AVATAR_META[charKey] || AVATAR_META.moa;
    const m = mood || 'smile';

    const browLeft = m === 'focus'
      ? 'M 82 36 Q 87 38 93 37'
      : m === 'emphasis'
        ? 'M 82 34 Q 87 31 93 35'
        : 'M 82 36 Q 87 33.5 93 35.5';

    const browRight = m === 'focus'
      ? 'M 107 37 Q 113 38 118 36'
      : m === 'emphasis'
        ? 'M 107 35 Q 113 31 118 34'
        : 'M 107 35.5 Q 113 33.5 118 36';

    const mouthPath = m === 'emphasis'
      ? '<ellipse cx="100" cy="59.5" rx="4.4" ry="3.2" fill="#9f4a54"/>'
      : m === 'focus'
        ? '<path d="M 94.5 59 Q 100 60.2 105.5 59" stroke="#b05c65" stroke-width="2" stroke-linecap="round" fill="none"/>'
        : '<path d="M 94 58 Q 100 63.2 106 58" stroke="#b45362" stroke-width="2.1" stroke-linecap="round" fill="none"/>';

    const hairBackSvg = c.hairStyle === 'long'
      ? `<path d="M 72 38 C 67 64 69 86 76 94 L 124 94 C 131 86 133 64 128 38 Z" fill="${c.hairBack}"/>`
      : c.hairStyle === 'bob'
        ? `<path d="M 74 38 C 71 54 73 67 79 73 L 121 73 C 127 67 129 54 126 38 Z" fill="${c.hairBack}"/>`
        : '';

    const hairFrontSvg = c.hairStyle === 'short'
      ? `<path d="M 78 41 C 77 23 88 18 100 18 C 112 18 123 23 122 41 C 119 30 111 28 102 29.5 C 93 31 85 28 78 41 Z" fill="${c.hair}"/>`
      : c.hairStyle === 'sleek'
        ? `<path d="M 78 42 C 77 21 89 17 100 17 C 111 17 123 21 122 42 C 117 27 106 25.5 100 25.5 C 94 25.5 83 27 78 42 Z" fill="${c.hair}"/>`
        : `<path d="M 77 43 C 75 22 88 17 100 17 C 112 17 125 22 123 43 C 120 30 112 27.5 103 30 C 95 32.5 86 29 77 43 Z" fill="${c.hair}"/>`;

    return `
      <svg class="human-avatar-svg is-signing" viewBox="0 0 200 156" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="skinGrad_${charKey}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${c.skin}"/>
            <stop offset="100%" stop-color="${c.skinShadow}"/>
          </linearGradient>
          <linearGradient id="outfitGrad_${charKey}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c.outfit}"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>

        ${hairBackSvg}

        <g>
          <path d="M 48 156 C 50 107 64 86 85 83 L 115 83 C 136 86 150 107 152 156 Z" fill="url(#outfitGrad_${charKey})"/>
          <path d="M 86 83 L 100 105 L 114 83 L 107 82.5 L 100 94 L 93 82.5 Z" fill="${c.outfitAccent}" opacity="0.9"/>
          <path d="M 92 67 L 92 84 Q 100 90 108 84 L 108 67 Z" fill="url(#skinGrad_${charKey})"/>
        </g>

        <g class="av-head-group">
          <path d="M 79 37 C 79 22 121 22 121 37 C 121 54 112 69 100 70 C 88 69 79 54 79 37 Z" fill="url(#skinGrad_${charKey})"/>
          <ellipse cx="86" cy="51.5" rx="4.6" ry="2.6" fill="${c.blush}"/>
          <ellipse cx="114" cy="51.5" rx="4.6" ry="2.6" fill="${c.blush}"/>

          <path d="${browLeft}" stroke="${c.hair}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
          <path d="${browRight}" stroke="${c.hair}" stroke-width="1.9" stroke-linecap="round" fill="none"/>

          <g class="av-eyelids">
            <circle cx="88.5" cy="44" r="2.7" fill="#1e293b"/>
            <circle cx="89.4" cy="43.1" r="0.9" fill="#ffffff"/>
            <circle cx="111.5" cy="44" r="2.7" fill="#1e293b"/>
            <circle cx="112.4" cy="43.1" r="0.9" fill="#ffffff"/>
          </g>

          <path d="M 100 45 L 99 52 Q 100 53.2 101.4 52.2" stroke="${c.skinShadow}" stroke-width="1.4" stroke-linecap="round" fill="none"/>
          ${mouthPath}
          ${hairFrontSvg}
        </g>

        <g class="av-limb-left">
          <path d="M 65 130 L 65 104 C 65 97 77 97 77 104 L 77 108 C 80 106.5 83 108.5 82 112 C 81 114.5 78.5 115.5 77 116 L 77 130 Z" fill="url(#skinGrad_${charKey})"/>
          <path d="M 62 122 C 62 118.5 80 118.5 80 122 L 82 162 L 60 162 Z" fill="${c.outfit}"/>
          <path d="M 62.5 121.5 Q 71 119 79.5 121.5" stroke="${c.outfitAccent}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        </g>

        <g class="av-limb-right">
          <path d="M 135 127 L 135 101 C 135 94 123 94 123 101 L 123 105 C 120 103.5 117 105.5 118 109 C 119 111.5 121.5 112.5 123 113 L 123 127 Z" fill="url(#skinGrad_${charKey})"/>
          <path d="M 138 119 C 138 115.5 120 115.5 120 119 L 118 162 L 140 162 Z" fill="${c.outfit}"/>
          <path d="M 137.5 118.5 Q 129 116 120.5 118.5" stroke="${c.outfitAccent}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        </g>
      </svg>
    `;
  }

  function applyAvatarCharacterTheme(pipEl, charKey, mood) {
    if (!pipEl) return;
    const key = AVATAR_META[charKey] ? charKey : 'moa';
    pipEl.classList.remove('char-moa', 'char-seoyeon', 'char-dohyun', 'char-nova');
    pipEl.classList.add(`char-${key}`);
    const fig = pipEl.querySelector('.avatar-figure') || pipEl.querySelector('.pip-avatar-viewport');
    if (fig) {
      fig.innerHTML = buildSmoothAvatarSVG(key, mood || 'smile');
    }
  }

  /* 1. 메인 홈 (index.html) */
  function initHome() {
    const grid = document.getElementById('catalogPageGrid');
    const heroBg = document.getElementById('heroBg');
    if (!grid && !heroBg) return;

    const prefs = getPrefs();
    const heroPip = document.querySelector('#ottHeroSection .pip-widget');
    if (heroPip) {
      const bgAlpha = (prefs.bgOpacity !== undefined ? prefs.bgOpacity : 75) / 100;
      const avAlpha = (prefs.opacity !== undefined ? prefs.opacity : 95) / 100;
      heroPip.style.setProperty('--pip-bg-alpha', String(bgAlpha));
      heroPip.style.setProperty('--pip-avatar-alpha', String(avAlpha));
      applyAvatarCharacterTheme(heroPip, prefs.character, 'smile');
    }

    const allContents = (window.MOA_DATA && Array.isArray(window.MOA_DATA.contents))
      ? window.MOA_DATA.contents
      : [];

    const heroSlides = allContents.slice(0, 5);
    const heroPlatform = document.getElementById('heroPlatform');
    const heroGenre = document.getElementById('heroGenre');
    const heroTitle = document.getElementById('heroTitle');
    const heroDesc = document.getElementById('heroDesc');
    const heroWatchBtn = document.getElementById('heroWatchBtn');
    const heroDots = document.getElementById('heroDots');

    let slideIdx = 0;
    let slideTimer = null;

    function renderHero(idx) {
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
          heroDesc.textContent = item.summary || '';
        }
      }

      if (heroWatchBtn) {
        heroWatchBtn.textContent = '바로가기';
        if (item.isDemo) {
          heroWatchBtn.href = item.demoUrl || `player.html?id=${item.id}`;
          heroWatchBtn.removeAttribute('target');
          heroWatchBtn.removeAttribute('rel');
        } else {
          heroWatchBtn.href = item.officialUrl;
          heroWatchBtn.target = '_blank';
          heroWatchBtn.rel = 'noopener noreferrer';
        }
      }

      if (heroDots) {
        heroDots.querySelectorAll('.hero-dot').forEach((dot, i) => {
          dot.classList.toggle('active', i === idx);
        });
      }
    }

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

    function restartSlider() {
      if (slideTimer) clearInterval(slideTimer);
      if (heroSlides.length > 1) {
        slideTimer = setInterval(() => {
          slideIdx = (slideIdx + 1) % heroSlides.length;
          renderHero(slideIdx);
        }, 4000);
      }
    }

    renderHero(0);
    restartSlider();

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
          item.title.toLowerCase().includes(q) ||
          item.genre.toLowerCase().includes(q) ||
          item.platform.toLowerCase().includes(q) ||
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
        const targetHref = item.demoUrl || `player.html?id=${item.id}`;
        const btnHtml = item.isDemo
          ? `<a href="${targetHref}" class="btn btn-secondary btn-sm" style="width:100%; margin-top:auto;">바로가기</a>`
          : `<a href="${item.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" style="width:100%; margin-top:auto;">바로가기</a>`;

        // YouTube 콘텐츠는 부가설명 대신 유튜버(채널) 이름만 깔끔하게 표기
        const subInfoHtml = item.platform === 'YouTube'
          ? `<div style="font-size:13px; color:#cbd5e1; font-weight:600; margin:0 0 16px; display:flex; align-items:center; gap:6px;">
               <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#ef4444;"></span>
               <span>${item.channelName || 'YouTube 크리에이터'}</span>
             </div>`
          : `<p>${item.summary || ''}</p>`;

        return `
          <article class="poster-card">
            <div class="poster-media" style="background-image:url('${item.poster}');">
              <span class="ott-pill">${item.platform}</span>
              <span class="sign-pill">${item.isDemo ? 'PIP 시연작' : 'KSL 수어 지원'}</span>
            </div>
            <div class="poster-info">
              <div class="poster-meta">${item.genre} · ${item.year} (${item.duration})</div>
              <h3>${item.title}</h3>
              ${subInfoHtml}
              ${btnHtml}
            </div>
          </article>
        `;
      }).join('');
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

    renderGrid();

    // 실제 유튜브 제목 및 유튜버 이름 비동기 동기화 후 화면 갱신
    syncYoutubeOEmbedMetadata(() => {
      renderHero(slideIdx);
      renderGrid();
    });
  }

  /* 2-A. 기본 PIP 플레이어 (player.html) */
  function initStandardPlayer() {
    const root = document.getElementById('playerPageRoot');
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('id')) || 1;
    const contents = (window.MOA_DATA && window.MOA_DATA.contents) || [];
    const item = contents.find((c) => c.id === id) || contents[0] || {
      title: '모아 (MoA) — 배리어프리 시네마 시연작',
      platform: '모아',
      genre: 'MOA 오리지널 · 실시간 수어 시연',
      summary: '공식 OTT 스트리밍 위에 실시간 AI 수어 아바타를 PIP로 동기화하는 MoA 핵심 시연 영상입니다.',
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

    if (titleEl) titleEl.textContent = item.title;
    if (metaEl) metaEl.textContent = `${item.platform} · ${item.genre}`;
    if (summaryEl) summaryEl.textContent = item.summary;

    const prefs = getPrefs();
    let currentMood = 'smile';
    let suppressNextScreenClick = false;

    const pipBox = document.getElementById('liveDemoPip');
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
      pipBox.classList.toggle('is-hidden', !prefs.enabled);
      pipBox.classList.remove('pos-top-left', 'pos-top-right', 'pos-bottom-left', 'pos-bottom-right', 'pos-custom');

      if (prefs.position === 'custom' && typeof prefs.customX === 'number' && typeof prefs.customY === 'number') {
        pipBox.classList.add('pos-custom');
        pipBox.style.left = `${prefs.customX}px`;
        pipBox.style.top = `${prefs.customY}px`;
        pipBox.style.right = 'auto';
        pipBox.style.bottom = 'auto';
      } else {
        pipBox.style.left = '';
        pipBox.style.top = '';
        pipBox.style.right = '';
        pipBox.style.bottom = '';
        pipBox.classList.add(`pos-${prefs.position || 'bottom-right'}`);
      }

      pipBox.style.transform = `scale(${prefs.scale / 100})`;
      pipBox.style.setProperty('--pip-avatar-alpha', String((prefs.opacity ?? 95) / 100));
      pipBox.style.setProperty('--pip-bg-alpha', String((prefs.bgOpacity ?? 75) / 100));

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
        pipToggle.classList.toggle('off', !prefs.enabled);
      }
      if (scaleRange) scaleRange.value = String(prefs.scale);
      if (scaleLabel) scaleLabel.textContent = `${prefs.scale}%`;
      if (opacityRange) opacityRange.value = String(prefs.opacity ?? 95);
      if (opacityLabel) opacityLabel.textContent = `${prefs.opacity ?? 95}%`;
      if (bgOpacityRange) bgOpacityRange.value = String(prefs.bgOpacity ?? 75);
      if (bgOpacityLabel) bgOpacityLabel.textContent = `${prefs.bgOpacity ?? 75}%`;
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
        pipBox.classList.add('is-dragging');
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
        pipBox.classList.remove('is-dragging');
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

      pipBox.addEventListener('touchstart', (e) => {
        if (!e.touches || !e.touches[0]) return;
        e.stopPropagation();
        beginDrag(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });

      document.addEventListener('touchmove', (e) => {
        if (!dragging || !e.touches || !e.touches[0]) return;
        moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });

      document.addEventListener('touchend', endDrag);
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
    saveBtn?.addEventListener('click', () => {
      savePrefs(prefs);
      if (saveStatus) saveStatus.textContent = '✓ 캐릭터 및 수어 PIP 위치·설정값이 저장되었습니다.';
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
          return;
        }
        if (videoEl.paused) {
          videoEl.play().then(() => {
            if (playPauseBtn) playPauseBtn.textContent = '❚❚ 일시정지';
          }).catch(startSimFallback);
        } else {
          videoEl.pause();
          if (playPauseBtn) playPauseBtn.textContent = '▶ 재생';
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

  /* 2-B. YouTube 와이드 PIP 플레이어 (youtube.html — 전체화면에서도 PIP 유지) */
  function initYoutubePlayer() {
    const stage = document.getElementById('ottStage');
    const pipBox = document.getElementById('pipWidget');
    if (!stage || !pipBox) return;

    // youtube.html 상단 제목도 실제 유튜브 제목 & 유튜버 이름과 동기화
    syncYoutubeOEmbedMetadata(() => {
      const contents = (window.MOA_DATA && Array.isArray(window.MOA_DATA.contents)) ? window.MOA_DATA.contents : [];
      const ytItem = contents.find((c) => c.youtubeId === YOUTUBE_VIDEO_ID);
      const headingEl = document.querySelector('#youtubePlayerRoot h1');
      const subEl = document.querySelector('#youtubePlayerRoot p');
      if (ytItem && headingEl) headingEl.textContent = ytItem.title;
      if (ytItem && subEl && ytItem.channelName) {
        subEl.textContent = `유튜버: ${ytItem.channelName} · PIP 창에 마우스를 올려 세부 설정을 조정하거나 전체화면으로 감상하세요.`;
      }
    });

    const prefs = getPrefs();
    let currentMood = 'smile';
    let ytPlayer = null;
    let cueTimer = null;

    const KSL_TIMELINE_CUES = [
      {
        sec: 0,
        main: '“영화 속 핵심 장면과 인물의 감정선을 실시간 수어로 함께 전달합니다.”',
        gloss: '[수어] 영화 · 핵심 · 장면 · 인물 · 감정 · 실시간 · 수어 · 전달'
      },
      {
        sec: 15,
        main: '“자막만으로는 놓치기 쉬운 대사의 뉘앙스를 표정과 손짓으로 살려냅니다.”',
        gloss: '[수어] 자막 · 놓치다 · 대사 · 느낌 · 표정 · 손짓 · 살리다'
      },
      {
        sec: 35,
        main: '“원하는 위치로 수어 창을 옮기고 투명도를 조절해 몰입감을 유지하세요.”',
        gloss: '[수어] 원하다 · 위치 · 수어창 · 이동 · 투명도 · 조절 · 몰입'
      }
    ];

    function updatePopoverSide() {
      const stageRect = stage.getBoundingClientRect();
      const pipRect = pipBox.getBoundingClientRect();
      const spaceLeft = pipRect.left - stageRect.left;
      pipBox.classList.toggle('popover-right', spaceLeft < 270);
    }

    function applyPipStyles(forceRebuildAvatar) {
      const rootEl = document.documentElement;
      rootEl.style.setProperty('--pip-scale', (prefs.scale / 100).toFixed(2));
      rootEl.style.setProperty('--pip-avatar-opacity', (prefs.opacity / 100).toFixed(2));
      rootEl.style.setProperty('--pip-bg-opacity', (prefs.bgOpacity / 100).toFixed(2));
      rootEl.style.setProperty('--ksl-speed', `${(1 / (prefs.speed || 1.0)).toFixed(2)}s`);

      pipBox.style.setProperty('--pip-avatar-alpha', String((prefs.opacity ?? 95) / 100));
      pipBox.style.setProperty('--pip-bg-alpha', String((prefs.bgOpacity ?? 75) / 100));
      pipBox.classList.toggle('is-hidden', !prefs.enabled);

      if (prefs.position === 'custom' && typeof prefs.customX === 'number' && typeof prefs.customY === 'number') {
        pipBox.style.right = 'auto';
        pipBox.style.bottom = 'auto';
        pipBox.style.left = `${prefs.customX}px`;
        pipBox.style.top = `${prefs.customY}px`;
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
        avatarOpInput.value = String(prefs.opacity);
        document.getElementById('valAvatarOpacity').textContent = `${prefs.opacity}%`;
      }
      if (bgOpInput) {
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
          videoId: YOUTUBE_VIDEO_ID,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            fs: 0
          },
          events: {
            onStateChange: (event) => {
              const svg = pipBox.querySelector('.human-avatar-svg');
              if (event.data === YT.PlayerState.PLAYING) {
                if (svg) svg.classList.add('is-signing');
                startCueSync();
              } else {
                if (svg) svg.classList.remove('is-signing');
                stopCueSync();
              }
            }
          }
        });
      };
    }

    const btnFullscreen = document.getElementById('btnStageFullscreen');
    function syncFullscreenButton() {
      if (!btnFullscreen) return;
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      btnFullscreen.textContent = isFs ? '✕ 전체화면 종료' : '⛶ 전체화면';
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
      } catch (err) {
        console.warn('전체화면 전환 오류:', err);
      }
    });

    document.addEventListener('fullscreenchange', syncFullscreenButton);
    document.addEventListener('webkitfullscreenchange', syncFullscreenButton);

    function startCueSync() {
      stopCueSync();
      cueTimer = setInterval(() => {
        if (!ytPlayer || typeof ytPlayer.getCurrentTime !== 'function') return;
        const now = ytPlayer.getCurrentTime();
        let activeCue = KSL_TIMELINE_CUES[0];
        let cueIdx = 0;
        KSL_TIMELINE_CUES.forEach((cue, i) => {
          if (now >= cue.sec) {
            activeCue = cue;
            cueIdx = i;
          }
        });

        const moods = ['smile', 'focus', 'emphasis'];
        const nextMood = moods[cueIdx % moods.length];
        if (nextMood !== currentMood) {
          currentMood = nextMood;
          applyAvatarCharacterTheme(pipBox, prefs.character, currentMood);
        }

        const mainEl = document.getElementById('kslCaptionMain');
        const glossEl = document.getElementById('kslCaptionGloss');
        if (mainEl && mainEl.textContent !== activeCue.main) {
          mainEl.textContent = activeCue.main;
          if (glossEl) glossEl.textContent = activeCue.gloss;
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
    let originLeft = 0;
    let originTop = 0;

    pipBox.addEventListener('pointerdown', (e) => {
      if (prefs.locked) return;
      if (e.target.closest('.pip-hover-toolbar') || e.target.closest('.pip-popover')) return;

      dragging = true;
      pipBox.setPointerCapture(e.pointerId);
      const stageRect = stage.getBoundingClientRect();
      const pipRect = pipBox.getBoundingClientRect();
      originLeft = pipRect.left - stageRect.left;
      originTop = pipRect.top - stageRect.top;
      startX = e.clientX;
      startY = e.clientY;
    });

    pipBox.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const stageRect = stage.getBoundingClientRect();
      const maxLeft = Math.max(0, stageRect.width - pipBox.offsetWidth);
      const maxTop = Math.max(0, stageRect.height - pipBox.offsetHeight);

      prefs.position = 'custom';
      prefs.customX = Math.round(Math.min(Math.max(0, originLeft + (e.clientX - startX)), maxLeft));
      prefs.customY = Math.round(Math.min(Math.max(0, originTop + (e.clientY - startY)), maxTop));
      applyPipStyles(false);
    });

    pipBox.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      pipBox.releasePointerCapture(e.pointerId);
      savePrefs(prefs);
    });

    const popover = document.getElementById('pipPopover');
    const btnMenu = document.getElementById('btnPipMenu');
    const btnClosePopover = document.getElementById('btnClosePopover');
    const btnPipClose = document.getElementById('btnPipClose');
    const btnTogglePip = document.getElementById('btnTogglePip');

    btnMenu?.addEventListener('click', (e) => {
      e.stopPropagation();
      updatePopoverSide();
      const isOpen = popover.classList.toggle('is-open');
      pipBox.classList.toggle('menu-open', isOpen);
      popover.setAttribute('aria-hidden', String(!isOpen));
    });

    btnClosePopover?.addEventListener('click', () => {
      popover.classList.remove('is-open');
      pipBox.classList.remove('menu-open');
    });

    btnPipClose?.addEventListener('click', () => {
      prefs.enabled = false;
      savePrefs(prefs);
      applyPipStyles(false);
    });

    btnTogglePip?.addEventListener('click', () => {
      prefs.enabled = !prefs.enabled;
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
      savePrefs(prefs);
    });

    document.getElementById('btnSavePipPrefs')?.addEventListener('click', () => {
      savePrefs(prefs);
      const btn = document.getElementById('btnSavePipPrefs');
      btn.textContent = '저장 완료 ✓';
      setTimeout(() => {
        btn.textContent = '현재 설정 저장';
      }, 1400);
    });

    applyPipStyles(true);
  }

  /* 3. 멤버십 (pricing.html) */
  function initPricing() {
    const root = document.getElementById('pricingPageRoot');
    if (!root) return;

    const btn = document.getElementById('subscribePassBtn');
    const msg = document.getElementById('pricingStatusMsg');

    function sync() {
      const active = isSubscribed();
      if (btn) {
        btn.textContent = active ? 'MoA Pass 구독 중 (클릭 시 해지)' : 'MoA Pass 시작하기 (월 3,990원)';
      }
      if (msg) {
        msg.textContent = active ? '✓ 현재 MoA Pass(월 3,990원)가 활성화되어 광고가 제거되었습니다.' : '';
      }
    }

    if (btn) {
      btn.addEventListener('click', () => {
        localStorage.setItem(SUB_KEY, String(!isSubscribed()));
        sync();
      });
    }
    sync();
  }

  /* 4. 커뮤니티 (community.html) */
  function initCommunity() {
    const root = document.getElementById('communityPageRoot');
    if (!root) return;

    const listEl = document.getElementById('communityPostList');
    const formEl = document.getElementById('communityPostForm');
    const filterBtns = document.querySelectorAll('.comm-filter[data-cat]');
    let activeCat = 'ALL';

    function loadPosts() {
      try {
        const saved = JSON.parse(localStorage.getItem(POSTS_KEY) || 'null');
        if (Array.isArray(saved) && saved.length) return saved;
      } catch (e) {}
      return (window.MOA_DATA && window.MOA_DATA.defaultPosts) ? [...window.MOA_DATA.defaultPosts] : [];
    }

    let posts = loadPosts();

    function savePosts() {
      try {
        localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
      } catch (e) {}
    }

    function renderPosts() {
      if (!listEl) return;
      const filtered = posts.filter((p) => activeCat === 'ALL' || p.category === activeCat);
      listEl.innerHTML = filtered.map((p) => `
        <article class="post-card">
          <div class="post-header">
            <span class="post-badge">${p.category}</span>
            <span style="font-size:12px; color:var(--text-muted);">${p.createdAt || '방금 전'}</span>
          </div>
          <h3 class="post-title">${p.title}</h3>
          <p class="post-body">${p.body}</p>
          <div class="post-footer">
            <span>작성자: ${p.author}</span>
            <button type="button" class="like-btn" data-like-id="${p.id}">♥ 공감 ${p.likes || 0}</button>
          </div>
        </article>
      `).join('');

      listEl.querySelectorAll('.like-btn[data-like-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = Number(btn.getAttribute('data-like-id'));
          const target = posts.find((item) => item.id === pid);
          if (target) {
            target.likes = (target.likes || 0) + 1;
            savePosts();
            renderPosts();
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
      formEl.addEventListener('submit', (e) => {
        e.preventDefault();
        const cat = document.getElementById('postCategory').value;
        const author = document.getElementById('postAuthor').value.trim() || '익명 시청자';
        const title = document.getElementById('postTitle').value.trim();
        const body = document.getElementById('postBody').value.trim();
        if (!title || !body) return;

        posts.unshift({
          id: Date.now(),
          category: cat,
          author,
          title,
          body,
          likes: 0,
          createdAt: '방금 전'
        });
        savePosts();
        formEl.reset();
        renderPosts();
      });
    }

    renderPosts();
  }

  /* 5. 프로필 & 설정 (profile.html) */
  function initProfile() {
    const root = document.getElementById('profilePageRoot');
    if (!root) return;

    const badge = document.getElementById('profilePlanBadge');
    if (badge) {
      badge.textContent = isSubscribed()
        ? 'MoA Pass 구독 중 (월 3,990원 · 광고 제거 활성화)'
        : 'Basic 무료 플랜 이용 중';
    }

    let profile = { name: '김태하', role: '수어 학습자 · 미디어 기획' };
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
      if (saved) profile = Object.assign(profile, saved);
    } catch (e) {}

    const prefs = getPrefs();
    const nameInput = document.getElementById('profName');
    const roleInput = document.getElementById('profRole');
    const charInput = document.getElementById('profCharacter');
    const scaleInput = document.getElementById('profScale');
    const opacityInput = document.getElementById('profOpacity');
    const posInput = document.getElementById('profPosition');
    const speedInput = document.getElementById('profSpeed');
    const form = document.getElementById('profileForm');
    const msg = document.getElementById('profileSaveMsg');

    if (nameInput) nameInput.value = profile.name;
    if (roleInput) roleInput.value = profile.role;
    if (charInput) charInput.value = prefs.character || 'moa';
    if (scaleInput) scaleInput.value = String(prefs.scale);
    if (opacityInput) opacityInput.value = String(prefs.opacity);
    if (posInput) posInput.value = prefs.position === 'custom' ? 'bottom-right' : prefs.position;
    if (speedInput) speedInput.value = String(prefs.speed);

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        try {
          localStorage.setItem(PROFILE_KEY, JSON.stringify({
            name: (nameInput && nameInput.value.trim()) || '사용자',
            role: (roleInput && roleInput.value) || '수어 학습자 · 미디어 기획'
          }));
        } catch (err) {}

        savePrefs(Object.assign({}, prefs, {
          enabled: true,
          character: (charInput ? charInput.value : 'moa') || 'moa',
          scale: Number(scaleInput ? scaleInput.value : 100) || 100,
          opacity: Number(opacityInput ? opacityInput.value : 95) || 95,
          position: (posInput ? posInput.value : 'bottom-right') || 'bottom-right',
          customX: null,
          customY: null,
          speed: Number(speedInput ? speedInput.value : 1.0) || 1.0
        }));

        if (msg) msg.textContent = '✓ 프로필과 기본 수어 캐릭터·PIP 설정이 저장되었습니다.';
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyMembershipAdState();
    initHome();
    initStandardPlayer();
    initYoutubePlayer();
    initPricing();
    initCommunity();
    initProfile();
  });
})();
