const API_BASE = "https://" + "cybulskiiva." + "pythonanywhere.com";

const DEFAULT_DECK = [
	...Array.from({ length: 52 }, (_, i) => i + 1),
	"A",
"B"
];

const FALLBACK_POSTS = [
	{
		id: "offline-1",
		github_name: "demo-user",
		ciphertext: "Exkyi zsgeh untiq!",
		created_at: "Offline Fallback"
	}
];

let currentUser = localStorage.getItem("my_github") || "";
let myCodebook = {};

// ==========================================
// 1. 54-CARD SOLITAIRE CIPHER ENGINE
// ==========================================
const SolitaireCipher = {
	cloneDeck(deck) {
		return Array.isArray(deck) && deck.length === 54 ? [...deck] : [...DEFAULT_DECK];
	},

	cardValue(card) {
		return card === "A" || card === "B" ? 53 : Number(card);
	},

	moveJokerDown(deck, joker, steps) {
		for (let s = 0; s < steps; s++) {
			const idx = deck.indexOf(joker);
			deck.splice(idx, 1);
			const newIdx = idx === deck.length ? 1 : idx + 1;
			deck.splice(newIdx, 0, joker);
		}
	},

	tripleCut(deck) {
		const idxA = deck.indexOf("A");
		const idxB = deck.indexOf("B");
		const first = Math.min(idxA, idxB);
		const second = Math.max(idxA, idxB);

		const top = deck.slice(0, first);
		const middle = deck.slice(first, second + 1);
		const bottom = deck.slice(second + 1);

		deck.splice(0, deck.length, ...bottom, ...middle, ...top);
	},

	countCut(deck) {
		const bottomVal = this.cardValue(deck[deck.length - 1]);
		if (bottomVal >= 53) return;
		const topSlice = deck.slice(0, bottomVal);
		const middleSlice = deck.slice(bottomVal, deck.length - 1);
		const bottomCard = deck[deck.length - 1];
		deck.splice(0, deck.length, ...middleSlice, ...topSlice, bottomCard);
	},

	nextKeystreamValue(deck) {
		while (true) {
			this.moveJokerDown(deck, "A", 1);
			this.moveJokerDown(deck, "B", 2);
			this.tripleCut(deck);
			this.countCut(deck);

			const topVal = this.cardValue(deck[0]);
			const outputCard = deck[topVal];
			if (outputCard !== "A" && outputCard !== "B") {
				return ((this.cardValue(outputCard) - 1) % 26) + 1;
			}
		}
	},

	transformText(text, startingDeck, isEncrypt) {
		const deck = this.cloneDeck(startingDeck);
		let result = "";

		for (let i = 0; i < text.length; i++) {
			const ch = text[i];
			const upper = ch.toUpperCase();

			if (upper >= "A" && upper <= "Z") {
				const isLower = ch >= "a" && ch <= "z";
				const charVal = upper.charCodeAt(0) - 64; // 1..26
				const kVal = this.nextKeystreamValue(deck);

				let outVal;
				if (isEncrypt) {
					outVal = ((charVal + kVal - 1) % 26) + 1;
				} else {
					outVal = (charVal - kVal) % 26;
					if (outVal <= 0) outVal += 26;
				}

				const outChar = String.fromCharCode(outVal + 64);
				result += isLower ? outChar.toLowerCase() : outChar;
			} else {
				// Spaces, punctuation, digits stay untouched
				result += ch;
			}
		}
		return result;
	},

	encrypt(plaintext, startingDeck) {
		return this.transformText(plaintext, startingDeck, true);
	},

	decrypt(ciphertext, startingDeck) {
		return this.transformText(ciphertext, startingDeck, false);
	}
};

// ==========================================
// 2. API HELPERS WITH OFFLINE FALLBACKS
// ==========================================
async function fetchPostsSafe() {
	try {
		const res = await fetch(`${API_BASE}/api/posts`);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const posts = await res.json();
		localStorage.setItem("cached_posts", JSON.stringify(posts));
		return { posts, offline: false };
	} catch (err) {
		console.warn("Using cached/fallback posts:", err);
		const cached = JSON.parse(localStorage.getItem("cached_posts") || "null");
		return {
			posts: cached && cached.length ? cached : FALLBACK_POSTS,
			offline: true
		};
	}
}

async function createPostSafe(githubName, ciphertext) {
	const localPost = {
		id: `local-${Date.now()}`,
		github_name: githubName,
		ciphertext,
		created_at: "Saved Locally (Offline)"
	};

	try {
		const res = await fetch(`${API_BASE}/api/posts`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ github_name: githubName, ciphertext })
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		return { ok: true, offline: false };
	} catch (err) {
		console.warn("Saved post locally due to offline API:", err);
		const cached = JSON.parse(localStorage.getItem("cached_posts") || "[]");
		cached.unshift(localPost);
		localStorage.setItem("cached_posts", JSON.stringify(cached));
		return { ok: true, offline: true };
	}
}

async function fetchCodebookSafe(ownerGithub) {
	if (!ownerGithub) return { book: {}, offline: false };

	try {
		const res = await fetch(`${API_BASE}/api/codebook/${encodeURIComponent(ownerGithub)}`);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const data = await res.json();
		const book = data.book || {};
		localStorage.setItem(`codebook_${ownerGithub}`, JSON.stringify(book));
		return { book, offline: false };
	} catch (err) {
		console.warn("Using local codebook cache:", err);
		const cached = JSON.parse(localStorage.getItem(`codebook_${ownerGithub}`) || "{}");
		return { book: cached, offline: true };
	}
}

// ==========================================
// 3. UI HELPERS & EVENT LISTENERS
// ==========================================
function escapeHtml(str) {
	return String(str)
	.replace(/&/g, "&amp;")
	.replace(/</g, "&lt;")
	.replace(/>/g, "&gt;")
	.replace(/"/g, "&quot;");
}

function formatAuthorLabel(rawName) {
	if (rawName.startsWith("sc:")) {
		return `@${escapeHtml(rawName.slice(3))} <small>[SourceCraft]</small>`;
	}
	return `@${escapeHtml(rawName)} <small>[GitHub]</small>`;
}

function renderPosts(posts) {
	const feed = document.getElementById("post-feed");
	if (!posts.length) {
		feed.innerHTML = `<article><small>No encrypted posts yet. Be the first to post!</small></article>`;
		return;
	}

	feed.innerHTML = posts.map((post, idx) => {
		const author = post.github_name || "unknown";
		const cipher = post.ciphertext || "";
		const time = post.created_at || "";
		const hasKey = Array.isArray(myCodebook[author]) && myCodebook[author].length === 54;

		return `
		<article>
		<div class="post-header">
		<span><strong>${formatAuthorLabel(author)}</strong> <small>(${escapeHtml(time)})</small></span>
		<button
		type="button"
		id="decrypt-btn-${idx}"
		class="outline ${hasKey ? "" : "secondary"}"
		onclick="toggleDecrypt(${idx})"
		>
		${hasKey ? "Decrypt" : "No Key in Book"}
		</button>
		</div>
		<p
		id="post-text-${idx}"
		class="post-body encrypted"
		data-author="${escapeHtml(author)}"
		data-cipher="${escapeHtml(cipher)}"
		data-decrypted="false"
		>${escapeHtml(cipher)}</p>
		</article>
		`;
	}).join("");
}

function toggleDecrypt(idx) {
	const textEl = document.getElementById(`post-text-${idx}`);
	const btnEl = document.getElementById(`decrypt-btn-${idx}`);
	if (!textEl || !btnEl) return;

	const isDecrypted = textEl.dataset.decrypted === "true";
	if (isDecrypted) {
		textEl.textContent = textEl.dataset.cipher;
		textEl.classList.remove("decrypted");
		textEl.classList.add("encrypted");
		textEl.dataset.decrypted = "false";
		btnEl.textContent = "Decrypt";
		return;
	}

	const author = textEl.dataset.author;
	const deckKey = myCodebook[author];
	if (!Array.isArray(deckKey) || deckKey.length !== 54) {
		alert(`You don't have ${author}'s 54-card deck in your Codebook yet! Add it on the Codebook page first.`);
		return;
	}

	const plaintext = SolitaireCipher.decrypt(textEl.dataset.cipher, deckKey);
	textEl.textContent = plaintext;
	textEl.classList.remove("encrypted");
	textEl.classList.add("decrypted");
	textEl.dataset.decrypted = "true";
	btnEl.textContent = "Hide";
}

async function initForum() {
	currentUser = localStorage.getItem("my_github") || "";
	const badge = document.getElementById("active-user-badge");

	if (badge) {
		badge.innerHTML = currentUser
		? `Active Account: <strong>${formatAuthorLabel(currentUser)}</strong>`
		: `Active Account: <strong>Not signed in</strong> (<a href="./codebook/index.html">Open Codebook</a>)`;
	}

	const [postsResult, bookResult] = await Promise.all([
		fetchPostsSafe(),
														fetchCodebookSafe(currentUser)
	]);

	myCodebook = bookResult.book || {};

	const statusBanner = document.getElementById("api-status");
	if (statusBanner) {
		statusBanner.style.display = (postsResult.offline || bookResult.offline) ? "block" : "none";
	}

	renderPosts(postsResult.posts);
}

document.getElementById("post-form").addEventListener("submit", async (e) => {
	e.preventDefault();

	if (!currentUser) {
		alert("Please sign in with GitHub or SourceCraft on the Codebook page first!");
		return;
	}

	const myDeck = myCodebook[currentUser];
	if (!Array.isArray(myDeck) || myDeck.length !== 54) {
		alert("Save your personal 54-card deck on the Codebook page before posting!");
		return;
	}

	const input = document.getElementById("post-message");
	const rawMessage = input.value.trim();
	if (!rawMessage) return;

	const ciphertext = SolitaireCipher.encrypt(rawMessage, myDeck);
	const res = await createPostSafe(currentUser, ciphertext);

	const statusBanner = document.getElementById("api-status");
	if (statusBanner && res.offline) {
		statusBanner.style.display = "block";
	}

	input.value = "";
	await initForum();
});

initForum();
