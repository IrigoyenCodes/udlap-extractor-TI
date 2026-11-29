// Serverless function for Vercel: every OpenRouter call goes through here,
// so OPENROUTER_API_KEY stays on the server and never reaches the browser.

import { rejectForeignOrigin, requireOrigin } from './_lib/guard.js';

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const MODEL = 'qwen/qwen3-vl-30b-a3b-thinking'; // fixed here so callers cannot pick a pricier model

export default async function handler(req, res) {
    if (rejectForeignOrigin(req, res)) return;

    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        return res.status(204).end();
    }

    const apiKey = process.env.OPENROUTER_API_KEY;

    // GET: lets the app know whether OpenRouter is configured and reachable
    if (req.method === 'GET') {
        if (!apiKey) return res.status(200).json({ available: false });
        try {
            const r = await fetch(`${OPENROUTER_BASE_URL}/models`, {
                headers: { Authorization: `Bearer ${apiKey}` },
                signal: AbortSignal.timeout(5000),
            });
            return res.status(200).json({ available: r.ok });
        } catch {
            return res.status(200).json({ available: false });
        }
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }
    if (requireOrigin(req, res)) return;

    if (!apiKey) {
        return res.status(503).json({ error: 'OpenRouter is not configured' });
    }

    const { imageBase64, prompt } = req.body || {};
    if (!imageBase64 || !prompt) {
        return res.status(400).json({ error: 'Missing imageBase64 or prompt' });
    }

    try {
        const r = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': req.headers.origin || 'https://udlap-extractor-ti.vercel.app',
                'X-Title': 'UDLAP Extractor',
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [{
                    role: 'user',
                    content: [
                        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
                        { type: 'text', text: prompt },
                    ],
                }],
                response_format: { type: 'json_object' },
            }),
        });

        if (!r.ok) {
            const err = await r.text();
            console.error('OpenRouter API error:', r.status, err);
            return res.status(502).json({ error: `OpenRouter API error ${r.status}` });
        }

        const data = await r.json();
        return res.status(200).json({ text: data.choices?.[0]?.message?.content || '' });

    } catch (error) {
        console.error('OpenRouter request failed:', error);
        return res.status(500).json({ error: 'Failed to process request', message: error.message });
    }
}
