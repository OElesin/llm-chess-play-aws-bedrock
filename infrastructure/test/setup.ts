// Jest setup file for CDK tests

// Mock AWS SDK calls to prevent actual AWS API calls during testing
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('@aws-sdk/client-bedrock');
jest.mock('@aws-sdk/client-ecr');

// Set up test environment variables
process.env.AWS_REGION = 'us-east-1';
process.env.AWS_ACCOUNT_ID = '123456789012';
process.env.CDK_DEFAULT_REGION = 'us-east-1';
process.env.CDK_DEFAULT_ACCOUNT = '123456789012';