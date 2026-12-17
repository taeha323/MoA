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
