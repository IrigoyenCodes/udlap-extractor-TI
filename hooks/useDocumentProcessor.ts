import { useState, useCallback, Dispatch, SetStateAction, useEffect } from 'react';
import { fileToBase64 } from '../utils/fileUtils';
import { parseSortableDate } from '../utils/dateUtils';
import {
    classifyAndExtractWithProvider,
    initializeProviders,
    getProviderStatuses,
    getActiveProvider,
    type ProviderType,
    type ProviderConfig
} from '../services/aiProviderService';
import type { AnyProcessedDocument } from '../types';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

interface ProcessingProgress {
    current: number;
    total: number;
    startTime: number | null;
}

interface UseDocumentProcessorReturn {
    processedData: AnyProcessedDocument[];
    setProcessedData: Dispatch<SetStateAction<AnyProcessedDocument[]>>;
    isLoading: boolean;
    loadingStatus: string;
    retryingIndex: number | null;
    processingProgress: ProcessingProgress;
    handleProcessFiles: (files: File[]) => Promise<{ successCount: number; failCount: number }>;
    handleRetryFile: (index: number, files: File[]) => Promise<void>;
}

export const useDocumentProcessor = (): UseDocumentProcessorReturn => {
    const [processedData, setProcessedData] = useState<AnyProcessedDocument[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingStatus, setLoadingStatus] = useState('');
    const [retryingIndex, setRetryingIndex] = useState<number | null>(null);
    const [processingProgress, setProcessingProgress] = useState<ProcessingProgress>({
        current: 0,
        total: 0,
        startTime: null,
    });

    const processOneFile = async (file: File): Promise<AnyProcessedDocument> => {
        const base64String = await fileToBase64(file);
        const data = await classifyAndExtractWithProvider(base64String, file.type);

        if (data.type === 'unknown') {
            throw new Error('No se pudo reconocer el tipo de documento.');
        }

        switch (data.type) {
            case 'workOrder':
                return {
                    type: 'workOrder',
                    orden: data.orden,
                    archivo: data.orden ? `${data.orden}.pdf` : file.name,
                    serie: data.serie,
                    fechaRegistro: data.fechaRegistro,
                    categoria: data.categoria,
                    descripcion: data.descripcion,
                    fechaCierre: data.fechaCierre,
                    originalFileName: file.name,
                };
            case 'supplyRequest':
                return {
                    type: 'supplyRequest',
                    orden: data.orden,
                    archivo: data.orden ? `${data.orden}.pdf` : file.name,
                    serie: data.serie,
                    fechaRegistro: data.fechaRegistro,
                    contador: data.contadorBN,
                    fechaEntrega: data.fechaEntrega,
                    originalFileName: file.name,
                };
            case 'uninstallation': {
                const archivoNombre = data.folio ? `${data.folio}.pdf` : file.name;
                return {
                    type: 'uninstallation',
                    orden: data.folio,
                    archivo: archivoNombre,
                    serie: data.serie,
                    fecha: data.fecha,
                    contadorBN: data.contadorBN,
                    contadorColor: data.contadorColor,
                    contadorEscaner: data.contadorEscaner,
                    link: archivoNombre,
                    comentarios: data.comentarios,
                    originalFileName: file.name,
                };
            }
            case 'installation': {
                const archivoNombre = data.folio ? `${data.folio}.pdf` : file.name;
                return {
                    type: 'installation',
                    orden: data.folio,
                    archivo: archivoNombre,
                    serie: data.serie,
                    fecha: data.fecha,
                    contadorBN: data.contadorBN,
                    link: archivoNombre,
                    comentarios: data.comentarios,
                    originalFileName: file.name,
                };
            }
        }
    };

    const makeErrorSentinel = (file: File, errorMessage: string): AnyProcessedDocument => ({
        type: 'workOrder',
        orden: 'Fallo de Procesamiento',
        archivo: file.name,
        serie: '',
        fechaRegistro: '',
        categoria: '',
        descripcion: '',
        fechaCierre: '',
        originalFileName: file.name,
        error: errorMessage,
    });

    const handleProcessFiles = useCallback(async (files: File[]) => {
        setIsLoading(true);
        setProcessedData([]);
        setProcessingProgress({ current: 0, total: files.length, startTime: Date.now() });

        const allData: AnyProcessedDocument[] = [];
        let activeProvider = 'AI';
        try {
            activeProvider = getActiveProvider();
        } catch (e) {
            // Ignore error if not fully initialized yet
        }

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            setProcessingProgress(prev => ({ ...prev, current: i + 1 }));
            setLoadingStatus(`Procesando con ${activeProvider} (${i + 1}/${files.length}): ${file.name}`);

            try {
                setLoadingStatus(`Clasificando con ${activeProvider}: ${file.name}`);
                const result = await processOneFile(file);
                setLoadingStatus(`Extrayendo datos con ${activeProvider}: ${file.name}`);
                allData.push(result);
            } catch (err) {
                console.error(`Fallo al procesar ${file.name}:`, err);
                const errorMessage = (err as Error).message || 'Ocurrió un error desconocido.';
                allData.push(makeErrorSentinel(file, errorMessage));
            }

            setProcessedData([...allData]);
            await delay(200);
        }

        const sortedData = [...allData].sort((a, b) => {
            const dateA = parseSortableDate('fechaRegistro' in a ? a.fechaRegistro : ('fecha' in a ? a.fecha : ''));
            const dateB = parseSortableDate('fechaRegistro' in b ? b.fechaRegistro : ('fecha' in b ? b.fecha : ''));
            return dateA - dateB;
        });

        setProcessedData(sortedData);
        setLoadingStatus('');
        setIsLoading(false);
        setProcessingProgress({ current: 0, total: 0, startTime: null });

        const successCount = allData.filter(d => d.orden !== 'Fallo de Procesamiento').length;
        const failCount = allData.length - successCount;
        return { successCount, failCount };
    }, []);

    const handleRetryFile = useCallback(async (index: number, files: File[]) => {
        setRetryingIndex(index);

        // Get the doc to retry using a functional read via a local ref approach
        setProcessedData(prevData => {
            const docToRetry = prevData[index];
            const originalFile = files.find(f => f.name === docToRetry?.originalFileName);

            if (!originalFile) {
                console.error('No se encontró el archivo original para reintentar.');
                setRetryingIndex(null);
                return prevData;
            }

            // Kick off the async work outside the setState callback
            processOneFile(originalFile)
                .then(newData => {
                    setProcessedData(prev => {
                        const updated = [...prev];
                        updated[index] = newData;
                        return updated;
                    });
                })
                .catch(err => {
                    const errorMessage = (err as Error).message || 'El intento de re-procesar falló.';
                    setProcessedData(prev => {
                        const updated = [...prev];
                        updated[index] = { ...updated[index], error: errorMessage };
                        return updated;
                    });
                })
                .finally(() => setRetryingIndex(null));

            return prevData; // No immediate change
        });
    }, []);

    return {
        processedData,
        setProcessedData,
        isLoading,
        loadingStatus,
        retryingIndex,
        processingProgress,
        handleProcessFiles,
        handleRetryFile,
    };
};
