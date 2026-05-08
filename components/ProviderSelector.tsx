import React, { useState, useEffect } from 'react';
import { getProviderManager, type ProviderType, type ProviderConfig, type ProviderStatus } from '../services/aiProviderService';

interface ProviderSelectorProps {
  onConfigChange?: (config: ProviderConfig) => void;
  className?: string;
}

const ProviderSelector: React.FC<ProviderSelectorProps> = ({ onConfigChange, className = '' }) => {
  const [config, setConfig] = useState<ProviderConfig>({
    preferredProvider: 'auto',
    enableFallback: true,
  });
  const [providerStatuses, setProviderStatuses] = useState<ProviderStatus[]>([]);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    checkProviders();
  }, []);

  const checkProviders = async () => {
    setIsChecking(true);
    try {
      const manager = getProviderManager(config);
      await manager.initialize();
      setProviderStatuses(manager.getProviderStatuses());
    } catch (error) {
      console.error('Error checking providers:', error);
    } finally {
      setIsChecking(false);
    }
  };

  const handleProviderChange = (provider: ProviderType) => {
    const newConfig = { ...config, preferredProvider: provider };
    setConfig(newConfig);
    onConfigChange?.(newConfig);
    
    // Re-check providers with new config
    const manager = getProviderManager(newConfig);
    manager.initialize().then(() => {
      setProviderStatuses(manager.getProviderStatuses());
    });
  };

  const handleFallbackToggle = (enableFallback: boolean) => {
    const newConfig = { ...config, enableFallback };
    setConfig(newConfig);
    onConfigChange?.(newConfig);
  };

  const getStatusIcon = (status: ProviderStatus) => {
    if (!status.available) {
      return (
        <svg className="w-4 h-4 text-red-500" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
        </svg>
      );
    }
    return (
      <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
      </svg>
    );
  };

  const getProviderName = (provider: ProviderType) => {
    switch (provider) {
      case 'ollama':
        return 'Ollama (Free Local)';
      case 'gemini':
        return 'Google Gemini (Paid)';
      case 'auto':
        return 'Auto (Best Available)';
      default:
        return provider;
    }
  };

  const getProviderDescription = (provider: ProviderType) => {
    switch (provider) {
      case 'ollama':
        return 'Free, runs locally. Requires Ollama installation and vision model.';
      case 'gemini':
        return 'High accuracy, cloud-based. Requires API key and costs per usage.';
      case 'auto':
        return 'Automatically selects the best available provider (prefers free options).';
      default:
        return '';
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">AI Provider Selection</h3>
        <p className="text-sm text-gray-600">
          Choose which AI service to use for PDF processing. You can switch between free local options and paid cloud services.
        </p>
      </div>

      {/* Provider Selection */}
      <div className="mb-6">
        <fieldset>
          <legend className="block text-sm font-medium text-gray-700 mb-3">
            Preferred Provider
          </legend>
          <div className="space-y-3">
            {(['auto', 'ollama', 'gemini'] as ProviderType[]).map((provider) => (
              <div key={provider} className="relative">
                <input
                  type="radio"
                  id={provider}
                  name="provider"
                  value={provider}
                  checked={config.preferredProvider === provider}
                  onChange={() => handleProviderChange(provider)}
                  className="sr-only"
                  aria-label={`Select ${getProviderName(provider)}`}
                />
                <label
                  htmlFor={provider}
                  className={`
                    block w-full p-4 border-2 rounded-lg cursor-pointer transition-colors
                    ${config.preferredProvider === provider 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="flex items-start">
                    <div className="flex-shrink-0 mt-1">
                      <div className={`
                        w-4 h-4 rounded-full border-2
                        ${config.preferredProvider === provider 
                          ? 'border-blue-500 bg-blue-500' 
                          : 'border-gray-300'
                        }
                      `}>
                        {config.preferredProvider === provider && (
                          <div className="w-full h-full rounded-full bg-white" style={{ margin: '2px' }} />
                        )}
                      </div>
                    </div>
                    <div className="ml-3 flex-1">
                      <div className="flex items-center">
                        <span className="font-medium text-gray-900">
                          {getProviderName(provider)}
                        </span>
                        {providerStatuses.find(s => s.provider === provider) && 
                          getStatusIcon(providerStatuses.find(s => s.provider === provider))
                        }
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {getProviderDescription(provider)}
                      </p>
                    </div>
                  </div>
                </label>
              </div>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Fallback Toggle */}
      <div className="mb-6">
        <label htmlFor="fallback-toggle" className="flex items-center">
          <input
            id="fallback-toggle"
            type="checkbox"
            checked={config.enableFallback}
            onChange={(e) => handleFallbackToggle(e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <span className="ml-2 text-sm text-gray-700">
            Enable fallback to other providers if preferred provider fails
          </span>
        </label>
      </div>

      {/* Provider Status */}
      {providerStatuses.length > 0 && (
        <div className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Provider Status</h4>
          <div className="space-y-2">
            {providerStatuses.map((status) => (
              <div key={status.provider} className="flex items-center justify-between text-sm">
                <div className="flex items-center">
                  {getStatusIcon(status)}
                  <span className="ml-2 font-medium">
                    {getProviderName(status.provider)}
                  </span>
                </div>
                <div className="text-right">
                  <span className={status.available ? 'text-green-600' : 'text-red-600'}>
                    {status.available ? 'Available' : 'Unavailable'}
                  </span>
                  {status.error && (
                    <p className="text-xs text-gray-500 mt-1 max-w-xs">
                      {status.error}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Refresh Button */}
      <div className="mt-4 pt-4 border-t">
        <button
          onClick={checkProviders}
          disabled={isChecking}
          className={`
            px-4 py-2 text-sm font-medium rounded-md transition-colors
            ${isChecking 
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
              : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
            }
          `}
        >
          {isChecking ? 'Checking...' : 'Refresh Provider Status'}
        </button>
      </div>

      {/* Setup Instructions */}
      <div className="mt-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Setup Instructions</h4>
        <div className="space-y-2 text-xs text-gray-600">
          <div>
            <strong>Ollama Setup:</strong>
            <ol className="ml-4 mt-1 list-decimal">
              <li>Install Ollama: <code className="bg-gray-200 px-1 rounded">curl -fsSL https://ollama.ai/install.sh | sh</code></li>
              <li>Download vision model: <code className="bg-gray-200 px-1 rounded">ollama pull llava</code></li>
              <li>Start Ollama service</li>
            </ol>
          </div>
          <div>
            <strong>Gemini Setup:</strong>
            <ol className="ml-4 mt-1 list-decimal">
              <li>Get API key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener" className="text-blue-600 hover:underline">Google AI Studio</a></li>
              <li>Add API key to environment variables</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProviderSelector;
