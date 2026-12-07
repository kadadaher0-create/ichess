// iChess - coquille de l'application

import { app, Route } from './app';
import { createFourPage } from './ui/four';
import { createLearnPage } from './ui/learn';
import { createOnlinePage } from './ui/online';
import { createPlayPage } from './ui/play';
import { createProfilePage } from './ui/profile';
import { createReviewPage } from './ui/review';
import { loadProfile, titleFor } from './state';
import { h, clear } from './ui/dom';

type Page = { el: HTMLElement; onShow: () => void };

const factories: Record<Route, () => Page> = {
  play: createPlayPage,
  four: createFourPage,
  online: createOnlinePage,
  review: createReviewPage,
  learn: createLearnPage,
  profile: createProfilePage,
};

const navItems: { route: Route; label: string }[] = [
  { route: 'play', label: 'Jouer' },
  { route: 'four', label: '4 joueurs' },
  { route: 'online', label: 'En ligne' },
  { route: 'review', label: 'Réviser' },
  { route: 'learn', label: 'Apprendre' },
  { route: 'profile', label: 'Profil' },
];

const root = document.getElementById('app')!;
root.className = 'app';

const brand = h('button', { class: 'brand' });
brand.append(h('span', { class: 'logo', text: '♛' }));
const brandText = h('span', {}, 'i', h('span', { class: 'ichess', text: 'Chess' }));
brand.append(brandText);
brand.onclick = () => show('play');

const nav = h('nav', { class: 'nav' });
const navButtons = new Map<Route, HTMLButtonElement>();
for (const item of navItems) {
  const btn = h('button', { text: item.label, onclick: () => show(item.route) });
  navButtons.set(item.route, btn);
  nav.append(btn);
}

const eloChip = h('div', { class: 'elo-chip' });
const topbar = h('div', { class: 'topbar' });
topbar.append(brand, eloChip, nav);

const main = h('div', {});
root.append(topbar, main);

const cache = new Map<Route, Page>();
let current: Route | null = null;

function refreshChip() {
  clear(eloChip);
  const profile = loadProfile();
  eloChip.append(h('span', { text: 'Elo' }), h('b', { text: String(profile.rating) }), h('span', { text: '· ' + titleFor(profile.rating) }));
}

function show(route: Route) {
  let page = cache.get(route);
  if (!page) {
    page = factories[route]();
    cache.set(route, page);
  }
  current = route;
  clear(main);
  main.append(page.el);
  page.onShow();
  for (const [r, btn] of navButtons) {
    btn.classList.toggle('active', r === route);
  }
  refreshChip();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

app.navigate = show;
app.refresh = refreshChip;

refreshChip();
show('play');
