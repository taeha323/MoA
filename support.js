/* support.js — MoA 푸터 고객센터·파트너 메뉴 실제 구동 (Supabase 오류 진단 포함 완성본) */
(function () {
  const INQUIRY_STORAGE_KEY = 'moa_support_inquiries_v1';

  const FAQ_ITEMS = [
    {
      q: 'MoA는 무료로 이용할 수 있나요?',
      a: '기본 콘텐츠 탐색과 수어 PIP 플레이어 체험은 무료로 이용할 수 있습니다. 광고 배너 제거 및 4종 AI 수어 아바타 커스텀(크기·속도·불투명도 저장) 혜택은 월 3,990원 MoA Pass에서 제공됩니다.'
    },
    {
      q: '수어 아바타 위치나 크기를 바꿀 수 있나요?',
      a: '네. 플레이어 화면 위의 수어 아바타 창을 마우스로 드래그해 원하는 위치로 옮길 수 있으며, 우측 하단 모서리나 설정 패널에서 크기·불투명도·수어 속도를 조절할 수 있습니다.'
    },
    {
      q: '카카오 또는 구글 로그인 시 이메일이 꼭 필요한가요?',
      a: '아니요. MoA는 이메일 제공 동의 없이도 카카오 닉네임이나 구글 계정만으로 간편하게 로그인할 수 있습니다.'
    },
    {
      q: '구독을 해지하거나 로그아웃하면 어떻게 되나요?',
      a: '로그아웃 시 화면의 구독 혜택은 즉시 해제되며, 같은 계정으로 다시 로그인하면 DB에 저장된 기존 MoA Pass 구독 상태가 자동으로 복구됩니다.'
    }
  ];

  const LEGAL_CONTENT = {
    accessibility: {
      title: '배리어프리 접근성 기준',
      body: `
        <p>MoA는 농인·난청인 및 수어 학습자가 장벽 없이 영상 콘텐츠를 감상할 수 있도록 아래 접근성 기준을 준수합니다.</p>
        <ul>
          <li><strong>실시간 수어 PIP 오버레이:</strong> 영상 자막·음성을 AI 수어 아바타로 동시 통역</li>
          <li><strong>시인성 조절:</strong> 아바타 크기, 배경 불투명도, 재생 속도 사용자 맞춤 설정</li>
          <li><strong>키보드 접근성:</strong> 모달 열기/닫기(ESC) 및 주요 버튼 포커스 이동 지원</li>
        </ul>
      `
    },
    terms: {
      title: '이용약관 · 개인정보처리방침',
      body: `
        <p><strong>1. 서비스 성격</strong><br/>본 서비스는 AI 수어 아바타 기반 OTT 접근성 MVP 프로토타입으로, 실제 유료 결제는 발생하지 않습니다.</p>
        <p><strong>2. 수집하는 개인정보</strong><br/>소셜 로그인(Google·Kakao) 또는 이메일 가입 시 닉네임, 이메일(선택), 구독 여부, 수어 PIP 환경설정 값만 저장됩니다.</p>
        <p><strong>3. 보관 및 삭제</strong><br/>회원 탈퇴 또는 고객센터 1:1 문의를 통해 언제든지 계정 데이터 삭제를 요청할 수 있습니다.</p>
      `
    }
  };

  function injectStyles() {
    if (document.getElementById('moaSupportStyles')) return;
    const style = document.createElement('style');
    style.id = 'moaSupportStyles';
    style.textContent = `
      .moa-sup-backdrop {
        position: fixed; inset: 0; z-index: 10050;
        background: rgba(7, 9, 15, 0.82); backdrop-filter: blur(8px);
        display: none; align-items: center; justify-content: center; padding: 20px;
      }
      .moa-sup-backdrop.is-open { display: flex; }
      .moa-sup-card {
        width: 100%; max-width: 540px; max-height: 85vh; overflow-y: auto;
        background: #111625; border: 1px solid rgba(129, 140, 248, 0.35);
        border-radius: 20px; padding: 26px 24px; color: #f8fafc; position: relative;
        box-shadow: 0 24px 64px rgba(0,0,0,0.75);
      }
      .moa-sup-close {
        position: absolute; top: 16px; right: 16px; width: 32px; height: 32px;
        border-radius: 999px; border: 1px solid rgba(255,255,255,0.16);
        background: rgba(255,255,255,0.05); color: #e2e8f0; cursor: pointer;
      }
      .moa-sup-close:hover { background: rgba(99,102,241,0.35); }
      .moa-faq-item {
        border: 1px solid rgba(255,255,255,0.1); border-radius: 12px;
        margin-bottom: 10px; background: rgba(255,255,255,0.03); overflow: hidden;
      }
      .moa-faq-q {
        width: 100%; text-align: left; background: none; border: none; color: #f8fafc;
        padding: 14px 16px; font-size: 14px; font-weight: 700; cursor: pointer;
        display: flex; justify-content: space-between; align-items: center;
      }
      .moa-faq-a {
        display: none; padding: 0 16px 14px; font-size: 13.5px; color: #cbd5e1; line-height: 1.55;
      }
      .moa-faq-item.open .moa-faq-a { display: block; }
      .moa-sup-field {
        width: 100%; padding: 11px 12px; margin-bottom: 10px; border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.14); background: rgba(15,23,42,0.8);
        color: #f8fafc; font-size: 13.5px; box-sizing: border-box; font-family: inherit;
      }
      .moa-sup-submit {
        width: 100%; padding: 12px; border: none; border-radius: 10px;
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        color: #fff; font-size: 14px; font-weight: 700; cursor: pointer;
      }
      .moa-sup-msg { margin-top: 10px; font-size: 13px; color: #a5b4fc; min-height: 18px; }
      .moa-sup-history {
        margin-top: 16px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 12px;
      }
      .moa-sup-history-item {
        font-size: 12.5px; color: #cbd5e1; padding: 8px 10px; border-radius: 8px;
        background: rgba(255,255,255,0.03); margin-bottom: 6px;
      }
    `;
    document.head.appendChild(style);
  }

  function getModal() {
    let backdrop = document.getElementById('moaSupportBackdrop');
    if (backdrop) return backdrop;
    injectStyles();

    backdrop = document.createElement('div');
    backdrop.id = 'moaSupportBackdrop';
    backdrop.className = 'moa-sup-backdrop';
    backdrop.innerHTML = `
      <div class="moa-sup-card" role="dialog" aria-modal="true">
        <button type="button" class="moa-sup-close" id="moaSupCloseBtn" aria-label="닫기">✕</button>
        <div id="moaSupEyebrow" style="font-size:11.5px; font-weight:700; color:#818cf8; letter-spacing:0.04em;">MOA SUPPORT</div>
        <h2 id="moaSupTitle" style="margin:4px 0 14px; font-size:21px; color:#fff;">고객센터</h2>
        <div id="moaSupBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const close = () => backdrop.classList.remove('is-open');
    document.getElementById('moaSupCloseBtn')?.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    return backdrop;
  }

  function loadLocalInquiries() {
    try { return JSON.parse(localStorage.getItem(INQUIRY_STORAGE_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveLocalInquiry(item) {
    const list = loadLocalInquiries();
    list.unshift(item);
    try { localStorage.setItem(INQUIRY_STORAGE_KEY, JSON.stringify(list.slice(0, 20))); } catch (e) {}
  }

  function openFaqModal() {
    const modal = getModal();
    document.getElementById('moaSupEyebrow').textContent = 'FAQ';
    document.getElementById('moaSupTitle').textContent = '자주 묻는 질문';
    const body = document.getElementById('moaSupBody');
    body.innerHTML = FAQ_ITEMS.map((item, idx) => `
      <div class="moa-faq-item ${idx === 0 ? 'open' : ''}">
        <button type="button" class="moa-faq-q">
          <span>${item.q}</span>
          <span>▾</span>
        </button>
        <div class="moa-faq-a">${item.a}</div>
      </div>
    `).join('');

    body.querySelectorAll('.moa-faq-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.parentElement?.classList.toggle('open');
      });
    });
    modal.classList.add('is-open');
  }

  function openInquiryModal(typeLabel, titleText, placeholderText) {
    const modal = getModal();
    document.getElementById('moaSupEyebrow').textContent = typeLabel;
    document.getElementById('moaSupTitle').textContent = titleText;
    const body = document.getElementById('moaSupBody');

    const history = loadLocalInquiries().slice(0, 3);
    const historyHtml = history.length
      ? `<div class="moa-sup-history"><div style="font-size:12px; color:#94a3b8; margin-bottom:6px;">최근 접수 내역</div>${
          history.map((h) => `<div class="moa-sup-history-item"><strong>[${h.category}]</strong> ${h.subject} <span style="color:#64748b;">· ${h.createdAt}</span></div>`).join('')
        }</div>`
      : '';

    body.innerHTML = `
      <form id="moaSupForm">
        <input type="text" id="moaSupSubject" class="moa-sup-field" placeholder="제목 (예: 수어 번역이 어색한 구간이 있어요)" required />
        <input type="email" id="moaSupEmail" class="moa-sup-field" placeholder="답변받을 이메일 주소 (선택)" />
        <textarea id="moaSupContent" class="moa-sup-field" rows="4" placeholder="${placeholderText}" required></textarea>
        <button type="submit" class="moa-sup-submit">접수하기</button>
      </form>
      <div id="moaSupMsg" class="moa-sup-msg"></div>
      ${historyHtml}
    `;

    document.getElementById('moaSupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const subject = document.getElementById('moaSupSubject').value.trim();
      const email = document.getElementById('moaSupEmail').value.trim();
      const content = document.getElementById('moaSupContent').value.trim();
      const msg = document.getElementById('moaSupMsg');
      if (!subject || !content) return;

      const record = {
        category: titleText,
        subject,
        email: email || null,
        content,
        createdAt: new Date().toLocaleString('ko-KR')
      };

      const sb = window.moaSupabase || window.supabaseClient || window._supabase;
      let dbErrorMsg = '';
      if (sb && typeof sb.from === 'function') {
        try {
          const { error } = await sb.from('support_inquiries').insert({
            category: record.category,
            subject: record.subject,
            email: record.email,
            content: record.content
          });
          if (error) dbErrorMsg = error.message;
        } catch (err) {
          dbErrorMsg = err.message || String(err);
        }
      } else {
        dbErrorMsg = 'Supabase 클라이언트를 찾을 수 없습니다.';
      }

      saveLocalInquiry(record);
      msg.textContent = dbErrorMsg
        ? `⚠️ 로컬에는 저장됐지만 DB 저장 실패: ${dbErrorMsg}`
        : '✓ DB와 최근 내역에 정상적으로 접수되었습니다.';
      e.target.reset();
    });

    modal.classList.add('is-open');
  }

  function openLegalModal(key) {
    const info = LEGAL_CONTENT[key];
    if (!info) return;
    const modal = getModal();
    document.getElementById('moaSupEyebrow').textContent = 'POLICY';
    document.getElementById('moaSupTitle').textContent = info.title;
    document.getElementById('moaSupBody').innerHTML = `<div style="font-size:13.5px; color:#cbd5e1; line-height:1.65;">${info.body}</div>`;
    modal.classList.add('is-open');
  }

  function handleFooterAction(e) {
    const el = e.target.closest('.site-footer a, .site-footer button, footer a, footer button');
    if (!el) return;

    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const href = (el.getAttribute('href') || '').trim();

    if (text.includes('자주 묻는 질문') || text.includes('FAQ')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openFaqModal();
    } else if (text.includes('수어 번역 오류 제보')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openInquiryModal('ERROR REPORT', '수어 번역 오류 제보', '콘텐츠명, 시간대(예: 02:15), 어색하거나 잘못된 수어 표현을 적어주세요.');
    } else if (text.includes('1:1 고객 문의') || href.startsWith('mailto:')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openInquiryModal('1:1 INQUIRY', '1:1 고객 문의', '궁금한 점이나 불편 사항을 자세히 적어주세요.');
    } else if (text.includes('OTT') && text.includes('제휴')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openInquiryModal('PARTNERSHIP', 'OTT · 방송사 API 제휴 문의', '소속 기관/기업명과 제휴 목적, 희망 일정을 적어주세요.');
    } else if (text.includes('공공') || text.includes('교육기관')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openInquiryModal('B2G / B2E', '공공 · 교육기관 도입 문의', '기관명, 예상 이용 인원, 도입 희망 일정을 적어주세요.');
    } else if (text.includes('배리어프리 접근성 기준')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openLegalModal('accessibility');
    } else if (text.includes('이용약관') || text.includes('개인정보처리방침')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openLegalModal('terms');
    }
  }

  function bindFooterLinks() {
    document.addEventListener('click', handleFooterAction, true);
  }

  window.moaOpenSupport = { openFaqModal, openInquiryModal, openLegalModal };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindFooterLinks);
  } else {
    bindFooterLinks();
  }
})();
