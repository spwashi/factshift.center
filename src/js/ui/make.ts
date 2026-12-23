// What the canvas's trays and cards are built with: an element made in one call,
// and a group of buttons that is one stop for the Tab key.
export const buttonsIn = (group: Element): HTMLButtonElement[] => [...group.querySelectorAll("button")];

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, set: Partial<HTMLElementTagNameMap[K]> & { data?: Record<string, string>; label?: string }, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
  const { data, label, ...rest } = set;
  const element = Object.assign(document.createElement(tag), rest);
  if (tag === "button") element.setAttribute("type", "button");
  if (data) Object.assign(element.dataset, data);
  if (label) element.setAttribute("aria-label", label);
  element.append(...inside);
  return element;
}

/** One stop for the Tab key in a group, with the arrows going along it, and up and down when it is `across` wide. */
export function rove(group: HTMLElement, across = 1): void {
  group.addEventListener("keydown", event => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[event.key];
    if (!by) return;
    event.preventDefault();
    const buttons = buttonsIn(group);
    buttons[buttons.indexOf(event.target as HTMLButtonElement) + by]?.focus();
  });
  group.addEventListener("focusin", event => buttonsIn(group).forEach(button => { button.tabIndex = button === event.target ? 0 : -1; }));
}
