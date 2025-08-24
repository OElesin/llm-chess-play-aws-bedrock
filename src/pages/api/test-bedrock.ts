import { NextApiRequest, NextApiResponse } from 'next';
import { BedrockClient, ListFoundationModelsCommand } from "@aws-sdk/client-bedrock";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  console.log('🧪 Testing Bedrock connection...');
  
  try {
    const client = new BedrockClient({ 
      region: process.env.AWS_REGION || 'us-east-1'
    });
    
    console.log('📡 Sending test request to Bedrock...');
    const command = new ListFoundationModelsCommand({});
    const response = await client.send(command);
    
    console.log('✅ Bedrock test successful');
    console.log('Models found:', response.modelSummaries?.length || 0);
    
    res.json({
      success: true,
      region: process.env.AWS_REGION || 'us-east-1',
      modelsFound: response.modelSummaries?.length || 0,
      sampleModels: response.modelSummaries?.slice(0, 3).map(m => ({
        id: m.modelId,
        name: m.modelName,
        provider: m.providerName
      })) || []
    });
  } catch (error) {
    console.error('❌ Bedrock test failed:', error);
    
    res.status(500).json({
      success: false,
      error: error.message,
      errorName: error.name,
      region: process.env.AWS_REGION || 'us-east-1',
      details: {
        code: error.code || error.$metadata?.httpStatusCode,
        requestId: error.$metadata?.requestId
      }
    });
  }
}
