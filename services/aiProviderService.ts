import type { UnifiedExtractedData } from '../types';
import { classifyAndExtractDocument } from './geminiService';
import { checkOpenRouterAvailability, classifyAndExtractWithOpenRouter } from './openRouterService';
import { isPdfMimeType } from '../utils/pdfImageUtils';

export type ProviderType = 'openrouter' | 'gemini' | 'auto';

export interface ProviderStatus {
  provider: ProviderType;
  available: boolean;
  error?: string;
}

export interface ProviderConfig {
  preferredProvider: ProviderType;
  enableFallback: boolean;
  geminiApiKey?: string;
  openRouterApiKey?: string;
}

class AIProviderManager {
  private config: ProviderConfig;
  private readonly providerStatus: Map<ProviderType, ProviderStatus> = new Map();
  private initialized = false;

  constructor(config: ProviderConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    const [geminiStatus, openRouterStatus] = await Promise.all([
      this.checkGeminiStatus(),
      this.checkOpenRouterStatus(),
    ]);

    this.providerStatus.set('gemini', geminiStatus);
    this.providerStatus.set('openrouter', openRouterStatus);

    this.initialized = true;
    console.log('AI Provider Manager initialized:', this.getProviderStatuses());
  }

  private async checkGeminiStatus(): Promise<ProviderStatus> {
    try {
      const response = await fetch('/api/gemini', { signal: AbortSignal.timeout(8000) });
      const { available } = response.ok ? await response.json() : { available: false };
      return { provider: 'gemini', available: !!available, error: available ? undefined : 'Gemini is not configured on the server' };
    } catch (error) {
      return { provider: 'gemini', available: false, error: error instanceof Error ? error.message : 'Failed to reach /api/gemini' };
    }
  }

  private async checkOpenRouterStatus(): Promise<ProviderStatus> {
    try {
      const available = await checkOpenRouterAvailability();
      return { provider: 'openrouter', available, error: available ? undefined : 'OpenRouter API key not set or unreachable' };
    } catch (error) {
      return { provider: 'openrouter', available: false, error: error instanceof Error ? error.message : 'Failed to connect to OpenRouter' };
    }
  }

  getProviderStatuses(): ProviderStatus[] {
    return Array.from(this.providerStatus.values());
  }

  getAvailableProviders(): ProviderType[] {
    return this.getProviderStatuses().filter(s => s.available).map(s => s.provider);
  }

  getBestProvider(): ProviderType {
    if (!this.initialized) throw new Error('Provider manager not initialized. Call initialize() first.');
    const availableProviders = this.getAvailableProviders();
    if (availableProviders.length === 0) throw new Error('No AI providers available.');

    if (this.config.preferredProvider === 'auto') {
      // Priority: OpenRouter (free cloud, best quality) → Gemini (limited free)
      if (availableProviders.includes('openrouter')) return 'openrouter';
      if (availableProviders.includes('gemini')) return 'gemini';
    }

    if (availableProviders.includes(this.config.preferredProvider)) return this.config.preferredProvider;
    if (this.config.enableFallback && availableProviders.length > 0) return availableProviders[0];
    throw new Error(`Preferred provider '${this.config.preferredProvider}' is not available and fallback is disabled.`);
  }

  async classifyAndExtract(base64Pdf: string, mimeType: string): Promise<UnifiedExtractedData> {
    await this.initialize();

    const best = this.getBestProvider();
    const providers = this.config.enableFallback
      ? [best, ...this.getAvailableProviders().filter(p => p !== best)]
      : [best];

    for (const provider of providers) {
      try {
        console.log(`Attempting classify+extract with ${provider}...`);

        if (provider === 'openrouter') {
          const result = await classifyAndExtractWithOpenRouter(base64Pdf, mimeType);
          if (result.type === 'unknown') throw new Error('OpenRouter could not classify document. Falling back.');
          return result;

        } else if (provider === 'gemini') {
          const result = await classifyAndExtractDocument(base64Pdf, mimeType);
          if (result.type === 'unknown') throw new Error('Gemini could not classify document. Falling back.');
          return result;
        }

      } catch (error) {
        console.error(`classify+extract failed with ${provider}:`, error);
        if (providers.indexOf(provider) === providers.length - 1) throw error;
      }
    }

    throw new Error('All providers failed to classify and extract document');
  }

  updateConfig(newConfig: Partial<ProviderConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.initialized = false;
  }

  getConfig(): ProviderConfig {
    return { ...this.config };
  }
}

let providerManager: AIProviderManager | null = null;

export const getProviderManager = (config?: ProviderConfig): AIProviderManager => {
  const defaultConfig: ProviderConfig = { preferredProvider: 'auto', enableFallback: true };
  if (!providerManager) {
    providerManager = new AIProviderManager(config || defaultConfig);
  } else if (config) {
    providerManager.updateConfig(config);
  }
  return providerManager;
};

export const initializeProviders = async (config?: ProviderConfig): Promise<void> => {
  await getProviderManager(config).initialize();
};

export const getProviderStatuses = (): ProviderStatus[] => {
  return getProviderManager().getProviderStatuses();
};

export const classifyAndExtractWithProvider = async (base64Pdf: string, mimeType: string): Promise<UnifiedExtractedData> => {
  return await getProviderManager().classifyAndExtract(base64Pdf, mimeType);
};

export const getActiveProvider = (): ProviderType => {
  return getProviderManager().getBestProvider();
};
