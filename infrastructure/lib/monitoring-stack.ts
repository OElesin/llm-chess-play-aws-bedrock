import * as cdk from 'aws-cdk-lib';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as cloudwatchActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import { Construct } from 'constructs';
import { TaggingStrategy } from './tagging-strategy';

export interface MonitoringStackProps extends cdk.StackProps {
  appRunnerServiceArn: string;
  gamesTableName: string;
  movesTableName: string;
}

export class MonitoringStack extends cdk.Stack {
  public readonly logGroup: logs.LogGroup;
  public readonly dashboard: cloudwatch.Dashboard;
  public readonly alarmTopic: sns.Topic;

  constructor(scope: Construct, id: string, props: MonitoringStackProps) {
    super(scope, id, props);

    const appName = this.node.tryGetContext('app-name') || 'llm-chess-game';
    
    // Apply comprehensive tagging strategy
    TaggingStrategy.applyStandardTags(this, TaggingStrategy.getResourceTypeTags('monitoring'));
    TaggingStrategy.applyCostOptimizationTags(this);
    TaggingStrategy.applyMonitoringTags(this);

    // CloudWatch Log Group for App Runner
    this.logGroup = new logs.LogGroup(this, 'AppRunnerLogGroup', {
      logGroupName: `/aws/apprunner/${appName}/application`,
      retention: logs.RetentionDays.ONE_MONTH, // Cost optimization
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For development
    });
    
    // Apply specific tags for log group
    cdk.Tags.of(this.logGroup).add('LogType', 'Application');
    cdk.Tags.of(this.logGroup).add('RetentionPeriod', '30-days');

    // SNS Topic for alarms
    this.alarmTopic = new sns.Topic(this, 'AlarmTopic', {
      topicName: `${appName}-alarms`,
      displayName: 'LLM Chess Game Alarms',
    });
    
    // Apply specific tags for SNS topic
    cdk.Tags.of(this.alarmTopic).add('TopicType', 'Alarms');
    cdk.Tags.of(this.alarmTopic).add('NotificationChannel', 'Email');

    // Output log group details
    new cdk.CfnOutput(this, 'LogGroupName', {
      value: this.logGroup.logGroupName,
      description: 'Name of the CloudWatch log group',
      exportName: `${appName}-log-group-name`,
    });

    new cdk.CfnOutput(this, 'LogGroupArn', {
      value: this.logGroup.logGroupArn,
      description: 'ARN of the CloudWatch log group',
      exportName: `${appName}-log-group-arn`,
    });

    // CloudWatch Dashboard
    this.dashboard = new cloudwatch.Dashboard(this, 'ApplicationDashboard', {
      dashboardName: `${appName}-dashboard`,
    });
    
    // Apply specific tags for dashboard
    cdk.Tags.of(this.dashboard).add('DashboardType', 'Application');
    cdk.Tags.of(this.dashboard).add('MetricsSource', 'AppRunner-DynamoDB');

    // App Runner Service Metrics
    const appRunnerServiceName = props.appRunnerServiceArn.split('/').pop() || appName;
    
    // Request metrics
    const requestCountMetric = new cloudwatch.Metric({
      namespace: 'AWS/AppRunner',
      metricName: 'RequestCount',
      dimensionsMap: {
        ServiceName: appRunnerServiceName,
      },
      statistic: 'Sum',
      period: cdk.Duration.minutes(5),
    });

    const responseTimeMetric = new cloudwatch.Metric({
      namespace: 'AWS/AppRunner',
      metricName: 'ResponseTime',
      dimensionsMap: {
        ServiceName: appRunnerServiceName,
      },
      statistic: 'Average',
      period: cdk.Duration.minutes(5),
    });

    const instanceCountMetric = new cloudwatch.Metric({
      namespace: 'AWS/AppRunner',
      metricName: 'ActiveInstances',
      dimensionsMap: {
        ServiceName: appRunnerServiceName,
      },
      statistic: 'Average',
      period: cdk.Duration.minutes(5),
    });

    // DynamoDB metrics
    const gamesTableReadMetric = new cloudwatch.Metric({
      namespace: 'AWS/DynamoDB',
      metricName: 'ConsumedReadCapacityUnits',
      dimensionsMap: {
        TableName: props.gamesTableName,
      },
      statistic: 'Sum',
      period: cdk.Duration.minutes(5),
    });

    const movesTableWriteMetric = new cloudwatch.Metric({
      namespace: 'AWS/DynamoDB',
      metricName: 'ConsumedWriteCapacityUnits',
      dimensionsMap: {
        TableName: props.movesTableName,
      },
      statistic: 'Sum',
      period: cdk.Duration.minutes(5),
    });

    // Add widgets to dashboard
    this.dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'App Runner - Request Count',
        left: [requestCountMetric],
        width: 12,
        height: 6,
      }),
      new cloudwatch.GraphWidget({
        title: 'App Runner - Response Time',
        left: [responseTimeMetric],
        width: 12,
        height: 6,
      })
    );

    this.dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'App Runner - Active Instances',
        left: [instanceCountMetric],
        width: 12,
        height: 6,
      }),
      new cloudwatch.GraphWidget({
        title: 'DynamoDB - Read/Write Capacity',
        left: [gamesTableReadMetric],
        right: [movesTableWriteMetric],
        width: 12,
        height: 6,
      })
    );

    new cdk.CfnOutput(this, 'AlarmTopicArn', {
      value: this.alarmTopic.topicArn,
      description: 'ARN of the SNS topic for alarms',
      exportName: `${appName}-alarm-topic-arn`,
    });

    // CloudWatch Alarms
    
    // High response time alarm
    const highResponseTimeAlarm = new cloudwatch.Alarm(this, 'HighResponseTimeAlarm', {
      alarmName: `${appName}-high-response-time`,
      alarmDescription: 'Alert when response time is consistently high',
      metric: responseTimeMetric,
      threshold: 5000, // 5 seconds
      evaluationPeriods: 3,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    highResponseTimeAlarm.addAlarmAction(new cloudwatchActions.SnsAction(this.alarmTopic));

    // Low instance count alarm (service might be down)
    const lowInstanceCountAlarm = new cloudwatch.Alarm(this, 'LowInstanceCountAlarm', {
      alarmName: `${appName}-no-active-instances`,
      alarmDescription: 'Alert when no instances are running',
      metric: instanceCountMetric,
      threshold: 1,
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
    });

    lowInstanceCountAlarm.addAlarmAction(new cloudwatchActions.SnsAction(this.alarmTopic));

    // DynamoDB throttling alarm for games table
    const gamesTableThrottleAlarm = new cloudwatch.Alarm(this, 'GamesTableThrottleAlarm', {
      alarmName: `${appName}-games-table-throttled`,
      alarmDescription: 'Alert when games table is being throttled',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/DynamoDB',
        metricName: 'ThrottledRequests',
        dimensionsMap: {
          TableName: props.gamesTableName,
        },
        statistic: 'Sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    gamesTableThrottleAlarm.addAlarmAction(new cloudwatchActions.SnsAction(this.alarmTopic));

    // DynamoDB throttling alarm for moves table
    const movesTableThrottleAlarm = new cloudwatch.Alarm(this, 'MovesTableThrottleAlarm', {
      alarmName: `${appName}-moves-table-throttled`,
      alarmDescription: 'Alert when moves table is being throttled',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/DynamoDB',
        metricName: 'ThrottledRequests',
        dimensionsMap: {
          TableName: props.movesTableName,
        },
        statistic: 'Sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    movesTableThrottleAlarm.addAlarmAction(new cloudwatchActions.SnsAction(this.alarmTopic));

    new cdk.CfnOutput(this, 'DashboardUrl', {
      value: `https://${this.region}.console.aws.amazon.com/cloudwatch/home?region=${this.region}#dashboards:name=${this.dashboard.dashboardName}`,
      description: 'URL of the CloudWatch dashboard',
      exportName: `${appName}-dashboard-url`,
    });
  }
}