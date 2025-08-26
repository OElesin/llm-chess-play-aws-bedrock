import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { DatabaseStack } from '../lib/database-stack';

describe('DatabaseStack', () => {
  let app: cdk.App;
  let stack: DatabaseStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    stack = new DatabaseStack(app, 'TestDatabaseStack');
    template = Template.fromStack(stack);
  });

  test('creates DynamoDB games table with correct configuration', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'llm-chess-game-games',
      BillingMode: 'ON_DEMAND',
      AttributeDefinitions: [
        {
          AttributeName: 'gameId',
          AttributeType: 'S'
        },
        {
          AttributeName: 'status',
          AttributeType: 'S'
        },
        {
          AttributeName: 'createdAt',
          AttributeType: 'S'
        },
        {
          AttributeName: 'playerId',
          AttributeType: 'S'
        }
      ],
      KeySchema: [
        {
          AttributeName: 'gameId',
          KeyType: 'HASH'
        }
      ]
    });
  });

  test('creates DynamoDB moves table with correct configuration', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'llm-chess-game-moves',
      BillingMode: 'ON_DEMAND',
      AttributeDefinitions: [
        {
          AttributeName: 'gameId',
          AttributeType: 'S'
        },
        {
          AttributeName: 'moveNumber',
          AttributeType: 'N'
        },
        {
          AttributeName: 'player',
          AttributeType: 'S'
        },
        {
          AttributeName: 'timestamp',
          AttributeType: 'S'
        },
        {
          AttributeName: 'modelId',
          AttributeType: 'S'
        }
      ],
      KeySchema: [
        {
          AttributeName: 'gameId',
          KeyType: 'HASH'
        },
        {
          AttributeName: 'moveNumber',
          KeyType: 'RANGE'
        }
      ]
    });
  });

  test('creates Global Secondary Indexes for games table', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      GlobalSecondaryIndexes: [
        {
          IndexName: 'StatusIndex',
          KeySchema: [
            {
              AttributeName: 'status',
              KeyType: 'HASH'
            },
            {
              AttributeName: 'createdAt',
              KeyType: 'RANGE'
            }
          ],
          Projection: {
            ProjectionType: 'ALL'
          }
        },
        {
          IndexName: 'PlayerIndex',
          KeySchema: [
            {
              AttributeName: 'playerId',
              KeyType: 'HASH'
            },
            {
              AttributeName: 'createdAt',
              KeyType: 'RANGE'
            }
          ],
          Projection: {
            ProjectionType: 'ALL'
          }
        }
      ]
    });
  });

  test('creates Global Secondary Indexes for moves table', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      GlobalSecondaryIndexes: [
        {
          IndexName: 'PlayerTypeIndex',
          KeySchema: [
            {
              AttributeName: 'player',
              KeyType: 'HASH'
            },
            {
              AttributeName: 'timestamp',
              KeyType: 'RANGE'
            }
          ],
          Projection: {
            ProjectionType: 'ALL'
          }
        },
        {
          IndexName: 'ModelIndex',
          KeySchema: [
            {
              AttributeName: 'modelId',
              KeyType: 'HASH'
            },
            {
              AttributeName: 'timestamp',
              KeyType: 'RANGE'
            }
          ],
          Projection: {
            ProjectionType: 'ALL'
          }
        }
      ]
    });
  });

  test('enables point-in-time recovery', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      PointInTimeRecoverySpecification: {
        PointInTimeRecoveryEnabled: true
      }
    });
  });

  test('creates CloudFormation outputs', () => {
    template.hasOutput('GamesTableName', {});
    template.hasOutput('GamesTableArn', {});
    template.hasOutput('MovesTableName', {});
    template.hasOutput('MovesTableArn', {});
  });

  test('applies correct tags', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      Tags: [
        {
          Key: 'Project',
          Value: 'llm-chess-game'
        },
        {
          Key: 'Environment',
          Value: 'production'
        },
        {
          Key: 'Component',
          Value: 'Database'
        }
      ]
    });
  });
});