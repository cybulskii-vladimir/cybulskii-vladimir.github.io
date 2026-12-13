const API_BASE = 'https://' + 'cybulskiiva' + '.pythonanywhere' + '.com';
const TOKEN_KEY = 'fletters_auth_token';

const urlParams = new URLSearchParams(window.location.search);
const incomingToken = urlParams.get('token');
if (incomingToken) {
  localStorage.setItem(TOKEN_KEY, incomingToken);
  window.history.replaceState({}, document.title, window.location.pathname);
}

function getAuthHeaders() {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const userBadge = document.getElementById('active-user-badge');
const githubBtn = document.getElementById('github-login-btn');
const yandexBtn = document.getElementById('yandex-login-btn');
const leaderboardBody = document.getElementById('leaderboard-preview');

let currentUser = null;

// ==========================================
// 1. AUTHENTICATION & SESSION CHECK
// ==========================================
githubBtn.href = `${API_BASE}/login/github`;
yandexBtn.href = `${API_BASE}/login/yandex`;

async function checkSession() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    renderAuthHeader();
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/me`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Session check failed');

    const data = await res.json();
    currentUser = data.user || null;
    if (!currentUser) localStorage.removeItem(TOKEN_KEY);
    renderAuthHeader();
  } catch {
    userBadge.innerHTML = 'Active GitHub/YandexID: <strong>Guest (Backend Offline)</strong>';
  }
}

function renderAuthHeader() {
  if (!currentUser) {
    userBadge.innerHTML = 'Active GitHub/YandexID: <strong>Guest (Not Logged In)</strong>';
    return;
  }

  userBadge.innerHTML = `Active GitHub/YandexID: <strong>${escapeHtml(currentUser.username)}</strong> (<a href="#" id="logout-link">Logout</a>)`;
  document.getElementById('logout-link').addEventListener('click', e => {
    e.preventDefault();
    localStorage.removeItem(TOKEN_KEY);
    currentUser = null;
    renderAuthHeader();
  });
}


// ==========================================
// 2. LEADERBOARD FETCH & RENDER
// ==========================================
function rankLeaderboardRows(rows) {
	if (!Array.isArray(rows) || rows.length <= 1) return rows;

	// 1. Primary sort: Raw WPM descending (accuracy tie-breaker)
	const byWpm = [...rows].sort((a, b) => {
		const wpmDiff = Number(b.wpm) - Number(a.wpm);
		return wpmDiff !== 0 ? wpmDiff : Number(b.accuracy) - Number(a.accuracy);
	});

	// 2. Slice Top 10% by WPM (at least top 3 entries when enough rows exist)
	const topCount = Math.min(
		byWpm.length,
		Math.max(3, Math.ceil(byWpm.length * 0.1))
	);

	const topTier = byWpm.slice(0, topCount);
	const standardTier = byWpm.slice(topCount);

	// 3. Re-rank Top 10% using balanced accuracy weight:
	//    score = WPM * (0.5 + 0.5 * (accuracy / 100)^2)
	const topScore = r => {
		const wpm = Number(r.wpm) || 0;
		const accNorm = Math.max(0, Math.min(1, (Number(r.accuracy) || 0) / 100));
		return wpm * (0.5 + 0.5 * accNorm * accNorm);
	};

	topTier.sort((a, b) => topScore(b) - topScore(a));

	return [...topTier, ...standardTier];
}

async function loadLeaderboard() {
	try {
		const res = await fetch(`${API_BASE}/api/scores`);
		if (!res.ok) return;

		const rawRows = await res.json();
		const rows = rankLeaderboardRows(rawRows);

		if (!Array.isArray(rows) || rows.length === 0) {
			leaderboardBody.innerHTML = `
			<tr>
			<td colspan="3" style="text-align: center;">
			<small>Нет сохранённых результатов</small>
			</td>
			</tr>
			`;
			return;
		}

		leaderboardBody.innerHTML = rows
		.map(row => {
			const diffLabel = escapeHtml(row.difficulty || 'normal');
			const langLabel = escapeHtml((row.lang || 'ru').toUpperCase());
			return `
			<tr>
			<td><strong>${escapeHtml(row.username)}</strong></td>
			<td>
			${escapeHtml(row.level_title)}
			<span class="lb-badge">${diffLabel} • ${langLabel}</span>
			</td>
			<td class="text-right"><strong>${Number(row.wpm).toFixed(2)}</strong> <small>(${Number(row.accuracy).toFixed(2)}%)</small></td>
			</tr>
			`;
		})
		.join('');

	} catch {
		// Keep default fallback row if backend is unreachable
	}
}


function escapeHtml(str) {
	return String(str)
	.replace(/&/g, '&amp;')
	.replace(/</g, '&lt;')
	.replace(/>/g, '&gt;')
	.replace(/"/g, '&quot;');
}

// ==========================================
// 3. SUBMIT SCORE ON RUN COMPLETION
// ==========================================
window.addEventListener('fletters:runFinished', async e => {
	const result = e.detail;
	if (!result.survived || !currentUser) return;

	try {
		const res = await fetch(`${API_BASE}/api/scores`, {
			method: 'POST',
			headers:
			{
				'Content-Type': 'application/json',
				...getAuthHeaders()
			},
			body: JSON.stringify(result)
		});

		if (res.ok) {
			await loadLeaderboard();
		}
	} catch {
		console.warn('Could not submit score to backend.');
	}
});

// Boot
checkSession();
loadLeaderboard();
