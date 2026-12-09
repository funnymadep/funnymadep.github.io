"use strict";

const search = document.querySelector('#game-search');
const recommended = document.querySelector('#game-recommended');
const count = document.querySelector('#game-count');
const empty = document.querySelector('#game-empty');
const games = [...document.querySelectorAll('.game-item')].map((item) => {
    const title = item.querySelector('.game-title').textContent;
    const genre = item.querySelector('.game-meta').textContent;
    return {
        item,
        keywords: `${title} ${genre}`.toLowerCase(),
        recommended: item.hasAttribute('data-recommended'),
    };
});

function filterGames() {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let matches = 0;

    for (const game of games) {
        const visible = (!recommended.checked || game.recommended)
            && terms.every((term) => game.keywords.includes(term));
        game.item.hidden = !visible;
        if (visible) matches += 1;
    }

    count.textContent = `显示 ${matches} / ${games.length} 款游戏`;
    empty.hidden = matches !== 0;
}

search.addEventListener('input', filterGames);
recommended.addEventListener('change', filterGames);
document.querySelector('#game-reset').addEventListener('click', () => {
    search.value = '';
    recommended.checked = false;
    filterGames();
    search.focus();
});
window.addEventListener('pageshow', filterGames);

filterGames();
document.querySelector('#game-filters').hidden = false;
