import type { UnifiedExtractedData } from '../types';
import { convertPdfToImage, isPdfMimeType } from '../utils/pdfImageUtils';

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const OPENROUTER_MODEL = 'qwen/qwen3-vl-30b-a3b-thinking';

const unifiedPrompt = `You are an expert OCR and data extraction system for UDLAP document management. Analyze this scanned document image and do TWO things in a single JSON response:

1. CLASSIFY the document as one of:
   - "workOrder": contains "DESCRIPCIÓN DEL SERVICIO" or "Servicio Solicitado y/o Falla Reportada" or "CORRECTIVO"
   - "supplyRequest": lists supplies or has "Contador B/N:" prominently
   - "uninstallation": header says "FORMATO DE DESINSTALACIÓN DE EQUIPO" or mentions "retiro de equipo"
   - "installation": header says "SOLICITUD DE INSTALACIÓN" or mentions "entrega de equipo"
   - "unknown": cannot be determined

2. EXTRACT all relevant fields. For fields not applicable or not found, use "".

Return ONLY a valid JSON object with these exact keys:
{
  "type": "workOrder|supplyRequest|uninstallation|installation|unknown",
  "serie": "",
  "orden": "",
  "fechaRegistro": "",
  "categoria": "",
  "descripcion": "",
  "fechaCierre": "",
  "contadorBN": "",
  "fechaEntrega": "",
  "folio": "",
  "fecha": "",
  "contadorColor": "",
  "contadorEscaner": "",
  "comentarios": ""
}

Field notes:
- serie: equipment serial number explicitly to the right of 'Número de serie del equipo:'. It is usually the first part before the hyphen (e.g. if it says 'CNB1N820PP - HP', extract 'CNB1N820PP')
- orden: number to the right of 'Número:'
- fechaRegistro: date to the right of 'Abierto:'. workOrder=DD-MM-YY, supplyRequest=MM/DD/YY
- fechaCierre: workOrder closing date to the right of 'Fecha y hora de término:'. Format DD-MM-YY
- fechaEntrega: supplyRequest closing date to the right of 'Fecha y hora de término:'. Format MM/DD/YY
- folio: uninstallation/installation folio number labeled 'Folio:' or 'No. de Solicitud'
- fecha: uninstallation/installation date labeled 'FECHA:'. Format DD-MM-YY
- descripcion: detailed narrative description of the work performed or problem found. CRITICAL: Look for a standalone paragraph located directly below the 'FALLA' section and immediately before the 'SERVICIO' section. It may also be under headings like 'Segunda descripción del servicio:' or 'Segundo Diagnóstico:'. Capture the full text block.`;

const callOpenRouter = async (imageBase64: string): Promise<string> => {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set');

    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:5173',
            'X-Title': 'UDLAP Extractor',
        },
        body: JSON.stringify({
            model: OPENROUTER_MODEL,
            messages: [
                {
                    role: 'user',
                    content: [
                        {
                            type: 'image_url',
                            image_url: { url: `data:image/jpeg;base64,${imageBase64}` },
                        },
                        {
                            type: 'text',
                            text: unifiedPrompt,
                        },
                    ],
                },
            ],
            response_format: { type: 'json_object' },
        }),
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenRouter API error ${response.status}: ${err}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
};

export const checkOpenRouterAvailability = async (): Promise<boolean> => {
    try {
        const apiKey = process.env.OPENROUTER_API_KEY;
        if (!apiKey) return false;

        const response = await fetch(`${OPENROUTER_BASE_URL}/models`, {
            headers: { 'Authorization': `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(5000),
        });
        return response.ok;
    } catch {
        return false;
    }
};

export const classifyAndExtractWithOpenRouter = async (
    base64Pdf: string,
    mimeType: string
): Promise<UnifiedExtractedData> => {
    if (!isPdfMimeType(mimeType)) {
        throw new Error('OpenRouter Qwen3 VL requires a PDF input');
    }

    const imageBase64 = await convertPdfToImage(base64Pdf, mimeType);
    const rawResponse = await callOpenRouter(imageBase64);

    let parsed: any;
    try {
        const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
        parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawResponse);
    } catch {
        console.error('[OpenRouter] Failed to parse JSON response:', rawResponse);
        throw new Error('Invalid JSON response from OpenRouter');
    }

    const type = parsed.type?.trim().toLowerCase();
    let normalizedType: UnifiedExtractedData['type'] = 'unknown';
    if (type?.includes('workorder') || type === 'workorder') normalizedType = 'workOrder';
    else if (type?.includes('supplyrequest') || type === 'supplyrequest') normalizedType = 'supplyRequest';
    else if (type?.includes('uninstallation')) normalizedType = 'uninstallation';
    else if (type?.includes('installation')) normalizedType = 'installation';
    else if (parsed.type === 'workOrder') normalizedType = 'workOrder';
    else if (parsed.type === 'supplyRequest') normalizedType = 'supplyRequest';
    else if (parsed.type === 'uninstallation') normalizedType = 'uninstallation';
    else if (parsed.type === 'installation') normalizedType = 'installation';

    console.log('[OpenRouter] Classified as:', normalizedType, '| Raw type:', parsed.type);

    return {
        type: normalizedType,
        serie: parsed.serie || '',
        orden: parsed.orden || '',
        folio: parsed.folio || '',
        fechaRegistro: parsed.fechaRegistro || '',
        categoria: parsed.categoria || '',
        descripcion: parsed.descripcion || '',
        fechaCierre: parsed.fechaCierre || '',
        contadorBN: parsed.contadorBN || '',
        fechaEntrega: parsed.fechaEntrega || '',
        fecha: parsed.fecha || '',
        contadorColor: parsed.contadorColor || '',
        contadorEscaner: parsed.contadorEscaner || '',
        comentarios: parsed.comentarios || '',
    };
};
