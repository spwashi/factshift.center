export function runFrameCommand(): void {
  document.body.classList.toggle('frame-mode');
}

export function runUnframeCommand(): void {
  document.body.classList.remove('frame-mode');
}
