# AWS Resource Tagging Strategy

## Overview

This document outlines the comprehensive tagging strategy implemented for the LLM Chess Game AWS infrastructure. The strategy ensures consistent resource identification, cost allocation, lifecycle management, and compliance across all AWS resources.

## Tagging Categories

### 1. Standard Tags

Applied to all resources across all stacks:

| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `Project` | Project identifier | `llm-chess-game` |
| `Application` | Application name | `LLM Chess Game` |
| `Environment` | Deployment environment | `production`, `development`, `test` |
| `ManagedBy` | Management tool | `AWS CDK` |
| `DeployedBy` | Deployment mechanism | `GitHub Actions` |
| `CostCenter` | Cost center for billing | `Development` |
| `Owner` | Resource owner | `Development Team` |
| `DataClassification` | Data sensitivity level | `Internal` |
| `BackupRequired` | Backup requirement | `true`, `false` |
| `MonitoringEnabled` | Monitoring status | `true`, `false` |
| `AutoShutdown` | Auto-shutdown for dev environments | `true`, `false` |
| `CDKVersion` | CDK version used | `2.x.x` |
| `DeploymentDate` | Deployment date | `YYYY-MM-DD` |

### 2. Cost Optimization Tags

Applied to enable cost tracking and optimization:

| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `cost:optimization` | Cost optimization enabled | `enabled` |
| `cost:auto-scaling` | Auto-scaling enabled | `true` |
| `cost:billing-mode` | Billing mode | `on-demand` |
| `cost:retention-policy` | Retention policy applied | `applied` |
| `cost:center` | Cost center | `Development` |
| `cost:budget` | Budget category | `personal-project` |
| `cost:allocation` | Cost allocation identifier | `llm-chess-game` |

### 3. Cost Allocation Tags

AWS-compatible tags for detailed billing and cost allocation:

| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `aws:cost-center` | AWS cost center | `Engineering` |
| `aws:project` | AWS project identifier | `llm-chess-game` |
| `aws:team` | AWS team identifier | `Development` |
| `aws:environment` | AWS environment | `production` |
| `billing:department` | Billing department | `Engineering` |
| `billing:project` | Billing project | `llm-chess-game` |
| `billing:team` | Billing team | `Development` |
| `billing:budget` | Billing budget | `personal-project` |
| `billing:cost-tracking` | Cost tracking enabled | `enabled` |
| `billing:monthly-review` | Monthly review required | `required` |

### 4. Lifecycle Management Tags

Applied to manage resource lifecycle and cleanup:

| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `lifecycle:auto-cleanup` | Auto-cleanup enabled | `enabled` |
| `lifecycle:retention-days` | Retention period in days | `30` |
| `lifecycle:backup-required` | Backup requirement | `true` |
| `lifecycle:environment` | Environment type | `production` |
| `lifecycle:auto-shutdown` | Auto-shutdown enabled | `enabled` |
| `lifecycle:created-date` | Resource creation date | `YYYY-MM-DD` |
| `lifecycle:review-date` | Next review date | `YYYY-MM-DD` |
| `lifecycle:shutdown-schedule` | Shutdown schedule | `nightly`, `weekend`, `none` |

### 5. Security and Compliance Tags

Applied to ensure security and compliance requirements:

| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `security:encryption` | Encryption enabled | `enabled` |
| `security:access-control` | Access control method | `iam-roles` |
| `security:network` | Network security | `https-only` |
| `compliance:data-residency` | Data residency requirement | `us-east-1` |
| `compliance:audit-logging` | Audit logging enabled | `enabled` |

### 6. Monitoring and Observability Tags

Applied to enable monitoring and observability:

| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `monitoring:cloudwatch` | CloudWatch enabled | `enabled` |
| `monitoring:alarms` | Alarms configured | `configured` |
| `monitoring:dashboard` | Dashboard available | `available` |
| `monitoring:log-retention` | Log retention period | `30-days` |
| `alerting:sns` | SNS alerting configured | `configured` |
| `alerting:critical` | Critical alerting enabled | `enabled` |

### 7. Resource Type Specific Tags

Applied based on the type of AWS resource:

#### Database Resources (DynamoDB)
| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `resource:type` | Resource type | `database` |
| `resource:service` | AWS service | `dynamodb` |
| `resource:backup` | Backup configuration | `point-in-time-recovery` |
| `resource:scaling` | Scaling mode | `on-demand` |
| `TableType` | Table purpose | `Games`, `Moves` |
| `DataType` | Data type stored | `GameState`, `GameHistory` |

#### Compute Resources (App Runner)
| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `resource:type` | Resource type | `compute` |
| `resource:service` | AWS service | `app-runner` |
| `resource:scaling` | Scaling mode | `auto` |
| `resource:container` | Container enabled | `enabled` |
| `ServiceType` | Service type | `WebApplication` |
| `AutoDeploy` | Auto-deployment enabled | `Enabled` |
| `HealthCheck` | Health check configured | `Configured` |

#### Storage Resources (ECR)
| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `resource:type` | Resource type | `storage` |
| `resource:service` | AWS service | `ecr` |
| `resource:lifecycle` | Lifecycle managed | `managed` |
| `resource:encryption` | Encryption enabled | `enabled` |
| `RepositoryType` | Repository type | `Container` |
| `ImageScanning` | Image scanning enabled | `Enabled` |

#### Security Resources (IAM)
| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `resource:type` | Resource type | `security` |
| `resource:service` | AWS service | `iam` |
| `resource:principle` | Security principle | `least-privilege` |
| `RoleType` | Role type | `ExecutionRole`, `InstanceRole` |
| `Service` | Associated service | `AppRunner` |

#### Monitoring Resources (CloudWatch)
| Tag Key | Description | Example Value |
|---------|-------------|---------------|
| `resource:type` | Resource type | `monitoring` |
| `resource:service` | AWS service | `cloudwatch` |
| `resource:retention` | Retention period | `30-days` |
| `LogType` | Log type | `Application` |
| `RetentionPeriod` | Retention period | `30-days` |
| `TopicType` | Topic type | `Alarms` |
| `NotificationChannel` | Notification channel | `Email` |
| `DashboardType` | Dashboard type | `Application` |
| `MetricsSource` | Metrics source | `AppRunner-DynamoDB` |

## Implementation

### Automatic Tagging

The tagging strategy is implemented through the `TaggingStrategy` class in `infrastructure/lib/tagging-strategy.ts`. Tags are automatically applied during stack construction:

```typescript
// Apply comprehensive tagging strategy
TaggingStrategy.applyStandardTags(stack, TaggingStrategy.getResourceTypeTags(type));
TaggingStrategy.applyCostOptimizationTags(stack);
TaggingStrategy.applyCostAllocationTags(stack);
TaggingStrategy.applyLifecycleManagementTags(stack);
TaggingStrategy.applySecurityTags(stack);
TaggingStrategy.applyMonitoringTags(stack);
```

### Stack-Level Tagging

Each stack receives appropriate tags based on its purpose:

- **DatabaseStack**: Database, cost optimization, security tags
- **SecurityStack**: Security, compliance tags
- **AppRunnerStack**: Compute, cost optimization, security tags
- **MonitoringStack**: Monitoring, cost optimization tags

### Resource-Level Tagging

Individual resources receive additional specific tags:

```typescript
// Example: DynamoDB table specific tags
cdk.Tags.of(this.gamesTable).add('TableType', 'Games');
cdk.Tags.of(this.gamesTable).add('DataType', 'GameState');
```

## Cost Allocation and Billing

### AWS Cost Categories

The tagging strategy supports AWS Cost Categories for detailed cost analysis:

- **Department**: Engineering, Development
- **Project**: llm-chess-game
- **Environment**: production, development, test
- **Team**: Development Team

### Cost Tracking

Use the following tags for cost tracking queries:

```bash
# Filter by project
aws ce get-cost-and-usage --filter '{"Tags":{"Key":"aws:project","Values":["llm-chess-game"]}}'

# Filter by environment
aws ce get-cost-and-usage --filter '{"Tags":{"Key":"Environment","Values":["production"]}}'

# Filter by cost center
aws ce get-cost-and-usage --filter '{"Tags":{"Key":"CostCenter","Values":["Development"]}}'
```

## Lifecycle Management

### Automated Cleanup

Resources tagged with `lifecycle:auto-cleanup=enabled` can be automatically cleaned up based on:

- `lifecycle:retention-days`: Number of days to retain
- `lifecycle:review-date`: Date for manual review
- `lifecycle:shutdown-schedule`: Automated shutdown schedule

### Backup Management

Resources tagged with `lifecycle:backup-required=true` should be included in backup procedures.

## Compliance and Governance

### Data Residency

The `compliance:data-residency` tag ensures resources are deployed in the correct region for compliance requirements.

### Audit Logging

The `compliance:audit-logging=enabled` tag identifies resources that require audit logging.

### Security Reviews

Security-related tags help identify resources that need regular security reviews:

- `security:encryption=enabled`
- `security:access-control=iam-roles`
- `DataClassification=Internal`

## Monitoring and Alerting

### CloudWatch Integration

Tags are used to create CloudWatch dashboards and alarms:

- `monitoring:cloudwatch=enabled`: Resources with CloudWatch monitoring
- `monitoring:alarms=configured`: Resources with configured alarms
- `alerting:critical=enabled`: Resources with critical alerting

### Dashboard Organization

Dashboards are organized by:

- Environment (`Environment` tag)
- Service type (`resource:service` tag)
- Application (`Application` tag)

## Best Practices

### Tag Naming Conventions

1. Use lowercase with hyphens for multi-word values
2. Use colons to create tag hierarchies (e.g., `cost:optimization`)
3. Use consistent values across resources
4. Avoid special characters except hyphens and colons

### Tag Value Standards

1. Use standardized values for common tags:
   - Environment: `production`, `development`, `test`
   - Boolean values: `true`, `false`, `enabled`, `disabled`
   - Dates: ISO format `YYYY-MM-DD`

### Tag Maintenance

1. Review tags quarterly for accuracy
2. Update lifecycle dates as needed
3. Remove obsolete tags during resource updates
4. Validate tag consistency across environments

## Testing

The tagging strategy includes comprehensive tests in `infrastructure/test/tagging-strategy.test.ts` to ensure:

1. All required tags are applied
2. Tag values are consistent
3. Resource-specific tags are correct
4. Cost allocation tags are properly formatted

Run tests with:

```bash
cd infrastructure
npm test -- tagging-strategy.test.ts
```

## Troubleshooting

### Missing Tags

If tags are missing from resources:

1. Check if the resource type supports tagging
2. Verify the tagging strategy is applied in the stack constructor
3. Check CDK synthesis output for tag propagation

### Cost Allocation Issues

If cost allocation is not working:

1. Verify AWS cost allocation tags are enabled in billing preferences
2. Check tag key formatting (use `aws:` prefix for AWS cost categories)
3. Ensure tag values are consistent across resources

### Lifecycle Management Issues

If lifecycle management is not working:

1. Verify lifecycle tags are correctly applied
2. Check automation scripts for tag-based filtering
3. Ensure date formats are consistent (ISO format)