const MAX_MAIN_LOG_EVENTS = 120;

export function logMainEvent(event: string, details?: string): void {
  const mainLog = document.querySelector<HTMLElement>('#main-log');
  const eventsLog = mainLog?.querySelector<HTMLElement>('.events-log');
  if (!eventsLog) return;

  while (eventsLog.childElementCount >= MAX_MAIN_LOG_EVENTS) {
    eventsLog.firstElementChild?.remove();
  }

  const listItem = document.createElement('li');
  eventsLog.appendChild(listItem);

  const detailsEl = document.createElement('details');
  listItem.appendChild(detailsEl);

  const summary = document.createElement('summary');
  detailsEl.appendChild(summary);
  summary.innerText = event;

  if (details) {
    const pre = document.createElement('pre');
    pre.innerText = details;
    detailsEl.appendChild(pre);
  }
}
