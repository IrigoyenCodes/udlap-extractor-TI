// Utility functions for PDF to image conversion
// This will convert PDF pages to images for vision models like Ollama

declare global {
  var pdfjsLib: any;
}

// PDF.js worker setup (will be loaded dynamically)
let pdfJsLoaded = false;

const loadPdfJs = async (): Promise<void> => {
  if (pdfJsLoaded) return;

  // Load PDF.js from CDN if not already loaded
  if (globalThis.pdfjsLib === undefined) {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';

    await new Promise<void>((resolve) => {
      script.onload = () => {
        globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        pdfJsLoaded = true;
        resolve();
      };
      document.head.appendChild(script);
    });
  } else {
    pdfJsLoaded = true;
  }
};

// Convert PDF base64 to image (first page)
export const convertPdfToImage = async (
  pdfBase64: string,
  mimeType: string = 'application/pdf',
  pageNum: number = 1,
  maxWidth: number = 1024,
  quality: number = 0.9
): Promise<string> => {
  await loadPdfJs();

  try {
    // Remove data URL prefix if present
    const base64Data = pdfBase64.replace(/^data:application\/pdf;base64,/, '');
    const binaryData = atob(base64Data);
    const bytes = new Uint8Array(binaryData.length);

    for (let i = 0; i < binaryData.length; i++) {
      bytes[i] = binaryData.codePointAt(i)!;
    }

    // Load PDF document
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    const pdf = await loadingTask.promise;

    // Get first page
    const page = await pdf.getPage(pageNum);

    // Calculate scale to fit within maxWidth
    const viewport = page.getViewport({ scale: 1 });
    const scale = Math.min(maxWidth / viewport.width, 2); // Cap at 2x scale
    const scaledViewport = page.getViewport({ scale });

    // Create canvas
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Could not get canvas context');

    canvas.width = scaledViewport.width;
    canvas.height = scaledViewport.height;

    // Render PDF page to canvas
    const renderContext = {
      canvasContext: context,
      viewport: scaledViewport,
    };

    // Crucial fix: explicitly await the render task, then clean up
    const renderTask = page.render(renderContext);
    await renderTask.promise;

    // Convert canvas to base64 image
    const imageDataUrl = canvas.toDataURL('image/jpeg', quality);

    // Cleanup to prevent memory leaks and canvas reuse errors
    canvas.width = 0;
    canvas.height = 0;

    // Return just the base64 data without the prefix
    return imageDataUrl.replace(/^data:image\/jpeg;base64,/, '');

  } catch (error) {
    console.error('Error converting PDF to image:', error);
    throw new Error(`Failed to convert PDF to image: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

// Convert PDF base64 to multiple images (all pages)
export const convertPdfToImages = async (
  pdfBase64: string,
  mimeType: string = 'application/pdf',
  maxWidth: number = 1024,
  quality: number = 0.9
): Promise<string[]> => {
  await loadPdfJs();

  try {
    // Remove data URL prefix if present
    const base64Data = pdfBase64.replace(/^data:application\/pdf;base64,/, '');
    const binaryData = atob(base64Data);
    const bytes = new Uint8Array(binaryData.length);

    for (let i = 0; i < binaryData.length; i++) {
      bytes[i] = binaryData.codePointAt(i)!;
    }

    // Load PDF document
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;

    const images: string[] = [];

    // Convert each page
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      try {
        const image = await convertPdfToImage(pdfBase64, mimeType, pageNum, maxWidth, quality);
        images.push(image);
      } catch (error) {
        console.error(`Error converting page ${pageNum}:`, error);
        // Continue with other pages
      }
    }

    return images;

  } catch (error) {
    console.error('Error converting PDF to multiple images:', error);
    throw new Error(`Failed to convert PDF to images: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

// Check if input is a PDF
export const isPdfMimeType = (mimeType: string): boolean => {
  return mimeType === 'application/pdf' || mimeType === 'application/x-pdf';
};

// Alternative: Use browser's built-in conversion if available
export const convertPdfToImageNative = async (
  pdfBase64: string,
  mimeType: string = 'application/pdf'
): Promise<string> => {
  // This is a fallback method that might work in some browsers
  // For now, we'll rely on the PDF.js method above
  return convertPdfToImage(pdfBase64, mimeType);
};

// Preprocess image for better OCR results
export const preprocessImage = async (
  imageData: string,
  enhanceContrast: boolean = true,
  convertToGrayscale: boolean = true
): Promise<string> => {
  try {
    // Create image from base64
    const img = new Image();
    img.src = `data:image/jpeg;base64,${imageData}`;

    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    // Create canvas for processing
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    canvas.width = img.width;
    canvas.height = img.height;

    // Draw image
    ctx.drawImage(img, 0, 0);

    if (convertToGrayscale || enhanceContrast) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const red = data[i];
        const green = data[i + 1];
        const blue = data[i + 2];

        if (convertToGrayscale) {
          // Convert to grayscale
          const gray = red * 0.299 + green * 0.587 + blue * 0.114;
          data[i] = gray;
          data[i + 1] = gray;
          data[i + 2] = gray;
        }

        if (enhanceContrast) {
          // Enhance contrast
          const factor = 1.5; // Contrast factor
          for (let j = 0; j < 3; j++) {
            data[i + j] = Math.min(255, Math.max(0, factor * (data[i + j] - 128) + 128));
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    }

    // Convert back to base64
    return canvas.toDataURL('image/jpeg', 0.9).replace(/^data:image\/jpeg;base64,/, '');

  } catch (error) {
    console.error('Error preprocessing image:', error);
    // Return original image if preprocessing fails
    return imageData;
  }
};
