// ==========================================
// 1. GLOBAL TUNING & PER-LETTER CONFIG
// ==========================================
const GLOBAL_PHYSICS = {
	consonantSpeedScale: 0.55,      // Lower = slower linear darts
	vowelTimeScale: 1.45,           // Higher = slower parabolic arcs
	defaultGrowthRate: 8.5,         // Pixels of radius gained per second
		maxRadius: 40,                  // Max hitbox radius cap
		baseFontSize: 20,               // Font size (px) at base radius (12px)
		normalSpreadDeg: 5,             // ±5° spread on normal directional shots
		mistakeSpreadDeg: 15,           // ±15° spread when typing a wrong letter
		mistakeMinCopies: 2,            // Minimum extra projectiles on typo
		mistakeMaxCopies: 4,            // Maximum extra projectiles on typo
		boomerangEdgeMargin: 75,        // Distance (px) from screen edge to trigger reverse thrust
		boomerangReturnAccel: 680,      // Reverse acceleration (px/s²)
		bouncerInitialSpeedScale: 0.35, // Bouncers start slow (35% speed) before ramping up
		bouncerLaunchAccel: 260,        // Forward acceleration (px/s²) until first wall bounce
		bouncerMaxBounces: 3,           // Number of wall reflections before exiting
		bouncerGravity: 480             // Gravity (px/s²) activated after 1st bounce
};

// Trajectory Sets (Priority: Boomerang -> Bouncer -> Vowel -> Linear Consonant)
const BOOMERANGS = new Set([
	'f', 'j', 'q', 'u', 'y', 'z',
	'ё', 'з', 'й', 'ф', 'ц', 'э'
]);

const BOUNCERS = new Set([
	'c', 'h', 'i', 'l', 'r', 'v', 'w',
	'у', 'х', 'ч', 'ш', 'щ', 'ы', 'ю'
]);

const VOWELS = new Set([
	// English
	'a', 'e', 'i', 'o', 'u', 'y',
	// Russian
	'а', 'е', 'ё', 'и', 'о', 'у', 'ы', 'э', 'ю', 'я'
]);

// Matches any Latin or Cyrillic letter (everything else auto-skips)
const LETTER_REGEX = /^[a-zа-яё]$/i;

/**
 * Per-letter overrides:
 * - Vowels: { g (px/s²), flightTime (s), radius (px), growthRate (px/s) }
 * - Linear / Boomerang / Bouncer: { speed (px/s), radius (px), growthRate (px/s) }
 */
const LETTER_PARAMS = {
	// Standard Parabolic Vowels
	a: { g: -420, flightTime: 1.35, radius: 12, growthRate: 10 },
	e: { g: 380,  flightTime: 1.25, radius: 11, growthRate: 8 },
	o: { g: 320,  flightTime: 1.45, radius: 13, growthRate: 13 },
	'а': { g: -420, flightTime: 1.35, radius: 12, growthRate: 10 },
	'е': { g: 380,  flightTime: 1.25, radius: 11, growthRate: 8 },
	'и': { g: -520, flightTime: 1.18, radius: 11, growthRate: 7 },
	'о': { g: 320,  flightTime: 1.45, radius: 13, growthRate: 13 },
	'я': { g: -480, flightTime: 1.25, radius: 12, growthRate: 10 },

	// Boomerangs (FJQUYZ ЁЗЙФЦЭ)
	f: { speed: 340, radius: 12, growthRate: 8 },
	j: { speed: 360, radius: 11, growthRate: 7 },
	q: { speed: 300, radius: 14, growthRate: 11 },
	u: { speed: 330, radius: 12, growthRate: 9 },
	y: { speed: 350, radius: 12, growthRate: 8 },
	z: { speed: 320, radius: 13, growthRate: 10 },
	'ё': { speed: 330, radius: 13, growthRate: 10 },
	'з': { speed: 345, radius: 12, growthRate: 8 },
	'й': { speed: 355, radius: 12, growthRate: 8 },
	'ф': { speed: 310, radius: 14, growthRate: 11 },
	'ц': { speed: 335, radius: 13, growthRate: 9 },
	'э': { speed: 325, radius: 13, growthRate: 9 },

	// Bouncers (CHILRVW УХЧШЩЫЮ)
	c: { speed: 310, radius: 12, growthRate: 7 },
	h: { speed: 300, radius: 12, growthRate: 8 },
	i: { speed: 350, radius: 10, growthRate: 5 },
	l: { speed: 340, radius: 10, growthRate: 5 },
	r: { speed: 325, radius: 11, growthRate: 6 },
	v: { speed: 315, radius: 12, growthRate: 7 },
	w: { speed: 270, radius: 14, growthRate: 11 },
	'у': { speed: 315, radius: 12, growthRate: 8 },
	'х': { speed: 320, radius: 12, growthRate: 8 },
	'ч': { speed: 310, radius: 12, growthRate: 8 },
	'ш': { speed: 275, radius: 14, growthRate: 11 },
	'щ': { speed: 260, radius: 15, growthRate: 12 },
	'ы': { speed: 290, radius: 13, growthRate: 10 },
	'ю': { speed: 280, radius: 14, growthRate: 11 },

	// Standard Linear Consonants
	m: { speed: 260, radius: 14, growthRate: 14 },
	t: { speed: 360, radius: 10, growthRate: 5 },
	s: { speed: 345, radius: 11, growthRate: 6 },
	'ж': { speed: 245, radius: 15, growthRate: 15 },
	'т': { speed: 360, radius: 10, growthRate: 5 },
	'с': { speed: 345, radius: 11, growthRate: 6 },
	'н': { speed: 340, radius: 11, growthRate: 7 },
	'к': { speed: 350, radius: 11, growthRate: 7 }
};

function getLetterProfile(char, difficulty) {
	const lower = char.toLowerCase();
	const custom = LETTER_PARAMS[lower] || {};
	const diffMult = difficulty === 'hard' ? 1.2 : difficulty === 'easy' ? 0.85 : 1.0;
	const code = lower.charCodeAt(0);

	// 1. Boomerangs
	if (BOOMERANGS.has(lower)) {
		const defaultSpeed = 320 + (code % 50);
		return {
			type: 'boomerang',
			speed: (custom.speed ?? defaultSpeed) * GLOBAL_PHYSICS.consonantSpeedScale * diffMult,
			radius: custom.radius ?? 12,
			growthRate: (custom.growthRate ?? 8) * diffMult,
			color: '#f59e0b' // Amber
		};
	}

	// 2. Bouncers
	if (BOUNCERS.has(lower)) {
		const defaultSpeed = 300 + (code % 50);
		return {
			type: 'bouncer',
			speed: (custom.speed ?? defaultSpeed) * GLOBAL_PHYSICS.consonantSpeedScale * diffMult,
			accel: GLOBAL_PHYSICS.bouncerLaunchAccel * diffMult,
			radius: custom.radius ?? 12,
			growthRate: (custom.growthRate ?? 7) * diffMult,
			color: '#8b5cf6' // Violet
		};
	}

	// 3. Remaining Vowels (Parabolic)
	if (VOWELS.has(lower)) {
		const defaultG = (code % 2 === 0 ? 1 : -1) * (340 + (code % 200));
		const baseFlightTime = (custom.flightTime ?? 1.3) * GLOBAL_PHYSICS.vowelTimeScale;
		return {
			type: 'vowel',
			g: (custom.g ?? defaultG) * diffMult,
			flightTime: baseFlightTime / Math.sqrt(diffMult),
			radius: custom.radius ?? 12,
			growthRate: (custom.growthRate ?? GLOBAL_PHYSICS.defaultGrowthRate) * diffMult,
			color: '#ec4899' // Pink
		};
	}

	// 4. Remaining Consonants (Linear)
	const defaultSpeed = 280 + (code % 90);
	return {
		type: 'linear',
		speed: (custom.speed ?? defaultSpeed) * GLOBAL_PHYSICS.consonantSpeedScale * diffMult,
		radius: custom.radius ?? 11,
		growthRate: (custom.growthRate ?? GLOBAL_PHYSICS.defaultGrowthRate) * diffMult,
		color: '#00a86b' // Jade
	};
}

// ==========================================
// 2. STATE & DOM REFERENCES
// ==========================================
let selectedLevel = null;
let onExitCallback = null;

let targetChars = [];
let charSpans = [];
let currentIndex = 0;
let startTime = null;
let isGameActive = false;
let correctKeystrokes = 0;
let totalKeystrokes = 0;

const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false };
let projectiles = [];
let lastFrameTime = performance.now();

const typingContainer = document.getElementById('typing-container');
const hudLevelName = document.getElementById('hud-level-name');
const hudWpm = document.getElementById('hud-wpm');
const hudAccuracy = document.getElementById('hud-accuracy');

const canvas = document.getElementById('projectile-canvas');
const ctx = canvas.getContext('2d');

// ==========================================
// 3. EXPORTED GAME LIFECYCLE CONTROLS
// ==========================================
function scrollToCurrentChar() {
	const activeSpan = charSpans[currentIndex];
	if (!activeSpan) return;

	const containerRect = typingContainer.getBoundingClientRect();
	const spanRect = activeSpan.getBoundingClientRect();

	// Calculate vertical offset relative to the scrollable container and center it
	const relativeTop = spanRect.top - containerRect.top + typingContainer.scrollTop;
	const targetScroll = relativeTop - typingContainer.clientHeight / 2 + spanRect.height / 2;

	typingContainer.scrollTo({
		top: Math.max(0, targetScroll),
							 behavior: 'smooth'
	});
}

function advancePastNonLetters() {
	while (currentIndex < targetChars.length && !LETTER_REGEX.test(targetChars[currentIndex])) {
		charSpans[currentIndex].classList.remove('current', 'incorrect');
		charSpans[currentIndex].classList.add('correct');
		currentIndex++;
	}

	if (currentIndex >= targetChars.length) {
		finishRun(true);
		return false;
	}

	charSpans[currentIndex].classList.add('current');
	scrollToCurrentChar();
	return true;
}

export function startLevel(lvl, exitCb) {
	selectedLevel = lvl;
	if (exitCb) onExitCallback = exitCb;

	targetChars = [...lvl.text];
	currentIndex = 0;
	startTime = null;
	isGameActive = true;
	correctKeystrokes = 0;
	totalKeystrokes = 0;
	projectiles = [];

	hudLevelName.textContent = `${lvl.title} (${lvl.difficulty})`;
	hudWpm.textContent = '0.00';
	hudAccuracy.textContent = '100.00%';

	typingContainer.innerHTML = '';
	typingContainer.scrollTop = 0;
	charSpans = targetChars.map(char => {
		const span = document.createElement('span');
		span.className = 'char';
		span.textContent = char;
		typingContainer.appendChild(span);
		return span;
	});

	// Skip any leading punctuation/spaces immediately
	advancePastNonLetters();
}

export function stopGame() {
	isGameActive = false;
	projectiles = [];
	ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ==========================================
// 4. TYPING INPUT & PROJECTILE SPAWNING
// ==========================================
function randomSpreadRad(maxDeg) {
	const deg = (Math.random() * 2 - 1) * maxDeg;
	return (deg * Math.PI) / 180;
}

window.addEventListener('keydown', e => {
	if (!isGameActive) return;
	if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
	if (e.key === ' ') {
		e.preventDefault();
		return;
	}

	if (!LETTER_REGEX.test(e.key)) return;

	if (!startTime) startTime = performance.now();
	totalKeystrokes++;

	const expectedChar = targetChars[currentIndex];
	const currentSpan = charSpans[currentIndex];
	const isCorrect = e.key.toLowerCase() === expectedChar.toLowerCase();

	if (isCorrect) {
		spawnProjectile(expectedChar, currentSpan, false);

		correctKeystrokes++;
		currentSpan.classList.remove('current', 'incorrect');
		currentSpan.classList.add('correct');
		currentIndex++;

		updateStats();
		if (!advancePastNonLetters()) return;
	} else {
		currentSpan.classList.add('incorrect');
		const min = GLOBAL_PHYSICS.mistakeMinCopies;
		const max = GLOBAL_PHYSICS.mistakeMaxCopies;
		const copies = Math.floor(Math.random() * (max - min + 1)) + min;

		for (let i = 0; i < copies; i++) {
			spawnProjectile(e.key, currentSpan, true);
		}

		updateStats();
	}
});

function spawnProjectile(char, spanElement, isMistakeBurst = false) {
	const rect = spanElement.getBoundingClientRect();
	const x0 = rect.left + rect.width / 2;
	const y0 = rect.top + rect.height / 2;

	const dx = mouse.x - x0;
	const dy = mouse.y - y0;
	const profile = getLetterProfile(char, selectedLevel?.difficulty);

	let vx = 0;
	let vy = 0;
	let ax = 0;
	let ay = 0;

	if (profile.type === 'vowel') {
		const angleOffset = isMistakeBurst ? randomSpreadRad(GLOBAL_PHYSICS.mistakeSpreadDeg) : 0;
		const cosA = Math.cos(angleOffset);
		const sinA = Math.sin(angleOffset);

		const tx = x0 + (dx * cosA - dy * sinA);
		const ty = y0 + (dx * sinA + dy * cosA);

		const T = isMistakeBurst
		? profile.flightTime * (0.9 + Math.random() * 0.25)
		: profile.flightTime;

		ay = profile.g;
		vx = (tx - x0) / T;
		vy = (ty - y0 - 0.5 * ay * T * T) / T;
	} else {
		const maxSpread = isMistakeBurst
		? GLOBAL_PHYSICS.mistakeSpreadDeg
		: GLOBAL_PHYSICS.normalSpreadDeg;

		const baseAngle = Math.atan2(dy, dx);
		const finalAngle = baseAngle + randomSpreadRad(maxSpread);
		const dirX = Math.cos(finalAngle);
		const dirY = Math.sin(finalAngle);

		const burstMult = isMistakeBurst ? (0.9 + Math.random() * 0.25) : 1.0;

		if (profile.type === 'bouncer') {
			const initialSpeed = profile.speed * GLOBAL_PHYSICS.bouncerInitialSpeedScale * burstMult;
			vx = dirX * initialSpeed;
			vy = dirY * initialSpeed;
			ax = dirX * profile.accel * burstMult;
			ay = dirY * profile.accel * burstMult;
		} else {
			const speed = profile.speed * burstMult;
			vx = dirX * speed;
			vy = dirY * speed;
		}
	}

	projectiles.push({
		char,
		type: profile.type,
		x: x0,
		y: y0,
		vx,
		vy,
		ax,
		ay,
		baseRadius: profile.radius,
		radius: profile.radius,
		growthRate: profile.growthRate,
		color: isMistakeBurst ? '#e11d48' : profile.color,
		age: 0,
		gracePeriod: 0.14,
		returning: false,
		bouncesLeft: profile.type === 'bouncer' ? GLOBAL_PHYSICS.bouncerMaxBounces : 0,
		hasBounced: false
	});
}

function updateStats() {
	let wpm = 0;
	if (startTime) {
		const elapsedMinutes = (performance.now() - startTime) / 60000;
		if (elapsedMinutes > 0) {
			wpm = (correctKeystrokes / 5) / elapsedMinutes;
		}
	}

	const accuracy = totalKeystrokes > 0
	? (correctKeystrokes / totalKeystrokes) * 100
	: 100;

	hudWpm.textContent = wpm.toFixed(2);
	hudAccuracy.textContent = `${accuracy.toFixed(2)}%`;

	return {
		wpm: Number(wpm.toFixed(2)),
		accuracy: Number(accuracy.toFixed(2))
	};
}

function finishRun(survived) {
	isGameActive = false;
	const { wpm: finalWpm, accuracy } = updateStats();

	window.dispatchEvent(new CustomEvent('fletters:runFinished', {
		detail: {
			levelId: selectedLevel.id,
			levelTitle: selectedLevel.title,
			difficulty: selectedLevel.difficulty,
			lang: selectedLevel.lang,
			wpm: finalWpm,
			accuracy,
			survived
		}
	}));

	typingContainer.innerHTML = `
	<div style="text-align: center; padding: 1.5rem 0;">
	<h3>${survived ? 'Уровень пройден! / Level Cleared!' : 'Курсор уничтожен! / Cursor Hit!'}</h3>
	<p style="font-size: 1.1rem;">
	WPM: <strong>${finalWpm.toFixed(2)}</strong> &nbsp;|&nbsp;
	Точность: <strong>${accuracy.toFixed(2)}%</strong>
	</p>
	<div style="display: flex; justify-content: center; gap: 1rem; margin-top: 1.5rem;">
	<button id="retry-btn">Повторить / Retry</button>
	<button class="outline secondary" id="summary-menu-btn">К уровням / Levels</button>
	</div>
	</div>
	`;

	document.getElementById('retry-btn').addEventListener('click', () => startLevel(selectedLevel));
	document.getElementById('summary-menu-btn').addEventListener('click', () => {
		if (onExitCallback) onExitCallback();
	});
}

// ==========================================
// 5. CANVAS PHYSICS LOOP & COLLISION
// ==========================================
function resizeCanvas() {
	canvas.width = window.innerWidth;
	canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

window.addEventListener('mousemove', e => {
	mouse.x = e.clientX;
	mouse.y = e.clientY;
	mouse.active = true;
});

function getFillTint(hexColor) {
	switch (hexColor) {
		case '#e11d48': return 'rgba(225, 29, 72, 0.16)';  // Mistake burst
		case '#ec4899': return 'rgba(236, 72, 153, 0.14)'; // Parabolic vowel
		case '#f59e0b': return 'rgba(245, 158, 11, 0.16)'; // Boomerang
		case '#8b5cf6': return 'rgba(139, 92, 246, 0.16)'; // Bouncer
		default:        return 'rgba(0, 168, 107, 0.14)';  // Linear consonant
	}
}

function gameLoop(now) {
	const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
	lastFrameTime = now;

	ctx.clearRect(0, 0, canvas.width, canvas.height);

	if (isGameActive) {
		updateStats();

		if (mouse.active) {
			ctx.save();
			ctx.beginPath();
			ctx.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(0, 168, 107, 0.35)';
			ctx.fill();
			ctx.lineWidth = 2;
			ctx.strokeStyle = '#00a86b';
			ctx.stroke();
			ctx.restore();
		}

		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';

		for (let i = projectiles.length - 1; i >= 0; i--) {
			const p = projectiles[i];
			p.age += dt;

			// Boomerang trigger: once near screen edge, apply reverse acceleration
			if (p.type === 'boomerang' && !p.returning && p.age > 0.25) {
				const m = GLOBAL_PHYSICS.boomerangEdgeMargin;
				const nearEdge =
				p.x <= m || p.x >= canvas.width - m ||
				p.y <= m || p.y >= canvas.height - m;

				if (nearEdge) {
					p.returning = true;
					const speed = Math.hypot(p.vx, p.vy) || 1;
					p.ax = -(p.vx / speed) * GLOBAL_PHYSICS.boomerangReturnAccel;
					p.ay = -(p.vy / speed) * GLOBAL_PHYSICS.boomerangReturnAccel;
				}
			}

			// Integrate velocity and position
			p.vx += p.ax * dt;
			p.vy += p.ay * dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;

			// Grow hitbox and visual size
			p.radius = Math.min(
				GLOBAL_PHYSICS.maxRadius,
				p.baseRadius + p.growthRate * p.age
			);

			// Bouncer wall reflection (up to 3 times, switch from thrust to gravity on 1st bounce)
			if (p.type === 'bouncer' && p.bouncesLeft > 0) {
				let bouncedThisFrame = false;

				if (p.x - p.radius <= 0 && p.vx < 0) {
					p.x = p.radius;
					p.vx = Math.abs(p.vx);
					bouncedThisFrame = true;
				} else if (p.x + p.radius >= canvas.width && p.vx > 0) {
					p.x = canvas.width - p.radius;
					p.vx = -Math.abs(p.vx);
					bouncedThisFrame = true;
				}

				if (p.y - p.radius <= 0 && p.vy < 0) {
					p.y = p.radius;
					p.vy = Math.abs(p.vy);
					bouncedThisFrame = true;
				} else if (p.y + p.radius >= canvas.height && p.vy > 0) {
					p.y = canvas.height - p.radius;
					p.vy = -Math.abs(p.vy);
					bouncedThisFrame = true;
				}

				if (bouncedThisFrame) {
					p.bouncesLeft--;
					if (!p.hasBounced) {
						p.hasBounced = true;
						p.ax = 0; // Cut pre-bounce thrust
						p.ay = GLOBAL_PHYSICS.bouncerGravity; // Enable gravity
					}
				}
			}

			// Despawn when far off-screen
			if (
				p.x < -120 || p.x > canvas.width + 120 ||
				p.y < -120 || p.y > canvas.height + 120
			) {
				projectiles.splice(i, 1);
				continue;
			}

			const fontSize = Math.round(GLOBAL_PHYSICS.baseFontSize * (p.radius / 12));

			ctx.save();
			ctx.globalAlpha = p.age < p.gracePeriod ? 0.45 : 1.0;
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
			ctx.fillStyle = getFillTint(p.color);
			ctx.fill();

			ctx.font = `bold ${fontSize}px "JetBrains Mono", Consolas, monospace`;
			ctx.fillStyle = p.color;
			ctx.fillText(p.char, p.x, p.y);
			ctx.restore();

			// Collision check with cursor
			if (p.age >= p.gracePeriod && mouse.active) {
				const dist = Math.hypot(p.x - mouse.x, p.y - mouse.y);
				if (dist < p.radius + 5) {
					projectiles.splice(i, 1);
					finishRun(false);
					break;
				}
			}
		}
	}

	requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
