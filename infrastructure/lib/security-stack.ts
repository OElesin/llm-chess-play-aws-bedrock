import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { TaggingStrategy } from './tagging-strategy';

export interface SecurityStackProps extends cdk.StackProps {
  gamesTableArn: string;
  movesTableArn: string;
}

export class SecurityStack extends cdk.Stack {
  public readonly appRunnerExecutionRole: iam.Role;
  public readonly appRunnerInstanceRole: iam.Role;

  constructor(scope: Construct, id: string, props: SecurityStackProps) {
    super(scope, id, props);

    const appName = this.node.tryGetContext('app-name') || 'llm-chess-game';
    
    // Apply comprehensive tagging strategy
    TaggingStrategy.applyStandardTags(this, TaggingStrategy.getResourceTypeTags('security'));
    TaggingStrategy.applySecurityTags(this);

    // App Runner Execution Role
    // This role is used by App Runner to pull images from ECR and write logs to CloudWatch
    this.appRunnerExecutionRole = new iam.Role(this, 'AppRunnerExecutionRole', {
      roleName: `${appName}-apprunner-execution-role`,
      assumedBy: new iam.ServicePrincipal('build.apprunner.amazonaws.com'),
      description: 'Execution role for App Runner service to access ECR and CloudWatch',
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSAppRunnerServicePolicyForECRAccess'),
      ],
    });
    
    // Apply specific tags for this role
    cdk.Tags.of(this.appRunnerExecutionRole).add('RoleType', 'ExecutionRole');
    cdk.Tags.of(this.appRunnerExecutionRole).add('Service', 'AppRunner');

    // Add CloudWatch Logs permissions
    this.appRunnerExecutionRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'logs:CreateLogGroup',
          'logs:CreateLogStream',
          'logs:PutLogEvents',
          'logs:DescribeLogGroups',
          'logs:DescribeLogStreams',
        ],
        resources: [
          `arn:aws:logs:${this.region}:${this.account}:log-group:/aws/apprunner/${appName}*`,
        ],
      })
    );

    // App Runner Instance Role
    // This role is used by the application running inside App Runner containers
    this.appRunnerInstanceRole = new iam.Role(this, 'AppRunnerInstanceRole', {
      roleName: `${appName}-apprunner-instance-role`,
      assumedBy: new iam.ServicePrincipal('tasks.apprunner.amazonaws.com'),
      description: 'Instance role for App Runner service to access AWS services',
    });
    
    // Apply specific tags for this role
    cdk.Tags.of(this.appRunnerInstanceRole).add('RoleType', 'InstanceRole');
    cdk.Tags.of(this.appRunnerInstanceRole).add('Service', 'AppRunner');

    // Add Bedrock permissions
    this.appRunnerInstanceRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'bedrock:InvokeModel',
          'bedrock:ListFoundationModels',
          'bedrock:GetFoundationModel',
        ],
        resources: ['*'], // Bedrock models don't have specific ARNs
      })
    );

    // Add DynamoDB permissions for games table
    this.appRunnerInstanceRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'dynamodb:GetItem',
          'dynamodb:PutItem',
          'dynamodb:UpdateItem',
          'dynamodb:DeleteItem',
          'dynamodb:Query',
          'dynamodb:Scan',
        ],
        resources: [
          props.gamesTableArn,
          `${props.gamesTableArn}/index/*`, // GSI access
        ],
      })
    );

    // Add DynamoDB permissions for moves table
    this.appRunnerInstanceRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'dynamodb:GetItem',
          'dynamodb:PutItem',
          'dynamodb:UpdateItem',
          'dynamodb:DeleteItem',
          'dynamodb:Query',
          'dynamodb:Scan',
        ],
        resources: [
          props.movesTableArn,
          `${props.movesTableArn}/index/*`, // GSI access
        ],
      })
    );

    // Output the role ARNs
    new cdk.CfnOutput(this, 'AppRunnerExecutionRoleArn', {
      value: this.appRunnerExecutionRole.roleArn,
      description: 'ARN of the App Runner execution role',
      exportName: `${appName}-execution-role-arn`,
    });

    new cdk.CfnOutput(this, 'AppRunnerInstanceRoleArn', {
      value: this.appRunnerInstanceRole.roleArn,
      description: 'ARN of the App Runner instance role',
      exportName: `${appName}-instance-role-arn`,
    });
  }
}