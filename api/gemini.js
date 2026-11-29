// Serverless function for Vercel: every Gemini call goes through here,
// so GEMINI_API_KEY stays on the server and never reaches the browser.

import { GoogleGenAI } from '@google/genai';
import { rejectForeignOrigin, requireOrigin } from './_lib/guard.js';

const MODEL = 'gemini-2.5-flash';

export default async function handler(req, res) {
    if (rejectForeignOrigin(req, res)) return;

    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        return res.status(204).end();
    }

    // GET: lets the app know whether Gemini is configured, without exposing the key
    if (req.method === 'GET') {
        return res.status(200).json({ available: !!process.env.GEMINI_API_KEY });
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }
    if (requireOrigin(req, res)) return;

    if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Gemini is not configured' });
    }

    try {
        const { action, base64Pdf, mimeType = 'application/pdf', prompt, schema } = req.body || {};
        if (!base64Pdf || !prompt) {
            return res.status(400).json({ error: 'Missing base64Pdf or prompt' });
        }

        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const contents = { parts: [{ inlineData: { mimeType, data: base64Pdf } }, { text: prompt }] };

        let config;
        switch (action) {
            case 'classify':
                config = { temperature: 0 };
                break;
            case 'extract':
            case 'unified':
                config = { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 };
                break;
            default:
                return res.status(400).json({ error: 'Invalid action' });
        }

        const response = await ai.models.generateContent({ model: MODEL, contents, config });
        return res.status(200).json({ text: response.text });

    } catch (error) {
        console.error('Gemini API Error:', error);
        return res.status(500).json({ error: 'Failed to process request', message: error.message });
    }
}
