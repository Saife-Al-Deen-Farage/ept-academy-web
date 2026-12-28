/* ==========================================================================
   EPT Academy — Standalone Zero-Dependency Presentation Engine
   Works smoothly offline (file://) and over HTTP (Google Meet tab sharing)
   Features: RTL Keyboard Nav | Scaling 16:9 Stage | Grid | Notes | Sync Window
   ========================================================================== */
(function () {
  'use strict';

  const STAGE_W = 1280;
  const STAGE_H = 720;

  const deckId = document.body.getAttribute('data-deck-id') || 'ept-deck';
  const deckTitle = document.body.getAttribute('data-deck-title') || 'EPT Academy Deck';
  const presSlug = document.body.getAttribute('data-pres-slug') || 'intensive-diploma';
  const urlParams = new URLSearchParams(window.location.search);
  const isPresenter = urlParams.get('presenter') === '1';
  const isEmbed = urlParams.get('embed') === '1';
  const forceNoDownload = urlParams.get('nodownload') === '1';

  // Web platform access gate & download guard (skipped on file:// and local QA port 4179)
  let noDownload = forceNoDownload;
  if (window.location.protocol !== 'file:' && window.location.port !== '4179') {
    let grant = null;
    try {
      const raw = sessionStorage.getItem('ept_pres_grant_' + presSlug);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.granted && (Date.now() - (parsed.ts || 0)) < 12 * 60 * 60 * 1000) {
          grant = parsed;
        }
      }
    } catch (e) {
      grant = null;
    }
    if (!grant) {
      window.location.replace('/presentations/' + encodeURIComponent(presSlug));
      return;
    }
    if (!grant.isAdmin && !grant.allowDownload) {
      noDownload = true;
    }
  }

  if (noDownload) {
    document.body.classList.add('no-print-allowed');
    window.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'p' || ev.key === 'P')) {
        ev.preventDefault();
      }
    }, true);
  }

  const slides = Array.from(document.querySelectorAll('.slide'));
  const total = slides.length;
  if (!total) return;

  let current = 0;
  let timerSeconds = 0;
  let timerRunning = false;
  let timerHandle = null;

  // Cross-tab sync (BroadcastChannel + localStorage fallback for file://)
  let bc = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('ept-deck-' + deckId);
    }
  } catch (e) {
    bc = null;
  }

  function broadcastSlide(idx) {
    const payload = { deckId: deckId, index: idx, ts: Date.now() };
    try {
      if (bc) bc.postMessage(payload);
    } catch (e) {}
    try {
      localStorage.setItem('ept-deck-sync-' + deckId, JSON.stringify(payload));
    } catch (e) {}
  }

  function listenSync(onChange) {
    if (bc) {
      bc.onmessage = function (ev) {
        if (ev.data && ev.data.deckId === deckId && typeof ev.data.index === 'number') {
          onChange(ev.data.index);
        }
      };
    }
    window.addEventListener('storage', function (ev) {
      if (ev.key === 'ept-deck-sync-' + deckId && ev.newValue) {
        try {
          const data = JSON.parse(ev.newValue);
          if (typeof data.index === 'number') onChange(data.index);
        } catch (e) {}
      }
    });
  }

  function parseInitialSlide() {
    const m = window.location.hash.match(/slide-(\d+)/i);
    if (m) {
      const idx = parseInt(m[1], 10) - 1;
      if (idx >= 0 && idx < total) return idx;
    }
    return 0;
  }

  function formatTimer(secs) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function toggleTimer(onTick) {
    if (timerRunning) {
      timerRunning = false;
      clearInterval(timerHandle);
      timerHandle = null;
    } else {
      timerRunning = true;
      timerHandle = setInterval(function () {
        timerSeconds += 1;
        if (onTick) onTick();
      }, 1000);
    }
    if (onTick) onTick();
  }

  /* ------------------------------------------------------------------
     Dedicated Presenter Dashboard (?presenter=1)
     ------------------------------------------------------------------ */
  if (isPresenter) {
    document.body.classList.add('presenter-mode');
    document.title = 'ملاحظات المحاضر — ' + deckTitle;

    const data = slides.map(function (el, i) {
      return {
        num: i + 1,
        title: el.getAttribute('data-title') || 'شريحة ' + (i + 1),
        time: el.getAttribute('data-time') || '2–3 دقائق',
        notes: el.getAttribute('data-notes') || 'لا توجد ملاحظات مسجلة لهذه الشريحة.',
        hasDemo: el.getAttribute('data-demo') === 'true',
        demoTip: el.getAttribute('data-demo-tip') || '',
      };
    });

    document.body.innerHTML =
      '<div class="presenter-shell">' +
      '  <div class="presenter-top">' +
      '    <div>' +
      '      <div style="font-size:13px;color:#f6bc33;font-weight:800;">لوحة المحاضر المتزامنة — <span dir="ltr" class="ltr">Eng. Seif El-Din</span></div>' +
      '      <div style="font-size:20px;font-weight:900;">' + deckTitle + '</div>' +
      '    </div>' +
      '    <div class="flex-row">' +
      '      <span id="p-timer" class="timer-pill" dir="ltr">00:00</span>' +
      '      <button class="ctrl-btn ctrl-btn--gold" id="p-timer-btn">▶ تشغيل المؤقت</button>' +
      '      <button class="ctrl-btn" id="p-open-audience" style="background:rgba(255,255,255,0.12)">🖥️ فتح تبويب العرض</button>' +
      '      <a class="ctrl-btn" href="index.html" style="background:rgba(255,255,255,0.08)">🏠 الرئيسية</a>' +
      '    </div>' +
      '  </div>' +
      '  <div class="presenter-grid">' +
      '    <div class="presenter-card">' +
      '      <div class="flex-row justify-between">' +
      '        <span class="pill pill--gold" id="p-slide-badge">شريحة 1 / ' + total + '</span>' +
      '        <span class="pill pill--navy" id="p-slide-time">الزمن المقترح: —</span>' +
      '      </div>' +
      '      <h2 id="p-slide-title" style="font-size:26px;font-weight:900;margin-top:12px;color:#f6bc33;"></h2>' +
      '      <div id="p-demo-alert" class="demo-alert-box" style="display:none;margin-top:12px;"></div>' +
      '      <div class="presenter-notes-big" id="p-notes"></div>' +
      '    </div>' +
      '    <div class="flex-col" style="gap:14px;">' +
      '      <div class="presenter-card">' +
      '        <div style="font-size:13px;color:#94a3b8;font-weight:800;">الشريحة القادمة</div>' +
      '        <div id="p-next-title" style="font-size:19px;font-weight:800;margin-top:6px;color:#ffffff;">—</div>' +
      '        <div style="font-size:13px;color:#cbd5e1;margin-top:12px;line-height:1.6;">' +
      '          💡 نصيحة <span dir="ltr" class="ltr">Google Meet</span>: شارك <strong>تبويب العرض فقط</strong> ليرى الطلاب الشرائح صافية، واترك هذه النافذة أمامك!' +
      '        </div>' +
      '      </div>' +
      '      <div class="presenter-card flex-col">' +
      '        <div class="flex-row" style="justify-content:center;">' +
      '          <button class="ctrl-btn" id="p-prev" style="background:#1e3a8a;padding:12px 24px;font-size:16px;">→ السابق</button>' +
      '          <button class="ctrl-btn ctrl-btn--gold" id="p-next" style="padding:12px 28px;font-size:16px;">التالي ←</button>' +
      '        </div>' +
      '        <div style="max-height:280px;overflow-y:auto;margin-top:8px;display:flex;flex-direction:column;gap:6px;" id="p-list"></div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    const pList = document.getElementById('p-list');
    data.forEach(function (item, idx) {
      const btn = document.createElement('button');
      btn.className = 'grid-thumb';
      btn.style.padding = '8px 12px';
      const demoMark = item.hasDemo ? '<span class="secret-demo-dot" style="margin-inline:4px 0;animation:none;" title="وقت عملي"></span>' : '';
      btn.innerHTML = '<div class="grid-thumb-num"><span>#' + item.num + demoMark + '</span><span>' + item.time + '</span></div><div style="font-size:13.5px;font-weight:700;">' + item.title + '</div>';
      btn.addEventListener('click', function () {
        setPresenterSlide(idx, true);
      });
      pList.appendChild(btn);
    });

    function renderPresenter() {
      const item = data[current];
      const next = data[current + 1];
      document.getElementById('p-slide-badge').textContent = 'شريحة ' + item.num + ' / ' + total;
      document.getElementById('p-slide-time').textContent = 'الوقت المقترح: ' + item.time;
      document.getElementById('p-slide-title').textContent = item.title;
      document.getElementById('p-notes').textContent = item.notes;
      const demoAlert = document.getElementById('p-demo-alert');
      if (item.hasDemo) {
        demoAlert.style.display = 'block';
        demoAlert.innerHTML = '<div class="demo-alert-title">⚡ يلا وقت الشرح العملي دلوقتي! <span dir="ltr" class="ltr">(Live Demo)</span></div><div>' + (item.demoTip || 'افتح الأداة وطبّق مع الطلاب مباشرة الآن.') + '</div>';
      } else {
        demoAlert.style.display = 'none';
      }
      document.getElementById('p-next-title').textContent = next ? ('#' + next.num + ' — ' + next.title + (next.hasDemo ? ' ⚡' : '')) : '🏁 نهاية المحاضرة';
      Array.from(pList.children).forEach(function (el, i) {
        el.classList.toggle('is-current', i === current);
      });
      const activeBtn = pList.children[current];
      if (activeBtn) activeBtn.scrollIntoView({ block: 'nearest' });
    }

    function updatePTimer() {
      document.getElementById('p-timer').textContent = formatTimer(timerSeconds);
      document.getElementById('p-timer-btn').textContent = timerRunning ? '⏸ إيقاف مؤقت' : '▶ تشغيل المؤقت';
    }

    function setPresenterSlide(idx, sync) {
      current = Math.max(0, Math.min(total - 1, idx));
      renderPresenter();
      if (sync) broadcastSlide(current);
    }

    document.getElementById('p-prev').addEventListener('click', function () { setPresenterSlide(current - 1, true); });
    document.getElementById('p-next').addEventListener('click', function () { setPresenterSlide(current + 1, true); });
    document.getElementById('p-timer-btn').addEventListener('click', function () { toggleTimer(updatePTimer); });
    document.getElementById('p-open-audience').addEventListener('click', function () {
      const url = window.location.pathname + '#slide-' + (current + 1);
      window.open(url, 'ept_audience_' + deckId, 'width=1280,height=740');
    });

    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft' || ev.key === ' ' || ev.key === 'PageDown') {
        ev.preventDefault();
        setPresenterSlide(current + 1, true);
      } else if (ev.key === 'ArrowRight' || ev.key === 'PageUp' || ev.key === 'Backspace') {
        ev.preventDefault();
        setPresenterSlide(current - 1, true);
      }
    });

    listenSync(function (idx) {
      if (idx !== current) setPresenterSlide(idx, false);
    });

    current = parseInitialSlide();
    renderPresenter();
    return;
  }

  /* ------------------------------------------------------------------
     Standard Audience Presentation Mode
     ------------------------------------------------------------------ */
  const stage = document.querySelector('.slide-stage');
  const progressFill = document.createElement('div');
  progressFill.className = 'slide-progress-fill';
  const progressTrack = document.createElement('div');
  progressTrack.className = 'slide-progress-track';
  progressTrack.appendChild(progressFill);
  stage.appendChild(progressTrack);

  // Inject slide footer counters + subtle secret emerald demo dot (invisible to students as text)
  slides.forEach(function (el, idx) {
    const f = el.querySelector('.slide-footer');
    if (f) {
      const rightWrap = document.createElement('span');
      rightWrap.style.display = 'inline-flex';
      rightWrap.style.alignItems = 'center';
      rightWrap.style.gap = '2px';
      if (el.getAttribute('data-demo') === 'true') {
        const dot = document.createElement('span');
        dot.className = 'secret-demo-dot';
        dot.title = '⚡ وقت العملي: ' + (el.getAttribute('data-demo-tip') || 'تطبيق مباشر');
        rightWrap.appendChild(dot);
      }
      const c = document.createElement('span');
      c.dir = 'ltr';
      c.style.fontWeight = '800';
      c.textContent = (idx + 1) + ' / ' + total;
      rightWrap.appendChild(c);
      f.appendChild(rightWrap);
    }
  });

  // Floating Control Bar
  const controls = document.createElement('nav');
  controls.className = 'deck-controls';
  controls.setAttribute('aria-label', 'أدوات التحكم بالعرض');
  controls.innerHTML =
    (isEmbed ? '' : '<a class="ctrl-btn" href="index.html" title="العودة للبوابة الرئيسية">🏠 الرئيسية</a><span class="ctrl-sep"></span>') +
    '<button class="ctrl-btn" id="btn-prev" title="الشريحة السابقة (سهم يمين)">→ السابق</button>' +
    '<span class="ctrl-counter" id="ctrl-counter">1 / ' + total + '</span>' +
    '<button class="ctrl-btn ctrl-btn--gold" id="btn-next" title="الشريحة التالية (سهم يسار أو مسافة)">التالي ←</button>' +
    '<span class="ctrl-sep"></span>' +
    '<button class="ctrl-btn" id="btn-grid" title="خريطة الشرائح (G)">⊞ الشرائح</button>' +
    '<button class="ctrl-btn" id="btn-notes" title="ملاحظات المحاضر (N)">📝 ملاحظات</button>' +
    (noDownload ? '' : '<button class="ctrl-btn" id="btn-presenter" title="فتح نافذة المحاضر المتزامنة">🎙️ المحاضر</button>') +
    '<button class="ctrl-btn" id="btn-timer" title="مؤقت المحاضرة (T)" dir="ltr">⏱ 00:00</button>' +
    '<button class="ctrl-btn" id="btn-fs" title="ملء الشاشة (F)">⛶</button>' +
    (noDownload ? '' : '<button class="ctrl-btn" id="btn-print" title="حفظ كملف PDF / طباعة">🖨️ PDF</button>');
  document.body.appendChild(controls);

  // Speaker Notes Drawer
  const notesDrawer = document.createElement('aside');
  notesDrawer.className = 'notes-drawer';
  notesDrawer.id = 'notes-drawer';
  notesDrawer.innerHTML =
    '<div class="notes-drawer-head">' +
    '  <div>' +
    '    <div style="font-size:12px;color:#f6bc33;font-weight:800;">Notes — <span dir="ltr" class="ltr">Eng. Seif El-Din</span></div>' +
    '    <div id="nd-title" style="font-size:15px;font-weight:800;margin-top:2px;"></div>' +
    '  </div>' +
    '  <div class="flex-row">' +
    '    <span id="nd-time" class="pill pill--gold-soft" style="font-size:11.5px;"></span>' +
    '    <button class="ctrl-btn" id="nd-close" style="font-size:16px;">✕</button>' +
    '  </div>' +
    '</div>' +
    '<div id="nd-demo-alert" class="demo-alert-box" style="display:none;"></div>' +
    '<div class="notes-content" id="nd-body"></div>' +
    '<div style="font-size:11.5px;color:#94a3b8;border-top:1px solid rgba(255,255,255,0.1);padding-top:8px;">اختصارات: <span class="ltr">N</span> ملاحظات · <span class="ltr">G</span> الشرائح · <span class="ltr">F</span> ملء الشاشة · <span class="ltr">Space / ←</span> التالي</div>';
  document.body.appendChild(notesDrawer);

  // Grid Overview Modal
  const gridModal = document.createElement('div');
  gridModal.className = 'grid-modal';
  gridModal.id = 'grid-modal';
  gridModal.innerHTML =
    '<div class="grid-modal-head">' +
    '  <div>' +
    '    <div style="font-size:13px;color:#f6bc33;font-weight:800;">' + deckTitle + '</div>' +
    '    <h2 style="font-size:24px;font-weight:900;">خريطة الشرائح (' + total + ' شريحة)</h2>' +
    '  </div>' +
    '  <button class="ctrl-btn ctrl-btn--gold" id="gm-close" style="padding:8px 18px;font-size:14px;">✕ إغلاق</button>' +
    '</div>' +
    '<div class="grid-modal-list" id="gm-list"></div>';
  document.body.appendChild(gridModal);

  const gmList = document.getElementById('gm-list');
  slides.forEach(function (el, idx) {
    const btn = document.createElement('button');
    btn.className = 'grid-thumb';
    btn.innerHTML =
      '<div class="grid-thumb-num"><span>شريحة ' + (idx + 1) + '</span><span>' + (el.getAttribute('data-time') || '') + '</span></div>' +
      '<div class="grid-thumb-title">' + (el.getAttribute('data-title') || 'شريحة ' + (idx + 1)) + '</div>';
    btn.addEventListener('click', function () {
      goTo(idx, true);
      gridModal.classList.remove('is-open');
    });
    gmList.appendChild(btn);
  });

  function fitStage() {
    const vw = window.innerWidth;
    const vh = window.innerHeight - 62;
    const padX = 16;
    const padY = 14;
    const scale = Math.min((vw - padX) / STAGE_W, (vh - padY) / STAGE_H);
    stage.style.transform = 'scale(' + Math.max(0.25, scale) + ')';
  }

  function updateNotes() {
    const el = slides[current];
    const hasDemo = el.getAttribute('data-demo') === 'true';
    const demoTip = el.getAttribute('data-demo-tip') || '';
    document.getElementById('nd-title').textContent = (current + 1) + '. ' + (el.getAttribute('data-title') || '');
    document.getElementById('nd-time').textContent = el.getAttribute('data-time') || '2 دقيقة';
    document.getElementById('nd-body').textContent = el.getAttribute('data-notes') || 'لا توجد ملاحظات لهذه الشريحة.';
    const ndDemo = document.getElementById('nd-demo-alert');
    if (ndDemo) {
      if (hasDemo) {
        ndDemo.style.display = 'block';
        ndDemo.innerHTML = '<div class="demo-alert-title">⚡ يلا وقت الشرح العملي دلوقتي!</div><div>' + (demoTip || 'افتح الأداة وطبّق مع الطلاب مباشرة الآن.') + '</div>';
      } else {
        ndDemo.style.display = 'none';
      }
    }
    const notesBtn = document.getElementById('btn-notes');
    if (notesBtn) notesBtn.classList.toggle('has-demo-cue', hasDemo);
  }

  function updateTimerBtn() {
    document.getElementById('btn-timer').textContent = (timerRunning ? '⏸ ' : '⏱ ') + formatTimer(timerSeconds);
  }

  function goTo(idx, shouldBroadcast) {
    const target = Math.max(0, Math.min(total - 1, idx));
    current = target;
    slides.forEach(function (el, i) {
      el.classList.toggle('is-active', i === current);
    });
    Array.from(gmList.children).forEach(function (el, i) {
      el.classList.toggle('is-current', i === current);
    });
    document.getElementById('ctrl-counter').textContent = (current + 1) + ' / ' + total;
    progressFill.style.width = ((current + 1) / total) * 100 + '%';
    updateNotes();
    try {
      history.replaceState(null, '', '#slide-' + (current + 1));
    } catch (e) {}
    if (shouldBroadcast) broadcastSlide(current);
  }

  function toggleFS() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(function () {});
    } else {
      document.exitFullscreen && document.exitFullscreen().catch(function () {});
    }
  }

  // Event wiring
  document.getElementById('btn-prev').addEventListener('click', function () { goTo(current - 1, true); });
  document.getElementById('btn-next').addEventListener('click', function () { goTo(current + 1, true); });
  document.getElementById('btn-grid').addEventListener('click', function () { gridModal.classList.toggle('is-open'); });
  document.getElementById('gm-close').addEventListener('click', function () { gridModal.classList.remove('is-open'); });
  document.getElementById('btn-notes').addEventListener('click', function () { notesDrawer.classList.toggle('is-open'); });
  document.getElementById('nd-close').addEventListener('click', function () { notesDrawer.classList.remove('is-open'); });
  document.getElementById('btn-timer').addEventListener('click', function () { toggleTimer(updateTimerBtn); });
  document.getElementById('btn-fs').addEventListener('click', toggleFS);
  const printBtn = document.getElementById('btn-print');
  if (printBtn) printBtn.addEventListener('click', function () { if (!noDownload) window.print(); });
  const presenterBtn = document.getElementById('btn-presenter');
  if (presenterBtn) {
    presenterBtn.addEventListener('click', function () {
      const base = window.location.href.split('#')[0].split('?')[0];
      window.open(base + '?presenter=1#slide-' + (current + 1), 'ept_presenter_' + deckId, 'width=1140,height=720');
    });
  }

  window.addEventListener('resize', fitStage);
  window.addEventListener('hashchange', function () {
    const target = parseInitialSlide();
    if (target !== current) goTo(target, false);
  });

  window.addEventListener('keydown', function (ev) {
    if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
    if (ev.key === 'Escape') {
      notesDrawer.classList.remove('is-open');
      gridModal.classList.remove('is-open');
      return;
    }
    if (ev.key === 'ArrowLeft' || ev.key === ' ' || ev.key === 'PageDown' || ev.key === 'Enter') {
      if (gridModal.classList.contains('is-open')) return;
      ev.preventDefault();
      goTo(current + 1, true);
    } else if (ev.key === 'ArrowRight' || ev.key === 'PageUp' || ev.key === 'Backspace') {
      if (gridModal.classList.contains('is-open')) return;
      ev.preventDefault();
      goTo(current - 1, true);
    } else if (ev.key === 'Home') {
      goTo(0, true);
    } else if (ev.key === 'End') {
      goTo(total - 1, true);
    } else if (ev.key === 'n' || ev.key === 'N' || ev.key === 'ى') {
      notesDrawer.classList.toggle('is-open');
    } else if (ev.key === 'g' || ev.key === 'G' || ev.key === 'ل') {
      gridModal.classList.toggle('is-open');
    } else if (ev.key === 'f' || ev.key === 'F' || ev.key === 'ب') {
      toggleFS();
    } else if (ev.key === 't' || ev.key === 'T' || ev.key === 'ف') {
      toggleTimer(updateTimerBtn);
    }
  });

  // Subtle touch swipe
  let touchX = null;
  stage.addEventListener('touchstart', function (ev) {
    if (ev.touches.length === 1) touchX = ev.touches[0].clientX;
  }, { passive: true });
  stage.addEventListener('touchend', function (ev) {
    if (touchX === null || ev.changedTouches.length !== 1) return;
    const dx = ev.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 55) {
      // RTL: swipe right -> next, swipe left -> prev
      goTo(dx > 0 ? current + 1 : current - 1, true);
    }
  }, { passive: true });

  listenSync(function (idx) {
    if (idx !== current) goTo(idx, false);
  });

  fitStage();
  goTo(parseInitialSlide(), false);
})();
