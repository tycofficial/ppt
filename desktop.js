(() => {
  'use strict';
  const get = (id) => document.getElementById(id);
  const dialog = get('download-window');
  const task = get('task-switch');
  const menu = get('start-panel');
  const start = get('start-button');
  const clock = get('clock');
  let lastSize = 0;

  function setMenu(open) {
    menu.hidden = !open;
    start.setAttribute('aria-expanded', String(open));
    if (open) get('menu-open').focus();
  }

  function showDialog() {
    setMenu(false);
    dialog.hidden = false;
    task.hidden = false;
    task.classList.add('active');
    task.setAttribute('aria-label', '最小化文件下载窗口');
    dialog.focus({ preventScroll: true });
  }

  function minimize() {
    dialog.hidden = true;
    task.classList.remove('active');
    task.setAttribute('aria-label', '还原文件下载窗口');
    task.focus({ preventScroll: true });
  }

  get('desktop-shortcut').addEventListener('click', showDialog);
  get('menu-open').addEventListener('click', showDialog);
  get('minimize').addEventListener('click', minimize);
  task.addEventListener('click', () => dialog.hidden ? showDialog() : minimize());
  start.addEventListener('click', () => setMenu(menu.hidden));
  get('close-window').addEventListener('click', () => {
    if (!get('cancel').hidden) get('cancel').click();
    dialog.hidden = true;
    task.hidden = true;
    get('desktop-shortcut').focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', (event) => {
    if (!menu.hidden && !menu.contains(event.target) && !start.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      setMenu(false);
      start.focus();
    }
  });

  function tick() {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    clock.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
    clock.dateTime = clock.textContent;
    clock.title = now.toLocaleDateString('zh-CN', { year:'numeric', month:'long', day:'numeric', weekday:'long' });
    setTimeout(tick, (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 20);
  }
  tick();

  async function refreshInfo() {
    try {
      const response = await fetch(document.body.dataset.fileInfo, { cache: 'no-cache' });
      if (!response.ok) return;
      const file = await response.json();
      if (Number.isInteger(file.pages) && file.pages > 0) get('page-count').textContent = file.pages + ' 页';
      if (Number.isSafeInteger(file.size) && file.size > 0) {
        lastSize = file.size;
        const ready = get('download').textContent === '下载文件' && !get('download').disabled;
        if (ready) get('received').textContent = '0 MB / ' + (lastSize / 1048576).toFixed(1) + ' MB';
      }
    } catch {
      // The main action reports actionable network errors when a transfer is requested.
    }
  }
  refreshInfo();
})();
