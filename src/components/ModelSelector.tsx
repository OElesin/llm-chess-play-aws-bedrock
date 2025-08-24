import React, { useState, useEffect } from 'react';

interface ChessModel {
  modelId: string;
  modelName: string;
  provider: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

interface ModelSelectorProps {
  onModelSelect: (modelId: string) => void;
  selectedModel?: string;
  playerType: 'white' | 'black';
}

export default function ModelSelector({ 
  onModelSelect, 
  selectedModel, 
  playerType 
}: ModelSelectorProps) {
  const [models, setModels] = useState<ChessModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAvailableModels();
  }, []);

  const fetchAvailableModels = async () => {
    console.log('🔍 Fetching available models...');
    try {
      setLoading(true);
      const response = await fetch('/api/models/available');
      console.log('📥 Models API response status:', response.status);
      
      const data = await response.json();
      console.log('📥 Models API response data:', data);
      
      if (response.ok) {
        console.log('✅ Models loaded successfully:', data.models.length);
        setModels(data.models);
        if (data.message) {
          console.log('ℹ️ API message:', data.message);
        }
      } else {
        console.error('❌ Models API error:', data.error);
        setError(data.error || 'Failed to fetch models');
      }
    } catch (err) {
      console.error('💥 Network error fetching models:', err);
      setError('Network error while fetching models');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="model-selector p-4 bg-white rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-3">
          Select AI Model for {playerType === 'white' ? 'White' : 'Black'}
        </h3>
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="model-selector p-4 bg-white rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-3">
          Select AI Model for {playerType === 'white' ? 'White' : 'Black'}
        </h3>
        <div className="text-red-600 mb-3">{error}</div>
        <button 
          onClick={fetchAvailableModels}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="model-selector p-4 bg-white rounded-lg shadow">
      <h3 className="text-lg font-semibold mb-3">
        Select AI Model for {playerType === 'white' ? 'White' : 'Black'}
      </h3>
      
      <div className="space-y-3 max-h-64 overflow-y-auto">
        {models.map((model) => (
          <div
            key={model.modelId}
            className={`model-card p-3 border rounded-lg cursor-pointer transition-all ${
              selectedModel === model.modelId
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }`}
            onClick={() => {
              console.log('🎯 Model selected:', model.modelId, 'for player:', playerType);
              onModelSelect(model.modelId);
            }}
          >
            <div className="flex justify-between items-start mb-2">
              <h4 className="font-semibold text-sm">{model.modelName}</h4>
              <div className="flex items-center gap-2">
                {selectedModel === model.modelId && (
                  <span className="text-blue-500 text-sm">✓</span>
                )}
                <span className={`px-2 py-1 text-xs rounded ${
                  model.difficulty === 'beginner' ? 'bg-green-100 text-green-800' :
                  model.difficulty === 'intermediate' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {model.difficulty}
                </span>
              </div>
            </div>
            
            <p className="text-xs text-gray-600 mb-2">{model.description}</p>
            
            <div className="flex justify-between items-center text-xs text-gray-500">
              <span>Provider: {model.provider}</span>
            </div>
          </div>
        ))}
      </div>
      
      {models.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No compatible models found in your AWS account.
          <br />
          Please ensure you have access to Bedrock models.
        </div>
      )}
    </div>
  );
}
