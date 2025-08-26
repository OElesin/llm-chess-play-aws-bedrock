# LLM Chess Game - AWS Deployment Guide

This guide walks you through deploying the LLM Chess Game to AWS using App Runner and CDK v2.

## Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** installed and configured
3. **Node.js** 18+ installed
4. **Docker** installed
5. **AWS CDK v2** installed globally: `npm install -g aws-cdk`

## Quick Start

### 1. Deploy Infrastructure

```bash
cd infrastructure
npm install
npm run deploy
```

This will:
- Create DynamoDB tables for games and moves
- Set up IAM roles with proper permissions
- Create ECR repository for container images
- Deploy App Runner service
- Set up CloudWatch monitoring and alarms

### 2. Build and Push Docker Image

```bash
cd infrastructure
npm run build-and-push
```

This will:
- Build the Next.js application Docker image
- Push it to the ECR repository
- Trigger automatic deployment in App Runner

### 3. Access Your Application

After deployment, check the CDK outputs for your App Runner service URL:

```bash
cd infrastructure
cdk output --all
```

Look for the `AppRunnerServiceUrl` output.

## Detailed Deployment Steps

### Step 1: Configure AWS Credentials

Ensure your AWS credentials are configured:

```bash
aws configure
# or
export AWS_PROFILE=your-profile
```

### Step 2: Bootstrap CDK (First Time Only)

```bash
cd infrastructure
npm run bootstrap
```

### Step 3: Review Infrastructure

Preview what will be created:

```bash
cd infrastructure
npm run diff
```

### Step 4: Deploy Infrastructure

```bash
cd infrastructure
npm run deploy
```

The deployment creates these stacks:
- **Database Stack**: DynamoDB tables
- **Security Stack**: IAM roles and policies
- **App Runner Stack**: ECR repository and App Runner service
- **Monitoring Stack**: CloudWatch dashboards and alarms

### Step 5: Build and Deploy Application

```bash
cd infrastructure
npm run build-and-push
```

App Runner will automatically detect the new image and deploy it.

## Environment Variables

The following environment variables are automatically configured:

- `NODE_ENV=production`
- `AWS_REGION` - Your deployment region
- `GAMES_TABLE_NAME` - DynamoDB games table name
- `MOVES_TABLE_NAME` - DynamoDB moves table name

## Monitoring

### CloudWatch Dashboard

Access your monitoring dashboard:
1. Go to AWS Console → CloudWatch → Dashboards
2. Open the `llm-chess-game-dashboard`

### Alarms

The following alarms are configured:
- High response time (>5 seconds)
- No active instances
- DynamoDB throttling

### Logs

Application logs are available in CloudWatch:
- Log Group: `/aws/apprunner/llm-chess-game/application`

## Cost Optimization

The deployment is optimized for cost:
- **DynamoDB**: On-demand billing (pay per request)
- **App Runner**: Scales to zero when idle
- **CloudWatch**: 30-day log retention
- **ECR**: Lifecycle policies remove old images

## Troubleshooting

### Common Issues

1. **CDK Bootstrap Error**
   ```bash
   cdk bootstrap aws://ACCOUNT-ID/REGION
   ```

2. **ECR Repository Not Found**
   - Deploy infrastructure first: `npm run deploy`

3. **App Runner Health Check Failing**
   - Check CloudWatch logs for errors
   - Verify environment variables are set correctly

4. **Bedrock Access Denied**
   - Ensure you have requested access to Bedrock models in AWS Console
   - Check IAM permissions

### Health Check

Test your deployment:
```bash
curl https://your-app-runner-url/api/health
```

### Logs

View application logs:
```bash
aws logs tail /aws/apprunner/llm-chess-game/application --follow
```

## Cleanup

To destroy all resources:

```bash
cd infrastructure
npm run destroy
```

⚠️ **Warning**: This will permanently delete all data including game history.

## CI/CD Integration

For automated deployments, see the GitHub Actions workflow in `.github/workflows/deploy.yml`.

## Security

- All data encrypted in transit and at rest
- IAM roles follow principle of least privilege
- App Runner provides automatic HTTPS
- No public database access

## Support

For issues:
1. Check CloudWatch logs
2. Review CDK deployment outputs
3. Verify AWS service quotas
4. Check Bedrock model access

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Users         │    │   App Runner    │    │   DynamoDB      │
│                 │───▶│   Service       │───▶│   Tables        │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   AWS Bedrock   │
                       │   (LLM Models)  │
                       └─────────────────┘
```

The application runs on App Runner with automatic scaling, uses DynamoDB for persistence, and integrates with AWS Bedrock for AI chess gameplay.