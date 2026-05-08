// Serverless function for Vercel/Netlify
// This runs on the server, keeping your API key hidden

import { GoogleGenAI } from '@google/genai';

export default async function handler(req, res) {
    // Handle CORS preflight
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { action, base64Pdf, mimeType = 'application/pdf', prompt, schema } = req.body;

        // API key is stored in environment variable on the server
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

        let response;

        switch (action) {
            case 'classify':
                response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: {
                        parts: [
                            { inlineData: { mimeType, data: base64Pdf } },
                            { text: prompt }
                        ]
                    },
                    config: { temperature: 0 }
                });
                break;

            case 'extract':
                response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: {
                        parts: [
                            { inlineData: { mimeType, data: base64Pdf } },
                            { text: prompt }
                        ]
                    },
                    config: {
                        responseMimeType: 'application/json',
                        responseSchema: schema
                    }
                });
                break;

            default:
                return res.status(400).json({ error: 'Invalid action' });
        }

        return res.status(200).json({ text: response.text });

    } catch (error) {
        console.error('Gemini API Error:', error);
        return res.status(500).json({
            error: 'Failed to process request',
            message: error.message
        });
    }
}
