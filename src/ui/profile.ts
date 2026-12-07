// page Profil : classement Elo, statistiques, historique

import { app } from '../app';
import {
  clearAllData,
  loadGames,
  loadProfile,
  saveProfile,
  titleFor,
  resultLetter,
} from '../state';
import { h, clear, dateLabel, toast } from './dom';
import { lineChart } from './chart';

export function createProfilePage(): { el: HTMLElement; onShow: () => void } {
  const el = h('div', { class: 'page' });
  const host = h('div', {});
  el.append(host);

  function render() {
    clear(host);
    const profile = loadProfile();
    const games = loadGames();
    const winRate = profile.games ? Math.round((profile.wins / profile.games) * 100) : 0;

    const head = h('div', {});
    head.append(
      h('h1', { text: 'Mon profil' }),
      h('p', { class: 'muted small', text: 'Votre classement Elo evolue a chaque partie classee contre l’IA.' }),
    );

    const grid = h('div', { class: 'grid-2' });

    // colonne gauche : Elo + stats + graphique
    const left = h('div', {});

    const eloCard = h('div', { class: 'card' });
    const top = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    const nameWrap = h('div', {});
    nameWrap.append(h('div', { class: 'tiny muted', text: 'JOUEUR' }));
    nameWrap.append(h('div', { style: { fontSize: '20px', fontWeight: '800' }, text: profile.name }));
    const badge = h('span', { class: 'pill gold', text: titleFor(profile.rating) });
    top.append(nameWrap, badge);
    eloCard.append(top);
    eloCard.append(h('div', { class: 'big-elo', style: { marginTop: '12px' }, text: String(profile.rating) }));
    eloCard.append(
      h('div', { class: 'small muted', text: 'Points Elo · record ' + profile.peak }),
    );
    const last = profile.history[profile.history.length - 1];
    if (last) {
      eloCard.append(
        h('div', {
          class: last.delta >= 0 ? 'delta-up' : 'delta-down',
          style: { marginTop: '6px' },
          text: `${last.delta >= 0 ? '+' : ''}${last.delta} au dernier match`,
        }),
      );
    }
    left.append(eloCard);

    const statsCard = h('div', { class: 'card' });
    statsCard.append(h('h3', { text: 'Statistiques' }));
    const stats = h('div', { class: 'stats' });
    const mk = (v: string, l: string, cls = '') => {
      const s = h('div', { class: `stat ${cls}` });
      s.append(h('div', { class: 'v', text: v }), h('div', { class: 'l', text: l }));
      return s;
    };
    stats.append(
      mk(String(profile.games), 'Parties'),
      mk(String(profile.wins), 'Victoires', 'green'),
      mk(String(profile.draws), 'Nulles'),
      mk(String(profile.losses), 'Defaites', 'red'),
      mk(`${winRate}%`, 'Ratio'),
      mk(String(games.length), 'Archivees'),
    );
    statsCard.append(stats);
    left.append(statsCard);

    const chartCard = h('div', { class: 'card' });
    chartCard.append(h('h3', { text: 'Progression Elo' }));
    const ratings = profile.history.map((e) => e.rating);
    if (ratings.length >= 2) {
      const wrap = h('div', { class: 'graph-wrap' });
      wrap.append(lineChart(ratings, { height: 160 }));
      chartCard.append(wrap);
      const labels = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
      labels.append(h('span', { class: 'tiny muted', text: dateLabel(profile.history[0].date) }));
      labels.append(h('span', { class: 'tiny muted', text: dateLabel(profile.history[profile.history.length - 1].date) }));
      chartCard.append(labels);
    } else {
      chartCard.append(
        h('div', { class: 'notice small', text: 'Jouez au moins deux parties classees pour afficher la courbe.' }),
      );
    }
    left.append(chartCard);

    // colonne droite : reglages + historique
    const right = h('div', {});

    const settings = h('div', { class: 'card' });
    settings.append(h('h3', { text: 'Reglages' }));
    const nameInput = h('input', { type: 'text', value: profile.name, maxlength: '18' });
    settings.append(h('label', { class: 'field' }, 'Nom affiche', nameInput));
    const saveBtn = h('button', {
      class: 'btn primary',
      style: { marginTop: '10px' },
      onclick: () => {
        const name = nameInput.value.trim().slice(0, 18) || 'Joueur';
        profile.name = name;
        saveProfile(profile);
        try {
          localStorage.setItem('ichess.name.v1', name);
        } catch {
          /* ignore */
        }
        app.refresh();
        toast('Nom enregistre.');
        render();
      },
    }, 'Enregistrer');
    settings.append(saveBtn);

    const resetBtn = h('button', {
      class: 'btn danger small',
      style: { marginTop: '16px' },
      onclick: () => {
        if (confirm('Effacer le profil Elo et toutes les parties enregistrees ?')) {
          clearAllData();
          app.refresh();
          toast('Donnees effacees.');
          render();
        }
      },
    }, 'Reinitialiser mes donnees');
    settings.append(resetBtn);
    right.append(settings);

    const historyCard = h('div', { class: 'card' });
    historyCard.append(h('h3', { text: 'Derniers resultats' }));
    if (!games.length) {
      historyCard.append(h('div', { class: 'notice small', text: 'Aucune partie archivee.' }));
    } else {
      const table = h('table', { class: 'simple' });
      const thead = h('tr', {},
        h('th', { text: '' }),
        h('th', { text: 'Adversaire' }),
        h('th', { text: 'Mode' }),
        h('th', { text: 'Date' }),
      );
      table.append(thead);
      for (const g of games.slice(0, 12)) {
        const tr = h('tr', {});
        tr.append(h('td', { text: resultLetter(g.result), style: { color: g.result === 'win' ? 'var(--green)' : g.result === 'loss' ? 'var(--red)' : 'var(--muted)', fontWeight: '800' } }));
        tr.append(h('td', { text: g.opponent }));
        tr.append(h('td', { class: 'muted', text: g.variant === 'four' ? '4 joueurs' : g.mode === 'ai' ? 'IA' : g.mode === 'online' ? 'Ligne' : 'Local' }));
        tr.append(h('td', { class: 'tiny muted', text: dateLabel(g.date) }));
        table.append(tr);
      }
      historyCard.append(table);
    }
    right.append(historyCard);

    grid.append(left, right);
    host.append(head, grid);
  }

  function onShow() {
    render();
  }

  render();
  return { el, onShow };
}
