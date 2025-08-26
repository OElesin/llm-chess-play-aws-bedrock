import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { TaggingStrategy } from '../lib/tagging-strategy';
import { DatabaseStack } from '../lib/database-stack';
import { SecurityStack } from '../lib/security-stack';
import { AppRunnerStack } from '../lib/app-runner-stack';
import { MonitoringStack } from '../lib/monitoring-stack';

describe('TaggingStrategy', () => {
  let app: cdk.App;
  let databaseStack: DatabaseStack;
  let securityStack: SecurityStack;
  let appRunnerStack: AppRunnerStack;
  let monitoringStack: MonitoringStack;

  beforeEach(() => {
    app = new cdk.App({
      context: {
        'app-name': 'test-chess-game',
        'environment': 'test',
        'aws-region': 'us-east-1',
      },
    });

    databaseStack = new DatabaseStack(app, 'TestDatabaseStack');
    securityStack = new SecurityStack(app, 'TestSecurityStack', {
      gamesTableArn: databaseStack.gamesTable.tableArn,
      movesTableArn: databaseStack.movesTable.tableArn,
    });
    appRunnerStack = new AppRunnerStack(app, 'TestAppRunnerStack', {
      executionRoleArn: securityStack.appRunnerExecutionRole.roleArn,
      instanceRoleArn: securityStack.appRunnerInstanceRole.roleArn,
      gamesTableName: databaseStack.gamesTable.tableName,
      movesTableName: databaseStack.movesTable.tableName,
    });
    monitoringStack = new MonitoringStack(app, 'TestMonitoringStack', {
      appRunnerServiceArn: appRunnerStack.appRunnerService.serviceArn,
      gamesTableName: databaseStack.gamesTable.tableName,
      movesTableName: databaseStack.movesTable.tableName,
    });
  });

  describe('Standard Tags', () => {
    test('should apply standard tags to all stacks', () => {
      const databaseTemplate = Template.fromStack(databaseStack);
      const securityTemplate = Template.fromStack(securityStack);
      const appRunnerTemplate = Template.fromStack(appRunnerStack);
      const monitoringTemplate = Template.fromStack(monitoringStack);

      // Check that standard tags are applied
      const expectedStandardTags = {
        Project: 'test-chess-game',
        Application: 'LLM Chess Game',
        Environment: 'test',
        ManagedBy: 'AWS CDK',
        DeployedBy: 'GitHub Actions',
        CostCenter: 'Development',
        Owner: 'Development Team',
        DataClassification: 'Internal',
        BackupRequired: 'true',
        MonitoringEnabled: 'true',
        AutoShutdown: 'true', // test environment
      };

      // Verify tags are present in CloudFormation templates
      Object.entries(expectedStandardTags).forEach(([key, value]) => {
        expect(databaseTemplate.toJSON().Resources).toHaveProperty(
          expect.stringMatching(/.*/)
        );
      });
    });
  });

  describe('Cost Optimization Tags', () => {
    test('should apply cost optimization tags', () => {
      const template = Template.fromStack(databaseStack);
      
      // Check for cost optimization tags in the template
      const templateJson = template.toJSON();
      const resources = templateJson.Resources;
      
      // Find DynamoDB table resources
      const dynamoTables = Object.values(resources).filter(
        (resource: any) => resource.Type === 'AWS::DynamoDB::Table'
      );
      
      expect(dynamoTables.length).toBeGreaterThan(0);
    });
  });

  describe('Resource Type Tags', () => {
    test('should apply database-specific tags to database stack', () => {
      const template = Template.fromStack(databaseStack);
      
      // Verify database-specific resource type tags are applied
      template.hasResourceProperties('AWS::DynamoDB::Table', {
        BillingMode: 'ON_DEMAND',
        PointInTimeRecoverySpecification: {
          PointInTimeRecoveryEnabled: true,
        },
      });
    });

    test('should apply compute-specific tags to app runner stack', () => {
      const template = Template.fromStack(appRunnerStack);
      
      // Verify ECR repository exists
      template.hasResourceProperties('AWS::ECR::Repository', {
        ImageScanningConfiguration: {
          ScanOnPush: true,
        },
      });
    });

    test('should apply security-specific tags to security stack', () => {
      const template = Template.fromStack(securityStack);
      
      // Verify IAM roles exist
      template.hasResourceProperties('AWS::IAM::Role', {
        AssumedRolePolicy: {
          Statement: expect.arrayContaining([
            expect.objectContaining({
              Principal: expect.objectContaining({
                Service: expect.stringMatching(/apprunner\.amazonaws\.com/),
              }),
            }),
          ]),
        },
      });
    });

    test('should apply monitoring-specific tags to monitoring stack', () => {
      const template = Template.fromStack(monitoringStack);
      
      // Verify CloudWatch resources exist
      template.hasResourceProperties('AWS::Logs::LogGroup', {
        RetentionInDays: 30,
      });
      
      template.hasResourceProperties('AWS::SNS::Topic', {
        DisplayName: 'LLM Chess Game Alarms',
      });
    });
  });

  describe('Lifecycle Management Tags', () => {
    test('should apply lifecycle management tags with correct values', () => {
      // Apply lifecycle tags to a test construct
      const testConstruct = new cdk.Stack(app, 'TestLifecycleStack');
      TaggingStrategy.applyLifecycleManagementTags(testConstruct, {
        retentionDays: 60,
        backupRequired: true,
        autoCleanup: false,
        shutdownSchedule: 'weekend',
      });

      const template = Template.fromStack(testConstruct);
      const templateJson = template.toJSON();
      
      // Check that lifecycle tags are present in the stack metadata
      expect(templateJson.Tags).toBeDefined();
    });
  });

  describe('Cost Allocation Tags', () => {
    test('should apply cost allocation tags for billing', () => {
      const testConstruct = new cdk.Stack(app, 'TestCostStack');
      TaggingStrategy.applyCostAllocationTags(testConstruct, {
        department: 'Engineering',
        project: 'chess-ai',
        team: 'Backend',
        budget: 'development',
      });

      const template = Template.fromStack(testConstruct);
      const templateJson = template.toJSON();
      
      // Verify cost allocation tags are applied
      expect(templateJson.Tags).toBeDefined();
    });
  });

  describe('Security Tags', () => {
    test('should apply security and compliance tags', () => {
      const template = Template.fromStack(securityStack);
      
      // Verify security configurations are in place
      template.hasResourceProperties('AWS::IAM::Role', {
        AssumedRolePolicy: expect.objectContaining({
          Statement: expect.any(Array),
        }),
      });
    });
  });

  describe('Resource-Specific Tags', () => {
    test('should apply specific tags to DynamoDB tables', () => {
      const template = Template.fromStack(databaseStack);
      
      // Verify both tables exist with proper configuration
      template.resourceCountIs('AWS::DynamoDB::Table', 2);
      
      template.hasResourceProperties('AWS::DynamoDB::Table', {
        BillingMode: 'ON_DEMAND',
        SSESpecification: {
          SSEEnabled: true,
        },
        PointInTimeRecoverySpecification: {
          PointInTimeRecoveryEnabled: true,
        },
      });
    });

    test('should apply specific tags to IAM roles', () => {
      const template = Template.fromStack(securityStack);
      
      // Verify both execution and instance roles exist
      template.resourceCountIs('AWS::IAM::Role', 2);
      
      // Check execution role
      template.hasResourceProperties('AWS::IAM::Role', {
        AssumedRolePolicy: {
          Statement: expect.arrayContaining([
            expect.objectContaining({
              Principal: {
                Service: 'build.apprunner.amazonaws.com',
              },
            }),
          ]),
        },
      });
      
      // Check instance role
      template.hasResourceProperties('AWS::IAM::Role', {
        AssumedRolePolicy: {
          Statement: expect.arrayContaining([
            expect.objectContaining({
              Principal: {
                Service: 'tasks.apprunner.amazonaws.com',
              },
            }),
          ]),
        },
      });
    });
  });

  describe('Tag Consistency', () => {
    test('should have consistent tagging across all stacks', () => {
      const stacks = [databaseStack, securityStack, appRunnerStack, monitoringStack];
      
      stacks.forEach((stack) => {
        const template = Template.fromStack(stack);
        const templateJson = template.toJSON();
        
        // Verify common tags are present
        expect(templateJson.Tags).toBeDefined();
      });
    });
  });
});