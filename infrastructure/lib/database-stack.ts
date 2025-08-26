import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import { TaggingStrategy } from './tagging-strategy';

export class DatabaseStack extends cdk.Stack {
  public readonly gamesTable: dynamodb.Table;
  public readonly movesTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const appName = this.node.tryGetContext('app-name') || 'llm-chess-game';
    
    // Apply comprehensive tagging strategy
    TaggingStrategy.applyStandardTags(this, TaggingStrategy.getResourceTypeTags('database'));
    TaggingStrategy.applyCostOptimizationTags(this);
    TaggingStrategy.applySecurityTags(this);

    // Games Table
    this.gamesTable = new dynamodb.Table(this, 'GamesTable', {
      tableName: `${appName}-games`,
      partitionKey: {
        name: 'gameId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.ON_DEMAND,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecovery: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For development - change to RETAIN for production
      // Tags are applied at stack level via TaggingStrategy
    });
    
    // Apply specific tags for this table
    cdk.Tags.of(this.gamesTable).add('TableType', 'Games');
    cdk.Tags.of(this.gamesTable).add('DataType', 'GameState');

    // Add GSI for querying games by status
    this.gamesTable.addGlobalSecondaryIndex({
      indexName: 'StatusIndex',
      partitionKey: {
        name: 'status',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'createdAt',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Add GSI for querying games by player
    this.gamesTable.addGlobalSecondaryIndex({
      indexName: 'PlayerIndex',
      partitionKey: {
        name: 'playerId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'createdAt',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Moves Table
    this.movesTable = new dynamodb.Table(this, 'MovesTable', {
      tableName: `${appName}-moves`,
      partitionKey: {
        name: 'gameId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'moveNumber',
        type: dynamodb.AttributeType.NUMBER,
      },
      billingMode: dynamodb.BillingMode.ON_DEMAND,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecovery: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For development - change to RETAIN for production
      // Tags are applied at stack level via TaggingStrategy
    });
    
    // Apply specific tags for this table
    cdk.Tags.of(this.movesTable).add('TableType', 'Moves');
    cdk.Tags.of(this.movesTable).add('DataType', 'GameHistory');

    // Add GSI for querying moves by player type
    this.movesTable.addGlobalSecondaryIndex({
      indexName: 'PlayerTypeIndex',
      partitionKey: {
        name: 'player',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'timestamp',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Add GSI for querying moves by model
    this.movesTable.addGlobalSecondaryIndex({
      indexName: 'ModelIndex',
      partitionKey: {
        name: 'modelId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'timestamp',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Output the table names and ARNs
    new cdk.CfnOutput(this, 'GamesTableName', {
      value: this.gamesTable.tableName,
      description: 'Name of the Games DynamoDB table',
      exportName: `${appName}-games-table-name`,
    });

    new cdk.CfnOutput(this, 'GamesTableArn', {
      value: this.gamesTable.tableArn,
      description: 'ARN of the Games DynamoDB table',
      exportName: `${appName}-games-table-arn`,
    });

    new cdk.CfnOutput(this, 'MovesTableName', {
      value: this.movesTable.tableName,
      description: 'Name of the Moves DynamoDB table',
      exportName: `${appName}-moves-table-name`,
    });

    new cdk.CfnOutput(this, 'MovesTableArn', {
      value: this.movesTable.tableArn,
      description: 'ARN of the Moves DynamoDB table',
      exportName: `${appName}-moves-table-arn`,
    });
  }
}