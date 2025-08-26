# LLM Chess Game Infrastructure

This directory contains the AWS CDK v2 infrastructure code for deploying the LLM Chess Game to AWS App Runner.

## Prerequisites

1. **AWS CLI** configured with appropriate credentials
2. **Node.js** 18+ installed
3. **AWS CDK v2** installed globally: `npm install -g aws-cdk`
4. **Docker** installed for container builds

## Quick Start

1. **Install dependencies:**
   ```bash
   cd infrastructure
   npm install
   ```

2. **Bootstrap CDK (first time only):**
   ```bash
   npm run bootstrap
   ```

3. **Deploy all stacks:**
   ```bash
   npm run deploy
   ```

4. **View differences before deployment:**
   ```bash
   npm run diff
   ```

5. **Destroy all resources:**
   ```bash
   npm run destroy
   ```

## Stack Architecture

- **DatabaseStack**: DynamoDB tables for games and moves
- **SecurityStack**: IAM roles and policies
- **AppRunnerStack**: App Runner service and ECR repository
- **MonitoringStack**: CloudWatch dashboards and alarms

## Environment Variables

Set these environment variables or use AWS profiles:

- `AWS_REGION`: Target AWS region (default: us-east-1)
- `AWS_ACCOUNT`: Your AWS account ID
- `CDK_DEFAULT_REGION`: CDK deployment region
- `CDK_DEFAULT_ACCOUNT`: CDK deployment account

## Commands

### Development
- `npm run build`: Compile TypeScript to JavaScript
- `npm run watch`: Watch for changes and compile
- `npm run test`: Run unit tests
- `npm run cdk`: Run CDK CLI commands

### Deployment
- `npm run deploy`: Deploy all stacks safely
- `npm run deploy-quick`: Quick deploy without validation
- `npm run diff`: Show differences before deployment
- `npm run synth`: Synthesize CloudFormation templates
- `npm run validate`: Validate deployed resources

### Cleanup and Destruction
- `npm run destroy`: Safe destruction with data backup
- `npm run destroy-safe`: Same as destroy (explicit safety)
- `npm run destroy-no-backup`: Quick destruction without backup
- `npm run destroy-quick`: CDK destroy without safety checks

### Cost Monitoring
- `npm run setup-cost-monitoring`: Setup cost alerts and monitoring
- `npm run cleanup-cost-monitoring`: Remove cost monitoring resources

### Container Management
- `npm run build-and-push`: Build and push Docker image to ECR

## Cost Optimization

The infrastructure is configured for cost optimization:

- DynamoDB tables use on-demand billing
- App Runner scales to zero when idle
- CloudWatch log retention is set to 30 days
- ECR lifecycle policies remove old images

## Cleanup and Destruction

### Safe Cleanup (Recommended)

The safest way to destroy infrastructure with automatic data backup:

```bash
npm run destroy
```

This process:
1. Creates timestamped backups of all DynamoDB data
2. Exports ECR repository information  
3. Generates comprehensive cost reports
4. Destroys CDK stacks in correct dependency order
5. Verifies all resources are properly deleted
6. Provides detailed cleanup summary

### Quick Cleanup (Development)

For development environments where data backup is not needed:

```bash
npm run destroy-no-backup
```

**⚠️ Warning:** This permanently deletes all data without backup!

### Cost Monitoring Setup

Before deployment, set up cost monitoring:

```bash
# Setup with email alerts and $50 monthly budget
ALERT_EMAIL="admin@example.com" MONTHLY_BUDGET_LIMIT="50" npm run setup-cost-monitoring
```

This creates:
- Monthly budget with email alerts at 80% and 100%
- Cost anomaly detection for unusual spending
- Cost monitoring dashboard
- Detailed cost reports

### Manual Cleanup Steps

For granular control over cleanup:

```bash
# 1. Backup data first
mkdir -p backups/$(date +%Y%m%d_%H%M%S)
aws dynamodb scan --table-name llm-chess-game-games --output json > backups/games.json

# 2. Destroy stacks in reverse dependency order
cdk destroy llm-chess-game-monitoring-stack --force
cdk destroy llm-chess-game-apprunner-stack --force  
cdk destroy llm-chess-game-security-stack --force
cdk destroy llm-chess-game-database-stack --force

# 3. Clean up cost monitoring
npm run cleanup-cost-monitoring
```

### Verification

After cleanup, verify all resources are removed:

```bash
# Check for remaining resources
aws dynamodb list-tables --query 'TableNames[?contains(@, `llm-chess-game`)]'
aws ecr describe-repositories --repository-names llm-chess-game
aws apprunner list-services --query 'ServiceSummaryList[?contains(ServiceName, `llm-chess-game`)]'
```

### Troubleshooting Cleanup

If cleanup fails:

```bash
# Check stack events for errors
aws cloudformation describe-stack-events --stack-name llm-chess-game-database-stack

# Force delete stuck resources
aws dynamodb delete-table --table-name llm-chess-game-games
aws ecr delete-repository --repository-name llm-chess-game --force
```

For comprehensive cleanup procedures, see [docs/CLEANUP_PROCEDURES.md](docs/CLEANUP_PROCEDURES.md).

## Security

- IAM roles follow principle of least privilege
- All data encrypted in transit and at rest
- App Runner provides automatic HTTPS
- No public database access