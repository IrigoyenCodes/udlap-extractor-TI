import { GoogleGenAI, Type } from "@google/genai";
import type { UnifiedExtractedData } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Unified Schema: classify + extract in one call ---
const unifiedSchema = {
  type: Type.OBJECT,
  properties: {
    type: {
      type: Type.STRING,
      description: "The document type. Must be exactly one of: 'workOrder', 'supplyRequest', 'uninstallation', 'installation', or 'unknown'.",
    },
    // Shared fields
    serie: {
      type: Type.STRING,
      description: "The equipment serial number. Found explicitly to the right of the label 'Número de serie del equipo:'. It is usually the first part of the string before the hyphen (e.g., if it says 'CNB1N820PP - HP HP432FND', extract 'CNB1N820PP').",
    },
    // workOrder + supplyRequest
    orden: {
      type: Type.STRING,
      description: "The work order / folio number. Found to the right of 'Número:'. For uninstallation/installation documents, this is the folio number labeled 'Folio:' or 'No. de Solicitud'.",
    },
    fechaRegistro: {
      type: Type.STRING,
      description: "The opening/registration date. For workOrder: format DD-MM-YY. For supplyRequest: format MM/DD/YY. Found to the right of 'Abierto:'.",
    },
    // workOrder only
    categoria: {
      type: Type.STRING,
      description: "The service category. Found next to 'Categoría de Servicio' or 'Tipo de Servicio'. Example: 'CORRECTIVO'. Only for workOrder documents.",
    },
    descripcion: {
      type: Type.STRING,
      description: "A detailed narrative description of the problem, diagnosis, or the work performed. CRITICAL: This is often found as a standalone paragraph directly below the 'FALLA' section and right before the 'SERVICIO' section. It may also be found under headings like 'Segunda descripción del servicio:' or 'Segundo Diagnóstico:'. Capture the full paragraph of text.",
    },
    fechaCierre: {
      type: Type.STRING,
      description: "The closing date for workOrder. Format DD-MM-YY. Found to the right of 'Fecha y hora de término:'.",
    },
    // supplyRequest only
    contadorBN: {
      type: Type.STRING,
      description: "The Black and White counter reading. Found to the right of 'Contador B/N:'. Used in supplyRequest, uninstallation, and installation documents.",
    },
    fechaEntrega: {
      type: Type.STRING,
      description: "The delivery/closing date for supplyRequest. Format MM/DD/YY. Found to the right of 'Fecha y hora de término:'.",
    },
    // uninstallation + installation
    folio: {
      type: Type.STRING,
      description: "The folio number for uninstallation/installation documents. Found labeled 'Folio:' or 'No. de Solicitud'.",
    },
    fecha: {
      type: Type.STRING,
      description: "The date for uninstallation/installation documents. Format DD-MM-YY. Found labeled 'FECHA:'.",
    },
    contadorColor: {
      type: Type.STRING,
      description: "The Color counter reading. Found labeled 'CONTADOR COLOR:'. Only for uninstallation documents.",
    },
    contadorEscaner: {
      type: Type.STRING,
      description: "The Scanner counter reading. Found labeled 'CONTADOR ESCANER:'. Only for uninstallation documents.",
    },
    comentarios: {
      type: Type.STRING,
      description: "The service description text from the section 'Descripción del servicio'. Only for uninstallation and installation documents.",
    },
  },
  required: ["type"],
};

const unifiedPrompt = `
You are an expert OCR and data extraction system for UDLAP document management. Analyze this scanned PDF document and do TWO things in a single response:

1. CLASSIFY the document as one of:
   - 'workOrder': contains "DESCRIPCIÓN DEL SERVICIO" or "Servicio Solicitado y/o Falla Reportada" or "CORRECTIVO"
   - 'supplyRequest': lists supplies or has "Contador B/N:" prominently 
   - 'uninstallation': header says "FORMATO DE DESINSTALACIÓN DE EQUIPO" or mentions "retiro de equipo"
   - 'installation': header says "SOLICITUD DE INSTALACIÓN" or mentions "entrega de equipo"
   - 'unknown': cannot be determined

2. EXTRACT all relevant fields based on the document type. For fields that do not apply to this document type or cannot be found, return an empty string "".

Return ONLY the JSON object with all extracted data.`;

export const classifyAndExtractDocument = async (
  base64Pdf: string,
  mimeType: string = 'application/pdf'
): Promise<UnifiedExtractedData> => {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: {
      parts: [
        { inlineData: { mimeType, data: base64Pdf } },
        { text: unifiedPrompt }
      ]
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: unifiedSchema,
      temperature: 0,
    },
  });

  const parsed = JSON.parse(response.text.trim());
  return {
    type: parsed.type || 'unknown',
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
