#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/database-stack';
import { SecurityStack } from '../lib/security-stack';
import { AppRunnerStack } from '../lib/app-runner-stack';
import { MonitoringStack } from '../lib/monitoring-stack';
import { TaggingStrategy } from '../lib/tagging-strategy';

const app = new cdk.App();

// Get context values
const appName = app.node.tryGetContext('app-name') || 'llm-chess-game';
const environment = app.node.tryGetContext('environment') || 'production';
const awsRegion = app.node.tryGetContext('aws-region') || 'us-east-1';

// Environment configuration
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: awsRegion,
};

// Common tags for all stacks
const commonTags = {
  Project: appName,
  Environment: environment,
  ManagedBy: 'CDK',
};

// Database Stack - Creates DynamoDB tables
const databaseStack = new DatabaseStack(app, `${appName}-database-stack`, {
  env,
  tags: commonTags,
  description: 'DynamoDB tables for LLM Chess Game',
});

// Security Stack - Creates IAM roles and policies
const securityStack = new SecurityStack(app, `${appName}-security-stack`, {
  env,
  tags: commonTags,
  description: 'IAM roles and policies for LLM Chess Game',
  gamesTableArn: databaseStack.gamesTable.tableArn,
  movesTableArn: databaseStack.movesTable.tableArn,
});

// App Runner Stack - Creates ECR repository and App Runner service
const appRunnerStack = new AppRunnerStack(app, `${appName}-apprunner-stack`, {
  env,
  tags: commonTags,
  description: 'App Runner service and ECR repository for LLM Chess Game',
  executionRoleArn: securityStack.appRunnerExecutionRole.roleArn,
  instanceRoleArn: securityStack.appRunnerInstanceRole.roleArn,
  gamesTableName: databaseStack.gamesTable.tableName,
  movesTableName: databaseStack.movesTable.tableName,
});

// Monitoring Stack - Creates CloudWatch dashboards and alarms
const monitoringStack = new MonitoringStack(app, `${appName}-monitoring-stack`, {
  env,
  tags: commonTags,
  description: 'CloudWatch monitoring for LLM Chess Game',
  appRunnerServiceArn: appRunnerStack.appRunnerService.serviceArn,
  gamesTableName: databaseStack.gamesTable.tableName,
  movesTableName: databaseStack.movesTable.tableName,
});

// Stack dependencies
securityStack.addDependency(databaseStack);
appRunnerStack.addDependency(securityStack);
appRunnerStack.addDependency(databaseStack);
monitoringStack.addDependency(appRunnerStack);
monitoringStack.addDependency(databaseStack);

// Apply comprehensive tagging strategy to all stacks
const stacks = [
  { stack: databaseStack, type: 'database' as const },
  { stack: securityStack, type: 'security' as const },
  { stack: appRunnerStack, type: 'compute' as const },
  { stack: monitoringStack, type: 'monitoring' as const },
];

stacks.forEach(({ stack, type }) => {
  // Apply standard tags with resource type specific tags
  TaggingStrategy.applyStandardTags(stack, TaggingStrategy.getResourceTypeTags(type));
  
  // Apply cost optimization and allocation tags
  TaggingStrategy.applyCostOptimizationTags(stack);
  TaggingStrategy.applyCostAllocationTags(stack);
  
  // Apply lifecycle management tags
  TaggingStrategy.applyLifecycleManagementTags(stack);
  
  // Apply security tags
  TaggingStrategy.applySecurityTags(stack);
  
  // Apply monitoring tags for all stacks (for observability)
  TaggingStrategy.applyMonitoringTags(stack);
});

// Add stack-level tags
cdk.Tags.of(databaseStack).add('StackType', 'Database');
cdk.Tags.of(securityStack).add('StackType', 'Security');
cdk.Tags.of(appRunnerStack).add('StackType', 'Compute');
cdk.Tags.of(monitoringStack).add('StackType', 'Monitoring');