import { startLevel, stopGame } from './game.js';

let parsedLevels = [];
let currentLang = 'ru';

const menuScreen = document.getElementById('menu-screen');
const gameScreen = document.getElementById('game-screen');
const levelGrid = document.getElementById('level-grid');
const emptyLevelsMsg = document.getElementById('empty-levels-msg');

/**
 * Parses a raw .txt file formatted as:
 * Line 1: Level display name
 * Line 2: Difficulty and language (e.g., "easy ru" or "hard, en")
 * Line 3+: The passage text itself
 */
function parseLevelTxt(rawText, filename) {
	const lines = rawText
	.replace(/\r\n/g, '\n')
	.split('\n')
	.map(line => line.trim())
	.filter(line => line.length > 0);

	if (lines.length < 3) {
		console.warn(`Skipping invalid level file "${filename}": requires at least 3 lines.`);
		return null;
	}

	const title = lines[0];
	const metaTokens = lines[1]
	.toLowerCase()
	.split(/[\s,;|/]+/)
	.filter(Boolean);

	const lang = metaTokens.find(t => t === 'ru' || t === 'en') || 'ru';
	const difficulty = metaTokens.find(t => t !== 'ru' && t !== 'en') || 'normal';
	const text = lines.slice(2).join(' ');

	return { id: filename, title, difficulty, lang, text };
}

/**
 * Fetches levels/manifest.json and parses every listed .txt file.
 */
async function loadLevelsFromFolder() {
	try {
		const manifestRes = await fetch('levels/manifest.json', { cache: 'no-store' });
		if (!manifestRes.ok) {
			renderLevelCards();
			return;
		}

		const fileList = await manifestRes.json();
		if (!Array.isArray(fileList) || fileList.length === 0) {
			renderLevelCards();
			return;
		}

		const levelPromises = fileList.map(async filename => {
			try {
				const res = await fetch(`levels/${filename}`, { cache: 'no-store' });
				if (!res.ok) return null;
				const raw = await res.text();
				return parseLevelTxt(raw, filename);
			} catch {
				return null;
			}
		});

		const results = await Promise.all(levelPromises);
		parsedLevels = results.filter(Boolean);
	} catch {
		parsedLevels = [];
	}

	renderLevelCards();
}

function renderLevelCards() {
	const matching = parsedLevels.filter(lvl => lvl.lang === currentLang);

	if (matching.length === 0) {
		levelGrid.innerHTML = '';
		levelGrid.classList.add('hidden');
		emptyLevelsMsg.classList.remove('hidden');
		return;
	}

	emptyLevelsMsg.classList.add('hidden');
	levelGrid.classList.remove('hidden');
	levelGrid.innerHTML = '';

	matching.forEach(lvl => {
		const preview = lvl.text.length > 42 ? lvl.text.slice(0, 42) + '...' : lvl.text;

		const card = document.createElement('article');
		card.className = 'level-card';
		card.innerHTML = `
		<div>
		<header>
		<small class="level-badge">${lvl.difficulty} • ${lvl.lang.toUpperCase()}</small>
		<h4 class="level-title">${lvl.title}</h4>
		</header>
		</div>
		<div class="level-sample">${preview}</div>
		`;

		card.addEventListener('click', () => enterGameScreen(lvl));
		levelGrid.appendChild(card);
	});
}

function enterGameScreen(lvl) {
	menuScreen.classList.add('hidden');
	gameScreen.classList.remove('hidden');
	startLevel(lvl, returnToMenu);
}

export function returnToMenu() {
	stopGame();
	gameScreen.classList.add('hidden');
	menuScreen.classList.remove('hidden');
}

// Language Switcher
document.querySelectorAll('.lang-btn').forEach(btn => {
	btn.addEventListener('click', () => {
		document.querySelectorAll('.lang-btn').forEach(b => b.classList.add('outline'));
		btn.classList.remove('outline');
		currentLang = btn.dataset.lang;
		renderLevelCards();
	});
});

// HUD Back Button
document.getElementById('back-to-menu-btn').addEventListener('click', returnToMenu);

// Boot
loadLevelsFromFolder();
