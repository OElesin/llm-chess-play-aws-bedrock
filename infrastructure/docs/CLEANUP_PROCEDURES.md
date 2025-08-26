# Infrastructure Cleanup Procedures

This document provides comprehensive procedures for safely cleaning up the LLM Chess Game infrastructure, including data backup, cost monitoring, and complete resource destruction.

## Overview

The cleanup process follows these principles:
- **Safety First**: Always backup data before destruction
- **Cost Awareness**: Monitor and report costs before cleanup
- **Verification**: Confirm all resources are properly removed
- **Documentation**: Maintain records of what was destroyed

## Quick Reference

| Script | Purpose | Usage |
|--------|---------|-------|
| `scripts/destroy.sh` | Safe infrastructure destruction | `./scripts/destroy.sh` |
| `scripts/setup-cost-monitoring.sh` | Cost monitoring setup | `./scripts/setup-cost-monitoring.sh` |
| `scripts/validate-deployment.sh` | Resource validation | `./scripts/validate-deployment.sh` |

## Pre-Cleanup Checklist

Before destroying any infrastructure, complete this checklist:

- [ ] **Backup Critical Data**
  - [ ] Export DynamoDB game data
  - [ ] Save ECR container images (if needed)
  - [ ] Export CloudWatch logs (if needed)
  
- [ ] **Cost Analysis**
  - [ ] Generate current cost report
  - [ ] Verify monthly spending
  - [ ] Check for any unexpected charges
  
- [ ] **Stakeholder Notification**
  - [ ] Notify team members
  - [ ] Confirm no active games in progress
  - [ ] Schedule maintenance window
  
- [ ] **Environment Verification**
  - [ ] Confirm correct AWS account
  - [ ] Verify AWS region
  - [ ] Check CDK context settings

## Cleanup Procedures

### 1. Standard Cleanup (Recommended)

This is the safest method that includes automatic data backup:

```bash
# Navigate to infrastructure directory
cd infrastructure

# Run safe destruction script
./scripts/destroy.sh
```

**What happens:**
1. Creates timestamped backup directory
2. Exports all DynamoDB table data and schemas
3. Saves ECR repository information
4. Generates cost report
5. Destroys CDK stacks in correct order
6. Verifies resource deletion
7. Provides cleanup summary

### 2. Quick Cleanup (Skip Backup)

Use this only when data backup is not needed:

```bash
# Skip backup process
SKIP_BACKUP=true ./scripts/destroy.sh

# Or use the flag
./scripts/destroy.sh --skip-backup
```

**Warning:** This permanently deletes all data without backup!

### 3. Manual Cleanup

For granular control over the cleanup process:

```bash
# Step 1: Backup data manually
mkdir -p backups/$(date +%Y%m%d_%H%M%S)
aws dynamodb scan --table-name llm-chess-game-games --output json > backups/games.json
aws dynamodb scan --table-name llm-chess-game-moves --output json > backups/moves.json

# Step 2: Destroy specific stacks
cdk destroy llm-chess-game-monitoring-stack --force
cdk destroy llm-chess-game-apprunner-stack --force
cdk destroy llm-chess-game-security-stack --force
cdk destroy llm-chess-game-database-stack --force

# Step 3: Verify cleanup
aws dynamodb list-tables --query 'TableNames[?contains(@, `llm-chess-game`)]'
aws ecr describe-repositories --repository-names llm-chess-game
```

## Data Backup Procedures

### DynamoDB Backup

The cleanup script automatically backs up DynamoDB tables, but you can also do it manually:

```bash
# Create backup directory
BACKUP_DIR="./backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

# Backup games table
aws dynamodb scan \
    --table-name llm-chess-game-games \
    --output json > "$BACKUP_DIR/games-data.json"

aws dynamodb describe-table \
    --table-name llm-chess-game-games \
    --output json > "$BACKUP_DIR/games-schema.json"

# Backup moves table
aws dynamodb scan \
    --table-name llm-chess-game-moves \
    --output json > "$BACKUP_DIR/moves-data.json"

aws dynamodb describe-table \
    --table-name llm-chess-game-moves \
    --output json > "$BACKUP_DIR/moves-schema.json"
```

### ECR Image Backup

To backup container images before cleanup:

```bash
# List all images
aws ecr list-images --repository-name llm-chess-game

# Pull specific image (replace with actual tag)
docker pull <account-id>.dkr.ecr.us-east-1.amazonaws.com/llm-chess-game:latest

# Save image to file
docker save <account-id>.dkr.ecr.us-east-1.amazonaws.com/llm-chess-game:latest > backup-image.tar
```

### CloudWatch Logs Backup

To export CloudWatch logs before cleanup:

```bash
# Export logs from the last 30 days
aws logs create-export-task \
    --log-group-name /aws/apprunner/llm-chess-game/application \
    --from $(date -d '30 days ago' +%s)000 \
    --to $(date +%s)000 \
    --destination s3-bucket-name \
    --destination-prefix logs/export/
```

## Cost Monitoring and Cleanup

### Setup Cost Monitoring

Before cleanup, set up cost monitoring to track final expenses:

```bash
# Set up cost monitoring with email alerts
ALERT_EMAIL="your-email@example.com" \
MONTHLY_BUDGET_LIMIT="50" \
./scripts/setup-cost-monitoring.sh
```

### Generate Cost Report

```bash
# Get current month costs
aws ce get-cost-and-usage \
    --time-period Start=$(date -d "$(date +%Y-%m-01)" +%Y-%m-%d),End=$(date +%Y-%m-%d) \
    --granularity MONTHLY \
    --metrics BlendedCost \
    --group-by Type=DIMENSION,Key=SERVICE

# Get costs by resource tags
aws ce get-cost-and-usage \
    --time-period Start=$(date -d "$(date +%Y-%m-01)" +%Y-%m-%d),End=$(date +%Y-%m-%d) \
    --granularity MONTHLY \
    --metrics BlendedCost \
    --group-by Type=TAG,Key=Project
```

### Cleanup Cost Monitoring

After infrastructure cleanup, remove cost monitoring resources:

```bash
# Get account ID
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

# Delete budget
aws budgets delete-budget \
    --account-id "$ACCOUNT_ID" \
    --budget-name llm-chess-game-monthly-budget

# Delete cost dashboard
aws cloudwatch delete-dashboards \
    --dashboard-names llm-chess-game-cost-dashboard

# List and delete anomaly monitors/subscriptions
aws ce get-anomaly-monitors
aws ce delete-anomaly-monitor --monitor-arn <monitor-arn>
aws ce delete-anomaly-subscription --subscription-arn <subscription-arn>
```

## Verification Procedures

After cleanup, verify all resources are removed:

### Automated Verification

```bash
# Run validation script
./scripts/validate-deployment.sh --check-cleanup
```

### Manual Verification

```bash
# Check DynamoDB tables
aws dynamodb list-tables --query 'TableNames[?contains(@, `llm-chess-game`)]'

# Check ECR repositories
aws ecr describe-repositories --repository-names llm-chess-game

# Check App Runner services
aws apprunner list-services --query 'ServiceSummaryList[?contains(ServiceName, `llm-chess-game`)]'

# Check IAM roles
aws iam list-roles --query 'Roles[?contains(RoleName, `llm-chess-game`)]'

# Check CloudWatch log groups
aws logs describe-log-groups --log-group-name-prefix /aws/apprunner/llm-chess-game

# Check CloudWatch dashboards
aws cloudwatch list-dashboards --query 'DashboardEntries[?contains(DashboardName, `llm-chess-game`)]'
```

## Troubleshooting

### Common Issues

#### Stack Deletion Fails

```bash
# Check stack events for errors
aws cloudformation describe-stack-events --stack-name llm-chess-game-database-stack

# Force delete stack (use with caution)
aws cloudformation delete-stack --stack-name llm-chess-game-database-stack

# Delete stack with retain policy
cdk destroy llm-chess-game-database-stack --force --exclusively
```

#### Resources Not Deleted

```bash
# Check for resources with deletion protection
aws dynamodb describe-table --table-name llm-chess-game-games --query 'Table.DeletionProtectionEnabled'

# Disable deletion protection
aws dynamodb update-table \
    --table-name llm-chess-game-games \
    --no-deletion-protection-enabled

# Then retry deletion
cdk destroy llm-chess-game-database-stack --force
```

#### ECR Repository Not Empty

```bash
# List all images
aws ecr list-images --repository-name llm-chess-game

# Delete all images
aws ecr batch-delete-image \
    --repository-name llm-chess-game \
    --image-ids imageTag=latest

# Then delete repository
aws ecr delete-repository --repository-name llm-chess-game --force
```

### Recovery Procedures

If you need to restore from backup:

#### Restore DynamoDB Tables

```bash
# Recreate table from schema
aws dynamodb create-table --cli-input-json file://backup/games-schema.json

# Restore data (requires custom script or AWS Data Pipeline)
# Note: DynamoDB doesn't have direct JSON import, use batch-write-item
```

#### Restore ECR Images

```bash
# Load image from backup
docker load < backup-image.tar

# Retag and push to new repository
docker tag <image-id> <new-repo-uri>:latest
docker push <new-repo-uri>:latest
```

## Security Considerations

### Data Sensitivity

- **Game Data**: Contains user game history and moves
- **Logs**: May contain user interactions and system information
- **Container Images**: May contain application secrets

### Secure Deletion

```bash
# Secure deletion of backup files
shred -vfz -n 3 backup-files/*
rm -rf backup-files/

# Clear Docker images
docker system prune -a --force

# Clear AWS CLI cache
rm -rf ~/.aws/cli/cache/
```

### Access Control

- Ensure only authorized personnel can run cleanup scripts
- Use IAM roles with minimal required permissions
- Enable CloudTrail logging for audit purposes

## Emergency Procedures

### Immediate Shutdown

If you need to immediately stop all services:

```bash
# Stop App Runner service (prevents new requests)
aws apprunner pause-service --service-arn <service-arn>

# Delete App Runner service (immediate shutdown)
cdk destroy llm-chess-game-apprunner-stack --force
```

### Rollback Deployment

If cleanup was started accidentally:

```bash
# Cancel ongoing stack deletion (if possible)
aws cloudformation cancel-update-stack --stack-name <stack-name>

# Redeploy from backup
cdk deploy --all
```

## Compliance and Auditing

### Audit Trail

- All cleanup actions are logged in CloudTrail
- Backup metadata includes timestamps and checksums
- Cost reports provide financial audit trail

### Compliance Requirements

- Data retention policies may require keeping backups
- Some regulations require secure data deletion
- Financial records should be maintained for tax purposes

## Contact Information

For questions or issues with cleanup procedures:

- **Technical Issues**: Check CloudFormation events and CDK logs
- **Data Recovery**: Use backup files in `./backups/` directory
- **Cost Questions**: Review AWS Cost Explorer and billing dashboard

## Appendix

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `AWS_REGION` | AWS region for resources | `us-east-1` |
| `SKIP_BACKUP` | Skip data backup process | `false` |
| `MONTHLY_BUDGET_LIMIT` | Cost monitoring budget | `50` |
| `ALERT_EMAIL` | Email for cost alerts | None |

### File Locations

- **Backup Directory**: `./backups/YYYYMMDD_HHMMSS/`
- **Scripts**: `./scripts/`
- **Documentation**: `./docs/`
- **CDK Configuration**: `./cdk.json`

### Useful Commands

```bash
# Check CDK version
cdk --version

# List all stacks
cdk list

# Show stack differences
cdk diff

# Synthesize CloudFormation templates
cdk synth

# Bootstrap CDK (if needed)
cdk bootstrap

# Check AWS CLI configuration
aws configure list
aws sts get-caller-identity
```