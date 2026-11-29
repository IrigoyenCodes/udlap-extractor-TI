// Shared checks for the serverless AI endpoints.
// The API keys only ever live here, on the server (Vercel environment variables).

const DEFAULT_ORIGINS = [
    'https://udlap-extractor-ti.vercel.app',
    'http://localhost:3000',
    'http://localhost:5173',
];

// Extra allowed origins can be added in Vercel as a comma-separated ALLOWED_ORIGINS variable.
const allowedOrigins = () => [
    ...DEFAULT_ORIGINS,
    ...(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
];

// Only accept requests sent by the app's own pages, so other websites
// cannot spend the API quota through visitors' browsers.
export function rejectForeignOrigin(req, res) {
    const origin = req.headers.origin;
    if (!origin) return false; // same-origin GET requests may omit the header
    if (allowedOrigins().includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        return false;
    }
    res.status(403).json({ error: 'Origin not allowed' });
    return true;
}

export function requireOrigin(req, res) {
    if (!req.headers.origin) {
        res.status(403).json({ error: 'Origin required' });
        return true;
    }
    return rejectForeignOrigin(req, res);
}
