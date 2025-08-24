import { NextApiRequest, NextApiResponse } from 'next';
import { ModelDiscoveryService } from '../../../lib/model-discovery';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const modelService = new ModelDiscoveryService();
    const models = await modelService.getAvailableModels();
    
    // If no models found, provide helpful error message
    if (models.length === 0) {
      return res.status(200).json({ 
        models: [],
        message: 'No Bedrock models found. Please ensure you have requested access to Bedrock models in the AWS Console.',
        helpUrl: 'https://console.aws.amazon.com/bedrock/home?region=us-east-1#/modelaccess'
      });
    }
    
    res.json({ models });
  } catch (error) {
    console.error('Error fetching available models:', error);
    
    // Provide more specific error messages
    let errorMessage = 'Failed to fetch available models';
    if (error.name === 'UnauthorizedOperation' || error.name === 'AccessDenied') {
      errorMessage = 'Access denied to Bedrock. Please check your AWS credentials and permissions.';
    } else if (error.name === 'ServiceUnavailable') {
      errorMessage = 'Bedrock service is not available in this region. Try us-east-1.';
    }
    
    res.status(500).json({ 
      error: errorMessage,
      details: error.message,
      region: process.env.AWS_REGION || 'us-east-1'
    });
  }
}
