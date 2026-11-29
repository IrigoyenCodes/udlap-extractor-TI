# 📄 UDLAP Document Extractor

> **Built for the IT ServiceDesk — Universidad de las Américas Puebla (UDLAP)**

A solo side project born out of frustration with a painfully manual process: every week, dozens of PDFs from work orders, supply requests, installations, and uninstallations had to be opened one by one, data hand-copied into Excel, and files renamed by hand. This tool automates all of that using AI.

**Upload PDFs → AI classifies & extracts data → Review in table → Export to Excel or renamed ZIP.**

---

## 🎯 The Problem It Solves

The ServiceDesk IT team at UDLAP processes hundreds of documents per month across four formats:
- **Órdenes de Trabajo** (Work Orders)
- **Pedidos de Suministros** (Supply Requests)
- **Formatos de Desinstalación** (Uninstallations)
- **Solicitudes de Instalación** (Installations)

Previously, each document had to be opened manually, its fields transcribed into a shared Excel spreadsheet, and the file renamed to match its order number — all by hand. With scanned PDFs, this meant reading blurry images and guessing at handwriting. It was slow, error-prone, and genuinely boring.

This app eliminates that entirely.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🤖 **AI Classification** | Automatically identifies document type from content |
| 🔍 **OCR Extraction** | Pulls structured fields from scanned PDFs |
| 📊 **Live Dashboard** | Real-time breakdown by type and category as documents process |
| ✏️ **Inline Editing** | Correct any AI error directly in the table before exporting |
| 📈 **Excel Export** | Styled `.xlsx` file — font, bold headers, column widths pre-set |
| 📦 **ZIP Download** | Batch download PDFs auto-renamed to their order numbers |
| 📋 **Clipboard Copy** | TSV copy for pasting directly into Excel/Google Sheets |
| 🔄 **Retry on Failure** | Re-process individual files without restarting the batch |
| ⏱️ **Progress + ETA** | Shows file-by-file progress and estimated remaining time |
| 🖼️ **PDF Thumbnails** | Visual preview of each uploaded document |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 5.8 |
| Build | Vite 6.2 |
| AI (primary) | Google Gemini 2.5 Flash (`@google/genai`) |
| AI (secondary) | OpenRouter — Qwen3 VL 30B |
| PDF Rendering | PDF.js |
| Excel Export | SheetJS (XLSX) |
| ZIP Generation | JSZip + FileSaver.js |
| Deployment | Vercel (serverless API route for key security) |
| Styling | Tailwind CSS |

---

## 🚀 Getting Started

### Prerequisites
- Node.js ≥ 18
- A [Google Gemini API key](https://aistudio.google.com/app/apikey) (free tier available)
- Optionally, an [OpenRouter API key](https://openrouter.ai/) for the secondary provider

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/IrigoyenCodes/udlap-extractor-TI.git
cd udlap-extractor-TI

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env.local
# Edit .env.local and fill in your API keys

# 4. Run locally (Vercel CLI, so the /api functions run too)
npx vercel dev
```

`npm run dev` only starts the Vite frontend; the AI calls need the `/api` functions, so use `vercel dev` locally.

### Environment Variables

Create a `.env.local` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
OPENROUTER_API_KEY=your_openrouter_api_key_here   # Optional
```

> ⚠️ Never commit `.env.local`. It is already in `.gitignore`.

### Deploy to Vercel

```bash
npm i -g vercel
vercel
```

Set `GEMINI_API_KEY` and `OPENROUTER_API_KEY` in your Vercel project environment variables. Every AI call goes through the `/api/gemini` and `/api/openrouter` serverless functions, so the keys never reach the browser. The functions only accept requests from the app's own origin; add other domains with an `ALLOWED_ORIGINS` variable (comma-separated).

---

## 📂 Project Structure

```
udlap-extractor-TI/
├── api/
│   ├── _lib/guard.js          # Origin check shared by the functions
│   ├── gemini.js              # Gemini calls (key stays server-side)
│   └── openrouter.js          # OpenRouter calls (key stays server-side)
├── components/
│   ├── Dashboard.tsx          # Real-time stats and charts
│   ├── PreviewModal.tsx       # Editable data table
│   ├── HelpModal.tsx          # User guide
│   ├── PdfThumbnail.tsx       # Per-file preview
│   └── Icons.tsx              # SVG icon components
├── hooks/
│   └── useDocumentProcessor.ts  # Core processing loop, progress, retry logic
├── services/
│   ├── aiProviderService.ts   # Multi-provider manager (auto-detect, fallback)
│   ├── geminiService.ts       # Direct Gemini API client
│   └── openRouterService.ts   # OpenRouter API client
├── utils/
│   ├── excelUtils.ts          # Excel generation with styling
│   ├── pdfImageUtils.ts       # PDF → image conversion for vision models
│   ├── dateUtils.ts           # Date parsing for two Spanish document formats
│   └── fileUtils.ts           # File → base64 conversion
├── types.ts                   # Full TypeScript type definitions
└── App.tsx                    # Main application shell
```

---

## 🤖 How the AI Pipeline Works

```
PDF Upload
    │
    ▼
Convert to base64
    │
    ▼
Single Gemini/openrouter qwen30vl call: classify + extract simultaneously
    │
    ├── type: 'workOrder'       → extract orden, serie, fechaRegistro, categoria, descripcion, fechaCierre
    ├── type: 'supplyRequest'   → extract orden, serie, fechaRegistro, contadorBN, fechaEntrega
    ├── type: 'uninstallation'  → extract folio, serie, fecha, contadorBN, contadorColor, contadorEscaner, comentarios
    ├── type: 'installation'    → extract folio, serie, fecha, contadorBN, comentarios
    └── type: 'unknown'         → marked as failed, retry available
    │
    ▼
If Gemini fails → auto-fallback to OpenRouter (Qwen3 VL)
    │
    ▼
Map to typed document object → sort by date → render to table
```

---

## 👤 Author

**Santiago Irigoyen**
Solo project — designed, built, and deployed independently.
IT ServiceDesk Department, UDLAP — 2025–2026

> *"The process was too manual and too boring to keep doing by hand."*

---

## 📄 License

MIT License. Use it, fork it, adapt it.
If it saves you time the way it saved mine — that's the whole point.