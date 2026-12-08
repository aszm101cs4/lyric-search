// import modules
const express = require('express'); // Express framework
const path = require('path'); // to handle file dir paths

const app = express();

app.use(express.json()); // parse incoming JSON data for POST requests from frontend (not read-only)
app.use(express.static(path.join(__dirname, 'public'))); // configure server to serve static files from public dir (route def order matters)

// endpoint that searches LRCLIB lyrics by query string
app.get('/api/lyrics', async (request, response) => {
    const query = (request.query.q || '').trim();

    // reject emptpy search queries with 400 bad request status
    if (!query) {
        return response.status(400).json({ error: 'search query parameter q is required' });
    }

    try {
        // query LRCLIB search endpoint with encoded user input
        const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
        const apiResponse = await fetch(url, {
            method: 'GET',
            headers: {
                // send user-agent header (recommended by LRCLIB API docs: https://lrclib.net/docs)
                'User-Agent': 'LyricSearchApp v1.0 (https://github.com/aszm101cs4/lyric-search)'
            }
        });

        if (!apiResponse.ok) {
            return response.status(apiResponse.status).json({ error: 'failed to fetch lyrics from LRCLIB' });
        }

        const results = await apiResponse.json();

        // pick first matching track that contains plain or synced lyrics
        const match = Array.isArray(results)
            ? results.find((item) => item.plainLyrics || item.syncedLyrics) || results[0]
            : null;

        if (!match) {
            return response.status(404).json({ error: 'no matching tracks found' });
        }

        // prefer plain lyrics and fall back to synced lyrics if needed
        const rawLyrics = match.plainLyrics || match.syncedLyrics || '';

        return response.json({
            id: match.id,
            trackName: match.trackName || 'Unknown Track',
            artistName: match.artistName || 'Unknown Artist',
            albumName: match.albumName || 'Unknown Album',
            instrumental: Boolean(match.instrumental),
            lyrics: rawLyrics
        });
    } catch (err) {
        console.error('error querying LRCLIB:', err);
        return response.status(500).json({ error: 'internal server error while fetching lyrics' });
    }
});

// route root path to explainer.html
app.get('/', (request, response) => {
    response.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// export app for Vercel
module.exports = app;

// listen for incoming HTTP network requests (if run locally)
if (require.main === module) { // require.main = entry point file executed by Node, module = current JS file; only true when run from terminal
    const PORT = process.env.PORT || 3000; // process.env.PORT = environment var PORT set by host provider, 3000 = fallback for when running on PC
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}