// Scénario de mesure pour ../jeux-thea/tools/perf-check.js (FRAMEWORK § 17) :
//   node ../jeux-thea/tools/perf-check.js . 2>&1 | tail -30
// accueil au repos → départ du niveau 2 (le tas se verse) → repos en jeu → 8 coups au doigt (l'aide choisit le chat) → aide 👆 (voile + main)
const bon = () => { const { state, Logic } = __bulles, mv = Logic.hint(state.M); return mv && document.querySelector(`.cat[data-id="${mv.cat.id}"]`); };
module.exports = {
  hash: '',
  phases: [
    { name: 'accueil', ms: 4000, rest: true },
    { name: 'depart', ms: 3500, run: async (page, h) => { await h.tapEl('#menu .level[data-n="2"]'); } },
    { name: 'repos', ms: 5000, rest: true },
    { name: 'jeu', run: async (page, h) => { for (let i = 0; i < 8; i++) { await h.tapEl(bon); await h.wait(900); } } },
    { name: 'aide', ms: 4000, run: async (page, h) => { await h.tapEl('.tk-help'); } },
  ],
};
