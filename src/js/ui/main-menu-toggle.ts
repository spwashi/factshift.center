import { toggleMainMenu } from "../init/hotkeys/handlers/toggle-main-menu";

export function initMainMenuToggle(): void {
  document.querySelector<HTMLButtonElement>('#menu-toggle')
    ?.addEventListener('click', () => toggleMainMenu());
}
