export function anchorPanel(
  button: HTMLElement,
  panel: HTMLElement,
  onClose: () => void,
  insideExtra?: (event: PointerEvent) => boolean,
): () => void {
  const doc = button.ownerDocument;
  const win = doc.defaultView;
  if (!win || panel.ownerDocument !== doc) throw new Error('面板与按钮需要位于同一窗口');
  const abort = new win.AbortController();
  const { signal } = abort;
  let frame: number | undefined;
  function close() {
    if (signal.aborted) return;
    abort.abort();
    if (frame !== undefined) win?.cancelAnimationFrame(frame);
    resize.disconnect();
    onClose();
  }
  const place = () => {
    frame = undefined;
    if (signal.aborted) return;
    if (!button.isConnected || !panel.isConnected) return close();
    const box = button.getBoundingClientRect();
    const popup = panel.getBoundingClientRect();
    const below = win.innerHeight - box.bottom;
    const above = box.top;
    const up = below < popup.height + 12 && above > below;
    const left = Math.max(8, Math.min(box.left, win.innerWidth - popup.width - 8));
    const top = Math.max(8, Math.min(up ? box.top - popup.height - 4 : box.bottom + 4, win.innerHeight - popup.height - 8));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  };
  const schedule = () => { if (!signal.aborted) frame ??= win.requestAnimationFrame(place); };
  Object.assign(panel.style, { position: 'fixed', maxWidth: 'calc(100vw - 16px)', maxHeight: 'calc(100vh - 16px)', overflow: 'auto' });
  const resize = new win.ResizeObserver(schedule);
  resize.observe(button);
  resize.observe(panel);
  win.addEventListener('resize', schedule, { signal });
  doc.addEventListener('scroll', schedule, { capture: true, signal });
  doc.addEventListener('pointerdown', event => {
    const path = event.composedPath();
    if (!path.includes(panel) && !path.includes(button) && !insideExtra?.(event)) close();
  }, { capture: true, signal });
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    event.preventDefault();
    close();
    if (button.isConnected) button.focus({ preventScroll: true });
  }, { signal });
  place();
  return close;
}
