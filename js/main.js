/* FitZone: progressive enhancement; все упражнения и программы уже есть в HTML. */
(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  document.documentElement.classList.add('has-js');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const validHash = (re) => re.test(location.hash) ? location.hash.slice(1) : '';
  const safeFocus = (element) => { if (element) element.focus({ preventScroll: true }); };

  /* Bootstrap Collapse + запомненное намерение. Если кнопка или Escape нажаты
     во время перехода, компонент применит последнее действие после события. */
  const menu = $('#site-nav'), menuButton = $('.menu-toggle');
  if (menu && menuButton) {
    const collapse = window.bootstrap?.Collapse
      ? bootstrap.Collapse.getOrCreateInstance(menu,{toggle:false}) : null;
    let wanted = false, restoreFocus = false;
    const settle = () => {
      menuButton.setAttribute('aria-expanded',String(wanted));
      if (!collapse) {
        menu.classList.toggle('show',wanted);
        if (wanted) safeFocus($('.nav-links a',menu));
        else if (restoreFocus) safeFocus(menuButton);
        return;
      }
      if (menu.classList.contains('collapsing')) return;
      const shown = menu.classList.contains('show');
      if (wanted && !shown) collapse.show();
      else if (!wanted && shown) collapse.hide();
    };
    menuButton.addEventListener('click',() => {
      wanted = !wanted;
      restoreFocus = !wanted;
      settle();
    });
    menu.addEventListener('shown.bs.collapse',() => {
      if (wanted) safeFocus($('.nav-links a',menu));
      else settle();
    });
    menu.addEventListener('hidden.bs.collapse',() => {
      if (wanted) settle();
      else if (restoreFocus) { safeFocus(menuButton); restoreFocus = false; }
    });
    document.addEventListener('keydown',event => {
      if (event.key !== 'Escape' || !wanted || $('.modal.show')) return;
      event.preventDefault();
      wanted = false; restoreFocus = true;
      safeFocus(menuButton);
      settle();
    });
  }

  const filters = $('#filters');
  if (filters) {
    const entries = $$('.entry');
    const q = $('#q'), gear = $('#gear'), group = $('#group');
    const clear = $('#clear'), empty = $('#empty-result'), total = $('#results-count');
    const norm = (s) => s.toLocaleLowerCase('ru').replace(/ё/g,'е').trim().replace(/\s+/g,' ');
    const searchable = new Map(entries.map(e => [e, norm(e.dataset.search)]));
    const update = () => {
      const words = norm(q.value).split(' ').filter(Boolean);
      let count = 0;
      for (const e of entries) {
        const hit = (!gear.value || e.dataset.gear === gear.value)
          && (!group.value || e.dataset.group === group.value)
          && words.every(word => searchable.get(e).includes(word));
        e.hidden = !hit;
        if (hit) count++;
      }
      total.textContent = 'Найдено: ' + count + ' из ' + entries.length;
      empty.hidden = count !== 0;
      clear.disabled = !q.value && !gear.value && !group.value;
    };
    const reset = (focus = true) => {
      q.value = ''; gear.value = ''; group.value = '';
      update();
      if (focus) safeFocus(q);
    };
    const urlGear = new URL(location.href).searchParams.get('gear');
    if ([...gear.options].some(o => o.value === urlGear)) gear.value = urlGear;
    q.addEventListener('input', update);
    gear.addEventListener('change', update);
    group.addEventListener('change', update);
    filters.addEventListener('submit', event => { event.preventDefault(); update(); });
    clear.addEventListener('click', () => reset());
    $('#empty-reset').addEventListener('click', () => reset());
    update();

    const modEl = $('#tech-modal');
    if (modEl && window.bootstrap?.Modal) {
      const modal = new bootstrap.Modal(modEl);
      let trigger = null;
      const open = (entry) => {
        if (!entry) return;
        if (entry.hidden) reset(false);
        trigger = $('.entry-open', entry);
        const img = $('img',entry);
        const title = $('.entry-title',entry).textContent;
        $('#tech-title').textContent = title;
        $('#tech-index').textContent = 'Техника движения / ' + $('.ex-num',entry).textContent;
        $('#tech-meta').textContent = $('.entry-meta',entry).textContent.replace('/',' · ');
        const content = $('.tech-source',entry);
        const media = $('.entry-specimen',content);
        const frameList = $('#tech-frames'), toggle = $('.specimen-switch',modEl);
        const frames = media ? $$('.specimen-frame',media).map(node => node.cloneNode(true)) : [];
        if (!frames.length) {
          const figure = document.createElement('figure');
          figure.className = 'specimen-frame specimen-fallback';
          figure.append(img.cloneNode(true));
          frames.push(figure);
        }
        const labels = frames.map(frame => $('figcaption',frame)?.textContent || 'Схема движения');
        frames.forEach((frame,i) => {
          const picture = $('img',frame);
          picture.removeAttribute('loading');
          picture.alt = title + ': ' + labels[i].toLowerCase();
          frame.toggleAttribute('data-phase-current',i === 0);
        });
        frameList.replaceChildren(...frames);
        toggle.replaceChildren();
        const buttons = frames.length > 1 ? labels.map((label,i) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = label;
          button.setAttribute('aria-pressed',String(i === 0));
          button.addEventListener('click',() => {
            frames.forEach((frame,j) => frame.toggleAttribute('data-phase-current',j === i));
            buttons.forEach((control,j) => control.setAttribute('aria-pressed',String(j === i)));
          });
          return button;
        }) : [];
        toggle.replaceChildren(...buttons);
        const attribution = media && $('.repdb-credit',media)?.cloneNode(true);
        $('#tech-credit').replaceChildren(...(attribution ? [attribution] : []));
        $('#tech-copy').replaceChildren(...[...content.children].filter(node => node !== media).map(node => node.cloneNode(true)));
        modal.show(trigger);
      };
      entries.forEach(e => {
        const summary = $('.entry-open',e);
        summary.setAttribute('aria-haspopup','dialog');
        summary.setAttribute('aria-controls','tech-modal');
        summary.addEventListener('click', event => { event.preventDefault(); open(e); });
      });
      modEl.addEventListener('shown.bs.modal', () => safeFocus($('.close-tech',modEl)));
      modEl.addEventListener('hidden.bs.modal', () => {
        if (validHash(/^#ex-[a-z]+$/)) {
          const url = new URL(location.href); url.hash = '';
          try { history.replaceState(history.state,'',url.href); } catch { /* file:// с ограниченной историей */ }
        }
        safeFocus(trigger);
      });
      const openFromHash = () => {
        const id = validHash(/^#ex-[a-z]+$/);
        if (id) open(entries.find(e => e.id === id));
      };
      window.addEventListener('hashchange',openFromHash);
      openFromHash();
    }
  }

  const picker = $('.plan-picker');
  if (picker) {
    const sheets = $$('.plan-sheet'), choices = $$('.plan-choice',picker);
    const getSelectedID = () => validHash(/^#plan-(body|dumbbells|band)$/) || 'plan-body';
    const select = (id, fromChoice = false) => {
      for (const sheet of sheets) sheet.hidden = sheet.id !== id;
      choices.forEach(a => {
        if (a.hash === '#' + id) a.setAttribute('aria-current','true');
        else a.removeAttribute('aria-current');
      });
      if (fromChoice) {
        const sheet = document.getElementById(id);
        const heading = $('h2',sheet); heading.tabIndex = -1;
        safeFocus(heading);
        if (matchMedia('(max-width:767.98px)').matches) sheet.scrollIntoView({block:'start'});
      }
    };
    choices.forEach(a => a.addEventListener('click',event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button!==0) return;
      event.preventDefault();
      const id = a.hash.slice(1);
      if (location.hash !== a.hash) {
        try { history.pushState(null,'',a.hash); }
        catch { location.hash = a.hash; }
      }
      select(id,true);
    }));
    window.addEventListener('hashchange', () => select(getSelectedID()));
    select(getSelectedID());

    for (const sheet of sheets) {
      const boxes = $$('input[data-done]',sheet);
      const counter = $('.progress-count',sheet), reset = $('.reset-marks',sheet);
      const storageKey = 'FitZone.1.' + location.pathname + '.' + sheet.dataset.plan;
      /* В file:// постоянство хранилища зависит от браузера. Если оно запрещено, отметки всё равно работают. */
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
        if (Array.isArray(saved)) boxes.forEach(b => { b.checked = saved.includes(b.dataset.done); });
      } catch { /* локальный журнал работает и без хранилища */ }
      const updateMarks = (save = true) => {
        const checked = boxes.filter(b => b.checked);
        for (const b of boxes) b.closest('.move-row').classList.toggle('is-done',b.checked);
        counter.textContent = 'Выполнено: ' + checked.length + ' из ' + boxes.length;
        reset.disabled = checked.length === 0;
        if (save) {
          try { sessionStorage.setItem(storageKey,JSON.stringify(checked.map(b => b.dataset.done))); }
          catch { /* память документа остаётся доступной */ }
        }
      };
      boxes.forEach(b => b.addEventListener('change', () => updateMarks()));
      reset.addEventListener('click',() => { boxes.forEach(b => { b.checked = false; }); updateMarks(); safeFocus(boxes[0]); });
      $('.print-plan',sheet).addEventListener('click',() => window.print());
      updateMarks(false);
    }
  }

  /* Единственный источник фазы — текущая геометрия сцены; возврат не проигрывает очередь анимаций. */
  const study = $('#motion-study');
  if (study) {
    const plate = $('.study-figure',study), frames = $$('.frame',plate);
    let scheduled = false;
    const draw = () => {
      scheduled = false;
      if (reduced.matches) {
        plate.style.removeProperty('--phase-position');
        frames.forEach(f => { f.removeAttribute('data-current'); f.style.removeProperty('--zoom'); });
        plate.dataset.progress = 'static';
        return;
      }
      const r = study.getBoundingClientRect();
      const vh = document.documentElement.clientHeight;
      const t = Math.max(0,Math.min(1,(vh*.76-r.top)/(Math.max(230, Math.min(r.height*.88, vh*.65)))));
      plate.style.setProperty('--phase-position', (t*100).toFixed(2)+'%');
      plate.dataset.progress = t.toFixed(3);
      frames.forEach((f,i) => {
        f.toggleAttribute('data-current',Math.round(t*2) === i);
        const weight = Math.max(0,1-Math.abs(t*2-i));
        f.style.setProperty('--zoom', (1 + weight*.095).toFixed(3));
      });
    };
    const requestDraw = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(draw); } };
    window.addEventListener('scroll',requestDraw,{passive:true});
    window.addEventListener('resize',requestDraw);
    reduced.addEventListener('change',requestDraw);
    window.addEventListener('load',requestDraw);
    if (document.fonts?.ready) document.fonts.ready.then(requestDraw);
    draw();
  }
})();

