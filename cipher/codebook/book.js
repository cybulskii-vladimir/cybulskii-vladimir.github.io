const API_BASE = "https://cybulskiiva.pythonanywhere.com";


// Standard 54-card deck: 1..52 (Clubs, Diamonds, Hearts, Spades) + A, B jokers
const DEFAULT_DECK = [
	...Array.from({ length: 52 }, (_, i) => i + 1),
	"A",
"B"
];

let currentUser = localStorage.getItem("my_github") || "";
let currentDeck = [...DEFAULT_DECK];
let myCodebook = {};
let draggedCardIndex = null;
let selectedCardIndex = null;
let dropSide = "left";

// Format internal card value (1..52, "A", "B") into human-readable card label
function formatCardLabel(card) {
	if (card === "A") return "JKR-A";
	if (card === "B") return "JKR-B";

	const suits = ["♣", "♦", "♥", "♠"];
	const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
	const num = Number(card) - 1;
	const suit = suits[Math.floor(num / 13)];
	const rank = ranks[num % 13];
	return `${rank}${suit}`;
}

function isRedCard(card) {
	if (card === "A" || card === "B") return false;
	const suitIdx = Math.floor((Number(card) - 1) / 13);
	return suitIdx === 1 || suitIdx === 2; // Diamonds or Hearts
}

function renderDeck() {
	const grid = document.getElementById("deck-grid");
	grid.innerHTML = currentDeck.map((card, idx) => {
		const classes = ["playing-card"];
		if (isRedCard(card)) classes.push("red");
		if (card === "A" || card === "B") classes.push("joker");
		if (selectedCardIndex === idx) classes.push("selected");

		return `
		<div
		class="${classes.join(" ")}"
		draggable="true"
		data-index="${idx}"
		data-card="${card}"
		onclick="handleCardClick(${idx})"
		ondragstart="handleDragStart(event, ${idx})"
		ondragover="handleDragOver(event)"
		ondragenter="handleDragEnter(event, ${idx})"
		ondragleave="handleDragLeave(event)"
		ondrop="handleDrop(event, ${idx})"
		ondragend="handleDragEnd(event)"
		title="Position #${idx + 1} (Drag to reorder or click two cards to swap)"
		>
		${formatCardLabel(card)}
		</div>
		`;
	}).join("");
}

function handleDragStart(e, idx) {
	draggedCardIndex = idx;
	selectedCardIndex = null;
	e.dataTransfer.effectAllowed = "move";
	e.dataTransfer.setData("text/plain", String(idx));
	e.currentTarget.classList.add("dragging");
}

function clearDropIndicators() {
	document.querySelectorAll(".playing-card.drop-left, .playing-card.drop-right").forEach(el => {
		el.classList.remove("drop-left", "drop-right");
	});
}

function handleDragOver(e) {
	e.preventDefault();
	e.dataTransfer.dropEffect = "move";

	const card = e.currentTarget;
	const idx = Number(card.dataset.index);
	if (idx === draggedCardIndex) return;

	const rect = card.getBoundingClientRect();
	const isLeft = (e.clientX - rect.left) < rect.width / 2;

	clearDropIndicators();
	dropSide = isLeft ? "left" : "right";
	card.classList.add(isLeft ? "drop-left" : "drop-right");
}

function handleDragEnter(e) {
	e.preventDefault();
}

function handleDragLeave(e) {
	e.currentTarget.classList.remove("drop-left", "drop-right");
}

function animateDeckChange(mutateFn) {
	const ANIM_SPEED = 2.2; // Increase this number to make card movement slower (1 = fast, 2.2 = smooth & leisurely)
	const slideMs = Math.round(240 * ANIM_SPEED);
	const exitMs = Math.round(120 * ANIM_SPEED);
	const enterMs = Math.round(140 * ANIM_SPEED);

	const grid = document.getElementById("deck-grid");
	const oldRects = new Map();

	// 1. FIRST: Record each card's starting coordinates by card ID
	grid.querySelectorAll(".playing-card").forEach(el => {
		oldRects.set(el.dataset.card, el.getBoundingClientRect());
	});

	// 2. Update deck array & re-render DOM
	mutateFn();
	renderDeck();

	const gridRect = grid.getBoundingClientRect();

	// 3. LAST, INVERT & PLAY: Slide cards smoothly into their new slots
	grid.querySelectorAll(".playing-card").forEach(el => {
		const first = oldRects.get(el.dataset.card);
		if (!first) return;
		const last = el.getBoundingClientRect();
		const dx = first.left - last.left;
		const dy = first.top - last.top;

		if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

		// Same row: smooth horizontal slide
		if (Math.abs(dy) < 10) {
			el.style.transition = "none";
			el.style.transform = `translateX(${dx}px)`;
			requestAnimationFrame(() => {
				el.style.transition = `transform ${slideMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
				el.style.transform = "";
			});
		} else {
			// Changed row: slide out past the edge, then slide in from the opposite border
			const shiftedForward = dy < 0;
			const exitX = shiftedForward ? (gridRect.right - first.left + 12) : (gridRect.left - first.right - 12);
			const enterX = shiftedForward ? (gridRect.left - last.right - 12) : (gridRect.right - last.left + 12);

			el.style.transition = "none";
			el.style.transform = `translate(${dx}px, ${dy}px)`;

			requestAnimationFrame(() => {
				el.style.transition = `transform ${exitMs}ms ease-in`;
				el.style.transform = `translate(${dx + exitX}px, ${dy}px)`;

				setTimeout(() => {
					el.style.transition = "none";
					el.style.transform = `translate(${enterX}px, 0px)`;
					requestAnimationFrame(() => {
						el.style.transition = `transform ${enterMs}ms ease-out`;
						el.style.transform = "";
					});
				}, exitMs);
			});
		}
	});
}

function handleDrop(e, targetIdx) {
	e.preventDefault();
	clearDropIndicators();

	if (draggedCardIndex === null) return;

	let insertIdx = dropSide === "left" ? targetIdx : targetIdx + 1;
	if (draggedCardIndex < insertIdx) {
		insertIdx -= 1;
	}

	if (draggedCardIndex === insertIdx) return;

	animateDeckChange(() => {
		const [movedCard] = currentDeck.splice(draggedCardIndex, 1);
		currentDeck.splice(insertIdx, 0, movedCard);
		draggedCardIndex = null;
	});
}

function handleDragEnd(e) {
	e.currentTarget.classList.remove("dragging");
	clearDropIndicators();
	draggedCardIndex = null;
}

function handleCardClick(idx) {
	if (selectedCardIndex === null) {
		selectedCardIndex = idx;
		renderDeck();
	} else if (selectedCardIndex === idx) {
		selectedCardIndex = null;
		renderDeck();
	} else {
		animateDeckChange(() => {
			const temp = currentDeck[selectedCardIndex];
			currentDeck[selectedCardIndex] = currentDeck[idx];
			currentDeck[idx] = temp;
			selectedCardIndex = null;
		});
	}
}

function shuffleDeck() {
	animateDeckChange(() => {
		for (let i = currentDeck.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[currentDeck[i], currentDeck[j]] = [currentDeck[j], currentDeck[i]];
		}
		selectedCardIndex = null;
	});
}

function resetDeck() {
	animateDeckChange(() => {
		currentDeck = [...DEFAULT_DECK];
		selectedCardIndex = null;
	});
}

function copyShareKey() {
	const shareCode = currentDeck.join(",");
	navigator.clipboard.writeText(shareCode).then(() => {
		alert("Copied your 54-card deck code to clipboard! Send this to friends so they can decrypt your posts.");
	}).catch(() => {
		prompt("Copy your deck code manually:", shareCode);
	});
}

function parseDeckString(str) {
	const parts = str.split(",").map(s => s.trim()).filter(Boolean);
	if (parts.length !== 54) return null;
	return parts.map(p => (p === "A" || p === "B" ? p : Number(p)));
}

async function loadUserCodebook(username) {
	currentUser = username.trim();
	localStorage.setItem("my_github", currentUser);

	const badge = document.getElementById("book-status-badge");
	const input = document.getElementById("github-username-input");
	input.value = currentUser;

	if (!currentUser) {
		badge.innerHTML = `Active Account: <strong>Not set</strong>`;
		renderDeck();
		return;
	}

	badge.innerHTML = `Active Account: <strong>@${currentUser}</strong> (Loading...)`;

	try {
		const res = await fetch(`${API_BASE}/api/codebook/${encodeURIComponent(currentUser)}`);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const data = await res.json();
		myCodebook = data.book || {};
		localStorage.setItem(`codebook_${currentUser}`, JSON.stringify(myCodebook));
		badge.innerHTML = `Active Account: <strong>@${currentUser}</strong> (Synced)`;
	} catch (err) {
		console.warn("Using local codebook fallback:", err);
		myCodebook = JSON.parse(localStorage.getItem(`codebook_${currentUser}`) || "{}");
		badge.innerHTML = `Active Account: <strong>@${currentUser}</strong> <mark>(Offline Cache)</mark>`;
	}

	// Load user's own saved deck into the visual grid if it exists
	if (Array.isArray(myCodebook[currentUser]) && myCodebook[currentUser].length === 54) {
		currentDeck = [...myCodebook[currentUser]];
	} else {
		currentDeck = [...DEFAULT_DECK];
	}

	renderDeck();
	renderFriendsList();
}

async function syncCodebookToServer() {
	if (!currentUser) {
		alert("Please enter and set your GitHub username in Step 1 first!");
		return;
	}

	localStorage.setItem(`codebook_${currentUser}`, JSON.stringify(myCodebook));
	const badge = document.getElementById("book-status-badge");

	try {
		const res = await fetch(`${API_BASE}/api/codebook/${encodeURIComponent(currentUser)}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ book: myCodebook })
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		badge.innerHTML = `Active Account: <strong>@${currentUser}</strong> (Saved!)`;
	} catch (err) {
		console.warn("Failed to sync to server, saved locally:", err);
		badge.innerHTML = `Active Account: <strong>@${currentUser}</strong> <mark>(Saved Locally - Offline)</mark>`;
	}
}

async function saveMyDeck() {
	if (!currentUser) {
		alert("Set your GitHub username in Step 1 first!");
		return;
	}
	myCodebook[currentUser] = [...currentDeck];
	await syncCodebookToServer();
	renderFriendsList();
}

function renderFriendsList() {
	const list = document.getElementById("friends-list");
	const entries = Object.entries(myCodebook);

	if (!entries.length) {
		list.innerHTML = `<article><small>No keys saved yet. Click "Save My Deck" above or add a friend's key!</small></article>`;
		return;
	}

	list.innerHTML = entries.map(([friend, deck]) => {
		const isSelf = friend === currentUser;
		const preview = Array.isArray(deck) ? deck.slice(0, 6).map(formatCardLabel).join(" ") + " ..." : "Invalid deck";
		return `
		<article style="padding: 0.75rem 1rem; margin-bottom: 0.6rem;">
		<div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;">
		<div>
		<strong>@${friend}</strong> ${isSelf ? "<small>(Your Personal Key)</small>" : ""}
		<br><small style="font-family: monospace;">${preview}</small>
		</div>
		<button class="outline secondary" style="width: auto; margin: 0; padding: 0.25rem 0.6rem;" onclick="removeEntry('${friend}')">Remove</button>
		</div>
		</article>
		`;
	}).join("");
}

async function removeEntry(friend) {
	delete myCodebook[friend];
	await syncCodebookToServer();
	renderFriendsList();
}

// Event Listeners
document.getElementById("identity-form").addEventListener("submit", (e) => {
	e.preventDefault();
	const name = document.getElementById("github-username-input").value;
	loadUserCodebook(name);
});

document.getElementById("add-friend-form").addEventListener("submit", async (e) => {
	e.preventDefault();
	if (!currentUser) {
		alert("Please set your own GitHub username in Step 1 first!");
		return;
	}
	const friendName = document.getElementById("friend-name").value.trim();
	const rawKey = document.getElementById("friend-key").value.trim();
	const parsedDeck = parseDeckString(rawKey);

	if (!parsedDeck) {
		alert("Invalid deck code! Make sure you pasted all 54 comma-separated cards (e.g., 1,2,3,...,A,B).");
		return;
	}

	myCodebook[friendName] = parsedDeck;
	await syncCodebookToServer();
	renderFriendsList();
	document.getElementById("friend-name").value = "";
	document.getElementById("friend-key").value = "";
});

// Initialize on load
document.getElementById("github-login-link").href = `${API_BASE}/api/github/login`;
document.getElementById("yandex-login-link").href = `${API_BASE}/api/yandex/login`;


function logoutGithub() {
	localStorage.removeItem("my_github");
	currentUser = "";
	myCodebook = {};
	currentDeck = [...DEFAULT_DECK];
	document.getElementById("logout-btn").style.display = "none";
	document.getElementById("book-status-badge").innerHTML = `Active Account: <strong>Not signed in</strong>`;
	renderDeck();
	renderFriendsList();
}

const urlParams = new URLSearchParams(window.location.search);
const oauthUser = urlParams.get("github_user");
const authError = urlParams.get("auth_error");

if (authError) {
	alert(`GitHub sign-in failed (${authError}). You can use the manual fallback below.`);
	window.history.replaceState({}, document.title, window.location.pathname);
}

if (oauthUser) {
	currentUser = oauthUser;
	localStorage.setItem("my_github", oauthUser);
	window.history.replaceState({}, document.title, window.location.pathname);
}

if (currentUser) {
	document.getElementById("logout-btn").style.display = "inline-block";
	loadUserCodebook(currentUser);
} else {
	document.getElementById("book-status-badge").innerHTML = `Active Account: <strong>Not signed in</strong>`;
	renderDeck();
}

