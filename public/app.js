const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const statusText = document.getElementById('status-text');
const errorBox = document.getElementById('error-box');
const resultsGrid = document.getElementById('results-grid');
const trackTitle = document.getElementById('track-title');
const trackArtist = document.getElementById('track-artist');
const trackAlbum = document.getElementById('track-album');
const lyricsDisplay = document.getElementById('lyrics-display');
const vocabList = document.getElementById('vocab-list');

const STOP_WORDS = new Set([
    'about', 'after', 'again', 'being', 'could', 'every', 'first', 'found',
    'going', 'having', 'heard', 'light', 'little', 'never', 'other', 'place',
    'right', 'shall', 'since', 'still', 'their', 'there', 'these', 'thing',
    'think', 'those', 'through', 'under', 'where', 'which', 'while', 'would',
    'yours', 'yourself'
]);

let currentCleanLyrics = '';
let activeWord = '';

// remove timestamps [00:00.00]
function stripTimestamps(text) {
    return text.replace(/\[\d{2}:\d{2}(?:\.\d{1,2})?\]/g, '').trim();
}

// escape special chars before building regex
function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// rank words > 5 letters by length + frequency
function extractScoredVocabulary(lyricsText) {
    const tokens = lyricsText.toLowerCase().match(/[a-z']{6,}/g) || [];
    const counts = new Map();

    for (const rawToken of tokens) {
        const cleaned = rawToken.replace(/^'+|'+$/g, '');
        if (cleaned.length < 6 || STOP_WORDS.has(cleaned)) continue;
        counts.set(cleaned, (counts.get(cleaned) || 0) + 1);
    }

    return [...counts.entries()]
        .map(([word, count]) => ({
            word,
            count,
            score: word.length + count * 2
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 14);
}

// render lyrics with optional yellow highlight on selected vocabulary word
function renderLyricsWithHighlight(lyricsText, highlightWord) {
    if (!lyricsText) {
        lyricsDisplay.textContent = 'No lyrics available for this track.';
        return;
    }

    if (!highlightWord) {
        lyricsDisplay.textContent = lyricsText;
        return;
    }

    // escape HTML characters first
    const safeText = lyricsText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const regex = new RegExp(`\\b(${escapeRegExp(highlightWord)})\\b`, 'gi');
    lyricsDisplay.innerHTML = safeText.replace(regex, '<mark class="lyric-hit">$1</mark>');
}

// render clickable vocab tags
function renderVocabularyTags(scoredWords) {
    vocabList.innerHTML = '';
    activeWord = '';

    if (scoredWords.length === 0) {
        vocabList.textContent = 'No vocabulary words above 6 letters found.';
        return;
    }

    scoredWords.forEach(({ word, count }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vocab-tag';
        btn.textContent = `${word} (${count}x)`;

        btn.addEventListener('click', () => {
            // toggle highlight off if clicking already active word
            activeWord = activeWord === word ? '' : word;

            document.querySelectorAll('.vocab-tag').forEach((el) => {
                el.classList.toggle('active', el === btn && activeWord !== '');
            });

            renderLyricsWithHighlight(currentCleanLyrics, activeWord);
        });

        vocabList.appendChild(btn);
    });
}

// call /api/lyrics route + update UI
async function handleSearch() {
    const query = searchInput.value.trim();
    if (!query) return;

    errorBox.classList.add('hidden');
    resultsGrid.classList.add('hidden');
    statusText.classList.remove('hidden');
    searchBtn.disabled = true;

    try {
        const res = await fetch(`/api/lyrics?q=${encodeURIComponent(query)}`);
        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.error || 'Could not retrieve lyrics');
        }

        trackTitle.textContent = data.trackName;
        trackArtist.textContent = `Artist: ${data.artistName}`;
        trackAlbum.textContent = `Album: ${data.albumName}`;

        currentCleanLyrics = stripTimestamps(data.lyrics);
        const scoredWords = extractScoredVocabulary(currentCleanLyrics);

        renderLyricsWithHighlight(currentCleanLyrics, '');
        renderVocabularyTags(scoredWords);
        resultsGrid.classList.remove('hidden');
    } catch (err) {
        errorBox.textContent = err.message;
        errorBox.classList.remove('hidden');
    } finally {
        statusText.classList.add('hidden');
        searchBtn.disabled = false;
    }
}

searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') handleSearch();
});