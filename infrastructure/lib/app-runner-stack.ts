import * as cdk from 'aws-cdk-lib';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as apprunner from 'aws-cdk-lib/aws-apprunner';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { TaggingStrategy } from './tagging-strategy';

export interface AppRunnerStackProps extends cdk.StackProps {
  executionRoleArn: string;
  instanceRoleArn: string;
  gamesTableName: string;
  movesTableName: string;
}

export class AppRunnerStack extends cdk.Stack {
  public readonly ecrRepository: ecr.Repository;
  public readonly appRunnerService: apprunner.Service;

  constructor(scope: Construct, id: string, props: AppRunnerStackProps) {
    super(scope, id, props);

    const appName = this.node.tryGetContext('app-name') || 'llm-chess-game';
    const awsRegion = this.node.tryGetContext('aws-region') || 'us-east-1';
    
    // Apply comprehensive tagging strategy
    TaggingStrategy.applyStandardTags(this, TaggingStrategy.getResourceTypeTags('compute'));
    TaggingStrategy.applyCostOptimizationTags(this);
    TaggingStrategy.applySecurityTags(this);

    // ECR Repository
    this.ecrRepository = new ecr.Repository(this, 'ECRRepository', {
      repositoryName: `${appName}`,
      imageScanOnPush: true,
      imageTagMutability: ecr.TagMutability.MUTABLE,
      lifecycleRules: [
        {
          description: 'Keep last 10 images',
          maxImageCount: 10,
          rulePriority: 1,
        },
        {
          description: 'Delete untagged images after 1 day',
          maxImageAge: cdk.Duration.days(1),
          rulePriority: 2,
          tagStatus: ecr.TagStatus.UNTAGGED,
        },
      ],
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For development - change to RETAIN for production
    });
    
    // Apply specific tags for ECR repository
    cdk.Tags.of(this.ecrRepository).add('RepositoryType', 'Container');
    cdk.Tags.of(this.ecrRepository).add('ImageScanning', 'Enabled');
    TaggingStrategy.applyStandardTags(this.ecrRepository, TaggingStrategy.getResourceTypeTags('storage'));

    // Grant GitHub Actions access to push images (if using GitHub Actions)
    // This would typically be done through OIDC provider, but for simplicity we'll output the repository URI
    
    // Output ECR repository details
    new cdk.CfnOutput(this, 'ECRRepositoryURI', {
      value: this.ecrRepository.repositoryUri,
      description: 'URI of the ECR repository',
      exportName: `${appName}-ecr-repository-uri`,
    });

    new cdk.CfnOutput(this, 'ECRRepositoryName', {
      value: this.ecrRepository.repositoryName,
      description: 'Name of the ECR repository',
      exportName: `${appName}-ecr-repository-name`,
    });

    // App Runner Service
    this.appRunnerService = new apprunner.Service(this, 'AppRunnerService', {
      serviceName: `${appName}-service`,
      source: apprunner.Source.fromEcr({
        imageConfiguration: {
          port: 3000,
          environmentVariables: {
            NODE_ENV: 'production',
            AWS_REGION: awsRegion,
            GAMES_TABLE_NAME: props.gamesTableName,
            MOVES_TABLE_NAME: props.movesTableName,
          },
        },
        repository: this.ecrRepository,
        tagOrDigest: 'latest',
      }),
      instanceConfiguration: {
        cpu: apprunner.Cpu.ONE_VCPU,
        memory: apprunner.Memory.TWO_GB,
        instanceRole: iam.Role.fromRoleArn(this, 'InstanceRole', props.instanceRoleArn),
      },
      accessRole: iam.Role.fromRoleArn(this, 'ExecutionRole', props.executionRoleArn),
      healthCheckConfiguration: {
        healthyThreshold: 2,
        interval: cdk.Duration.seconds(30),
        path: '/api/health',
        protocol: apprunner.HealthCheckProtocol.HTTP,
        timeout: cdk.Duration.seconds(10),
        unhealthyThreshold: 3,
      },
      autoDeploymentsEnabled: true,
    });
    
    // Apply specific tags for App Runner service
    cdk.Tags.of(this.appRunnerService).add('ServiceType', 'WebApplication');
    cdk.Tags.of(this.appRunnerService).add('AutoDeploy', 'Enabled');
    cdk.Tags.of(this.appRunnerService).add('HealthCheck', 'Configured');

    // Output App Runner service details
    new cdk.CfnOutput(this, 'AppRunnerServiceUrl', {
      value: `https://${this.appRunnerService.serviceUrl}`,
      description: 'URL of the App Runner service',
      exportName: `${appName}-service-url`,
    });

    new cdk.CfnOutput(this, 'AppRunnerServiceArn', {
      value: this.appRunnerService.serviceArn,
      description: 'ARN of the App Runner service',
      exportName: `${appName}-service-arn`,
    });
  }
}