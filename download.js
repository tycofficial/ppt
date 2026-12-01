(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const download = byId('download');
  const cancel = byId('cancel');
  const save = byId('save-again');
  const status = byId('status');
  const meter = byId('progress');
  const fill = byId('fill');
  const percent = byId('percent');
  const received = byId('received');
  const mb = (bytes) => (bytes / 1048576).toFixed(1);
  let active = null;
  let objectURL = null;

  function showProgress(bytes, total) {
    const value = Math.min(100, Math.floor(bytes * 100 / total));
    fill.style.width = value + '%';
    percent.textContent = value + '%';
    meter.setAttribute('aria-valuenow', String(value));
    received.textContent = mb(bytes) + ' MB / ' + mb(total) + ' MB';
  }

  function receiveFile(file, signal) {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      const abort = () => request.abort();
      const fileURL = new URL(file.url, document.baseURI);
      fileURL.searchParams.set('v', file.sha256.slice(0, 16));
      request.open('GET', fileURL.href);
      request.responseType = 'blob';
      request.onprogress = (event) => {
        // Count native network progress. The manifest provides the exact file
        // length even when the host omits Content-Length for a chunked transfer.
        showProgress(event.loaded, file.size);
      };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300 && request.response.size === file.size) {
          resolve(request.response);
        } else {
          reject(new Error('文件接收不完整，请重新下载。'));
        }
      };
      request.onerror = () => reject(new Error('连接中断，请重新下载。'));
      request.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
      request.onloadend = () => signal.removeEventListener('abort', abort);
      signal.addEventListener('abort', abort, { once: true });
      request.send();
    });
  }

  async function downloadFile() {
    if (active) return;
    const controller = new AbortController();
    active = controller;
    download.disabled = true;
    download.textContent = '正在下载';
    cancel.hidden = false;
    save.hidden = true;
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    status.textContent = '正在连接…';
    fill.style.width = '0%';
    percent.textContent = '0%';
    meter.setAttribute('aria-valuenow', '0');
    received.textContent = '0 MB';

    try {
      const info = await fetch(document.body.dataset.fileInfo, { signal: controller.signal, cache: 'no-cache' });
      if (!info.ok) throw new Error('暂时无法读取文件信息，请重试。');
      const file = await info.json();
      controller.signal.throwIfAborted();
      showProgress(0, file.size);
      status.textContent = '正在接收文件…';
      const blob = await receiveFile(file, controller.signal);
      controller.signal.throwIfAborted();
      showProgress(blob.size, file.size);
      status.textContent = '正在校验文件…';
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
      const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      controller.signal.throwIfAborted();
      if (hex !== file.sha256) throw new Error('文件校验失败，请重新下载。');
      objectURL = URL.createObjectURL(blob);
      save.href = objectURL;
      save.download = file.name;
      save.hidden = false;
      save.click();
      status.textContent = '文件已接收，可保存到设备。';
      download.textContent = '重新下载';
    } catch (error) {
      status.textContent = controller.signal.aborted ? '下载已取消。' : (error.message || '下载失败，请重试。');
      download.textContent = '重新下载';
    } finally {
      active = null;
      cancel.hidden = true;
      download.disabled = false;
    }
  }
  download.addEventListener('click', downloadFile);
  cancel.addEventListener('click', () => active?.abort());
})();
