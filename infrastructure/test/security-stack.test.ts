import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { SecurityStack } from '../lib/security-stack';

describe('SecurityStack', () => {
  let app: cdk.App;
  let stack: SecurityStack;
  let template: Template;

  const mockProps = {
    gamesTableArn: 'arn:aws:dynamodb:us-east-1:123456789012:table/test-games',
    movesTableArn: 'arn:aws:dynamodb:us-east-1:123456789012:table/test-moves',
  };

  beforeEach(() => {
    app = new cdk.App();
    stack = new SecurityStack(app, 'TestSecurityStack', mockProps);
    template = Template.fromStack(stack);
  });

  test('creates App Runner execution role', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'llm-chess-game-apprunner-execution-role',
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Principal: {
              Service: 'build.apprunner.amazonaws.com'
            },
            Action: 'sts:AssumeRole'
          }
        ]
      },
      ManagedPolicyArns: [
        {
          'Fn::Join': [
            '',
            [
              'arn:',
              { Ref: 'AWS::Partition' },
              ':iam::aws:policy/service-role/AWSAppRunnerServicePolicyForECRAccess'
            ]
          ]
        }
      ]
    });
  });

  test('creates App Runner instance role', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'llm-chess-game-apprunner-instance-role',
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Principal: {
              Service: 'tasks.apprunner.amazonaws.com'
            },
            Action: 'sts:AssumeRole'
          }
        ]
      }
    });
  });

  test('grants Bedrock permissions to instance role', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Action: [
              'bedrock:InvokeModel',
              'bedrock:ListFoundationModels',
              'bedrock:GetFoundationModel'
            ],
            Resource: '*'
          }
        ]
      }
    });
  });

  test('grants DynamoDB permissions to instance role', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Action: [
              'dynamodb:GetItem',
              'dynamodb:PutItem',
              'dynamodb:UpdateItem',
              'dynamodb:DeleteItem',
              'dynamodb:Query',
              'dynamodb:Scan'
            ],
            Resource: [
              mockProps.gamesTableArn,
              `${mockProps.gamesTableArn}/index/*`
            ]
          }
        ]
      }
    });

    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Action: [
              'dynamodb:GetItem',
              'dynamodb:PutItem',
              'dynamodb:UpdateItem',
              'dynamodb:DeleteItem',
              'dynamodb:Query',
              'dynamodb:Scan'
            ],
            Resource: [
              mockProps.movesTableArn,
              `${mockProps.movesTableArn}/index/*`
            ]
          }
        ]
      }
    });
  });

  test('grants CloudWatch Logs permissions to execution role', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Action: [
              'logs:CreateLogGroup',
              'logs:CreateLogStream',
              'logs:PutLogEvents',
              'logs:DescribeLogGroups',
              'logs:DescribeLogStreams'
            ],
            Resource: [
              {
                'Fn::Join': [
                  '',
                  [
                    'arn:aws:logs:',
                    { Ref: 'AWS::Region' },
                    ':',
                    { Ref: 'AWS::AccountId' },
                    ':log-group:/aws/apprunner/llm-chess-game*'
                  ]
                ]
              }
            ]
          }
        ]
      }
    });
  });

  test('creates CloudFormation outputs', () => {
    template.hasOutput('AppRunnerExecutionRoleArn', {});
    template.hasOutput('AppRunnerInstanceRoleArn', {});
  });
});