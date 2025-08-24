import { BedrockClient, ListFoundationModelsCommand } from "@aws-sdk/client-bedrock";

export interface ChessModel {
  modelId: string;
  modelName: string;
  provider: string;
  supportsConverse: boolean;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export class ModelDiscoveryService {
  private client: BedrockClient;
  private cachedModels: ChessModel[] = [];
  private lastFetch: number = 0;
  private cacheTimeout = 5 * 60 * 1000; // 5 minutes

  constructor() {
    // Use default credential provider chain (will use ~/.aws/credentials)
    this.client = new BedrockClient({ 
      region: process.env.AWS_REGION || 'us-east-1'
    });
  }

  async getAvailableModels(): Promise<ChessModel[]> {
    console.log('🔍 ModelDiscoveryService.getAvailableModels called');
    
    const now = Date.now();
    
    // Return cached models if still valid
    if (this.cachedModels.length > 0 && (now - this.lastFetch) < this.cacheTimeout) {
      console.log('📋 Returning cached models:', this.cachedModels.length);
      return this.cachedModels;
    }

    console.log('🔄 Fetching fresh models from Bedrock...');
    console.log('AWS Region:', process.env.AWS_REGION || 'us-east-1');

    try {
      const command = new ListFoundationModelsCommand({
        byInferenceType: "ON_DEMAND"
      });
      
      console.log('📡 Sending ListFoundationModels request...');
      const response = await this.client.send(command);
      console.log('📥 Received response from Bedrock');
      
      const models = response.modelSummaries || [];
      console.log('📊 Total models found:', models.length);
      
      if (models.length > 0) {
        console.log('📋 Sample models:', models.slice(0, 3).map(m => ({
          id: m.modelId,
          name: m.modelName,
          provider: m.providerName
        })));
      }
      
      // Filter for text and multimodal models, exclude image/video-only models
      const filteredModels = models.filter(model => {
        const modelId = model.modelId || '';
        const modelName = model.modelName || '';
        
        // Exclude image-only models
        if (modelId.includes('image-generator') || 
            modelId.includes('embed-image') || 
            modelName.toLowerCase().includes('image generator') ||
            modelName.toLowerCase().includes('image embeddings')) {
          console.log('🚫 Excluding image model:', modelId);
          return false;
        }
        
        // Exclude embedding-only models (they can't generate text responses)
        if (modelId.includes('embed') && !modelId.includes('multimodal')) {
          console.log('🚫 Excluding embedding model:', modelId);
          return false;
        }
        
        // Include text and multimodal models
        const isTextModel = modelId.includes('text') || 
                           modelId.includes('instruct') || 
                           modelId.includes('chat') ||
                           modelId.includes('claude') ||
                           modelId.includes('llama') ||
                           modelId.includes('command') ||
                           modelId.includes('j2') ||
                           modelId.includes('mistral');
        
        const isMultimodal = modelName.toLowerCase().includes('multimodal') ||
                            modelId.includes('multimodal');
        
        if (isTextModel || isMultimodal) {
          console.log('✅ Including model:', modelId);
          return true;
        }
        
        console.log('🚫 Excluding unknown model type:', modelId);
        return false;
      });
      
      console.log('🎯 Chess-capable models found:', filteredModels.length);
      
      this.cachedModels = filteredModels.map(model => ({
        modelId: model.modelId || '',
        modelName: model.modelName || '',
        provider: model.providerName || '',
        supportsConverse: true,
        description: this.getModelDescription(model.modelId || ''),
        difficulty: this.getModelDifficulty(model.modelId || '')
      }));

      console.log('✅ Final processed models:', this.cachedModels);

      this.lastFetch = now;
      return this.cachedModels;
    } catch (error) {
      console.error('💥 Error fetching models:', error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        code: error.code || error.$metadata?.httpStatusCode,
        requestId: error.$metadata?.requestId
      });
      
      console.log('🔄 Falling back to default models...');
      const defaultModels = this.getDefaultModels();
      console.log('📋 Default models:', defaultModels);
      return defaultModels;
    }
  }

  private isChessCapableModel(modelId: string): boolean {
    // More inclusive filtering - include major model families
    const chessCapableModels = [
      'anthropic.claude',
      'meta.llama',
      'amazon.titan',
      'cohere.command',
      'ai21.j2',
      'mistral'
    ];
    
    console.log('🔍 Checking if model is chess capable:', modelId);
    const isCapable = chessCapableModels.some(capable => modelId.includes(capable));
    console.log('✅ Model', modelId, 'is chess capable:', isCapable);
    return isCapable;
  }

  private getModelDescription(modelId: string): string {
    // Provide generic descriptions based on provider
    if (modelId.includes('claude')) return 'Anthropic Claude - Strategic AI player';
    if (modelId.includes('llama')) return 'Meta Llama - Creative AI player';
    if (modelId.includes('titan')) return 'Amazon Titan - Reliable AI player';
    if (modelId.includes('command')) return 'Cohere Command - Analytical AI player';
    if (modelId.includes('j2')) return 'AI21 Jurassic - Thoughtful AI player';
    if (modelId.includes('mistral')) return 'Mistral AI - Efficient chess player';
    
    return 'AI chess player - Try it and see how it plays!';
  }

  private getModelDifficulty(modelId: string): 'beginner' | 'intermediate' | 'advanced' {
    // Beginner models - smaller/faster models
    if (modelId.includes('haiku') || modelId.includes('8b') || modelId.includes('small')) {
      return 'beginner';
    }
    
    // Advanced models - larger/more capable models  
    if (modelId.includes('opus') || modelId.includes('70b') || modelId.includes('large') || modelId.includes('ultra')) {
      return 'advanced';
    }
    
    // Everything else is intermediate
    return 'intermediate';
  }

  private getDefaultModels(): ChessModel[] {
    return [
      {
        modelId: 'anthropic.claude-3-haiku-20240307-v1:0',
        modelName: 'Claude 3 Haiku',
        provider: 'Anthropic',
        supportsConverse: true,
        description: 'Fast, beginner-friendly with educational focus',
        difficulty: 'beginner'
      }
    ];
  }
}
