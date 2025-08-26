import { NextApiRequest, NextApiResponse } from 'next';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BedrockClient, ListFoundationModelsCommand } from '@aws-sdk/client-bedrock';

interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  version: string;
  services: {
    dynamodb: 'healthy' | 'unhealthy' | 'unknown';
    bedrock: 'healthy' | 'unhealthy' | 'unknown';
  };
  environment: {
    nodeEnv: string;
    awsRegion: string;
    gamesTable: string;
    movesTable: string;
  };
  uptime: number;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<HealthCheckResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      services: {
        dynamodb: 'unknown',
        bedrock: 'unknown',
      },
      environment: {
        nodeEnv: process.env.NODE_ENV || 'development',
        awsRegion: process.env.AWS_REGION || 'us-east-1',
        gamesTable: process.env.GAMES_TABLE_NAME || 'not-configured',
        movesTable: process.env.MOVES_TABLE_NAME || 'not-configured',
      },
      uptime: process.uptime(),
    });
  }

  const healthCheck: HealthCheckResponse = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    services: {
      dynamodb: 'unknown',
      bedrock: 'unknown',
    },
    environment: {
      nodeEnv: process.env.NODE_ENV || 'development',
      awsRegion: process.env.AWS_REGION || 'us-east-1',
      gamesTable: process.env.GAMES_TABLE_NAME || 'not-configured',
      movesTable: process.env.MOVES_TABLE_NAME || 'not-configured',
    },
    uptime: process.uptime(),
  };

  // Check DynamoDB connectivity
  try {
    const dynamoClient = new DynamoDBClient({
      region: process.env.AWS_REGION || 'us-east-1',
    });
    
    // Simple operation to test connectivity
    await dynamoClient.send({
      $metadata: {},
      input: {},
    } as any);
    
    healthCheck.services.dynamodb = 'healthy';
  } catch (error) {
    console.error('DynamoDB health check failed:', error);
    healthCheck.services.dynamodb = 'unhealthy';
    healthCheck.status = 'unhealthy';
  }

  // Check Bedrock connectivity
  try {
    const bedrockClient = new BedrockClient({
      region: process.env.AWS_REGION || 'us-east-1',
    });
    
    // Test Bedrock connectivity by listing models
    const command = new ListFoundationModelsCommand({});
    await bedrockClient.send(command);
    
    healthCheck.services.bedrock = 'healthy';
  } catch (error) {
    console.error('Bedrock health check failed:', error);
    healthCheck.services.bedrock = 'unhealthy';
    // Don't mark overall status as unhealthy for Bedrock issues
    // as the app can still function without AI features
  }

  // Set appropriate HTTP status code
  const httpStatus = healthCheck.status === 'healthy' ? 200 : 503;
  
  res.status(httpStatus).json(healthCheck);
}