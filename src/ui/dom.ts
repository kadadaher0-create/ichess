// petits utilitaires DOM

type Child = Node | string | number | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, any> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (typeof v === 'boolean' || typeof v === 'number') {
      (el as any)[k] = v;
    } else {
      el.setAttribute(k, String(v));
    }
  }
  append(el, children);
  return el;
}

export function append(el: HTMLElement, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' || typeof c === 'number' ? String(c) : c);
  }
}

export function clear(el: HTMLElement) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function toast(message: string, ms = 2200) {
  const t = h('div', { class: 'toast', text: message });
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

export function dateLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) +
    ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Boite de dialogue de promotion. */
export function askPromotion(color: 'w' | 'b'): Promise<'q' | 'r' | 'b' | 'n'> {
  return new Promise((resolve) => {
    const overlay = h('div', { class: 'overlay' });
    const modal = h('div', { class: 'modal' });
    modal.append(h('h2', { text: 'Promotion du pion' }));
    modal.append(h('p', { class: 'muted small', text: 'Choisissez la piece de promotion.' }));
    const grid = h('div', { class: 'promo-grid' });
    const glyphs: Record<string, string> = { q: '♛', r: '♜', b: '♝', n: '♞' };
    const names: Record<string, string> = { q: 'Dame', r: 'Tour', b: 'Fou', n: 'Cavalier' };
    for (const p of ['q', 'r', 'b', 'n'] as const) {
      grid.append(
        h(
          'button',
          {
            class: `piece ${color}`,
            title: names[p],
            onclick: () => {
              overlay.remove();
              resolve(p);
            },
          },
          glyphs[p],
        ),
      );
    }
    modal.append(grid);
    overlay.append(modal);
    document.body.append(overlay);
  });
}

export function icon(name: string): string {
  const icons: Record<string, string> = {
    play: '▶',
    four: '✦',
    online: '🌐',
    review: '🔁',
    learn: '🎓',
    profile: '📈',
    hint: '💡',
    undo: '↶',
    flag: '⚑',
    flip: '⇅',
    brain: '🧠',
    robot: '🤖',
    user: '👤',
  };
  return icons[name] ?? '•';
}
