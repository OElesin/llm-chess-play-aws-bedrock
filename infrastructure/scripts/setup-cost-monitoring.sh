#!/bin/bash

# LLM Chess Game - Cost Monitoring Setup Script
# This script sets up cost monitoring and alerting for the infrastructure

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="llm-chess-game"
AWS_REGION="${AWS_REGION:-us-east-1}"
MONTHLY_BUDGET_LIMIT="${MONTHLY_BUDGET_LIMIT:-50}"  # Default $50/month
ALERT_EMAIL="${ALERT_EMAIL:-}"

# Functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

log_step() {
    echo -e "${CYAN}🔄 $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    log_step "Checking prerequisites..."
    
    # Check AWS CLI
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed or not in PATH"
        exit 1
    fi
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials not configured or invalid"
        exit 1
    fi
    
    # Check if email is provided
    if [[ -z "$ALERT_EMAIL" ]]; then
        log_warning "No alert email provided. Cost alerts will not be sent."
        read -p "Enter email address for cost alerts (or press Enter to skip): " -r
        ALERT_EMAIL="$REPLY"
    fi
    
    log_success "Prerequisites checked"
}

# Create cost budget
create_cost_budget() {
    log_step "Creating AWS Budget for cost monitoring..."
    
    local budget_name="${APP_NAME}-monthly-budget"
    local account_id=$(aws sts get-caller-identity --query Account --output text)
    
    # Create budget configuration
    local budget_config=$(cat << EOF
{
    "BudgetName": "$budget_name",
    "BudgetLimit": {
        "Amount": "$MONTHLY_BUDGET_LIMIT",
        "Unit": "USD"
    },
    "TimeUnit": "MONTHLY",
    "TimePeriod": {
        "Start": "$(date -d "$(date +%Y-%m-01)" +%Y-%m-%d)",
        "End": "2030-12-31"
    },
    "BudgetType": "COST",
    "CostFilters": {
        "TagKey": ["Project"],
        "TagValue": ["$APP_NAME"]
    }
}
EOF
    )
    
    # Create notifications configuration
    local notifications_config=""
    if [[ -n "$ALERT_EMAIL" ]]; then
        notifications_config=$(cat << EOF
[
    {
        "Notification": {
            "NotificationType": "ACTUAL",
            "ComparisonOperator": "GREATER_THAN",
            "Threshold": 80,
            "ThresholdType": "PERCENTAGE"
        },
        "Subscribers": [
            {
                "SubscriptionType": "EMAIL",
                "Address": "$ALERT_EMAIL"
            }
        ]
    },
    {
        "Notification": {
            "NotificationType": "FORECASTED",
            "ComparisonOperator": "GREATER_THAN",
            "Threshold": 100,
            "ThresholdType": "PERCENTAGE"
        },
        "Subscribers": [
            {
                "SubscriptionType": "EMAIL",
                "Address": "$ALERT_EMAIL"
            }
        ]
    }
]
EOF
        )
    else
        notifications_config="[]"
    fi
    
    # Check if budget already exists
    if aws budgets describe-budget --account-id "$account_id" --budget-name "$budget_name" &> /dev/null; then
        log_warning "Budget $budget_name already exists, updating..."
        
        # Update existing budget
        aws budgets modify-budget \
            --account-id "$account_id" \
            --new-budget "$budget_config"
    else
        # Create new budget
        aws budgets create-budget \
            --account-id "$account_id" \
            --budget "$budget_config" \
            --notifications-with-subscribers "$notifications_config"
    fi
    
    log_success "Cost budget created/updated: $budget_name (Limit: \$$MONTHLY_BUDGET_LIMIT/month)"
    
    if [[ -n "$ALERT_EMAIL" ]]; then
        log_success "Cost alerts will be sent to: $ALERT_EMAIL"
        log_info "Alert thresholds: 80% actual, 100% forecasted"
    fi
}

# Create cost anomaly detection
create_anomaly_detection() {
    log_step "Setting up cost anomaly detection..."
    
    local monitor_name="${APP_NAME}-cost-anomaly-monitor"
    
    # Create anomaly monitor configuration
    local monitor_config=$(cat << EOF
{
    "MonitorName": "$monitor_name",
    "MonitorType": "DIMENSIONAL",
    "MonitorSpecification": "{\"Dimension\":\"SERVICE\",\"MatchOptions\":[\"EQUALS\"],\"Values\":[\"Amazon DynamoDB\",\"AWS App Runner\",\"Amazon Elastic Container Registry (ECR)\",\"Amazon CloudWatch\"]}",
    "MonitorDimension": "SERVICE"
}
EOF
    )
    
    # Check if monitor already exists
    local existing_monitor=$(aws ce get-anomaly-monitors --monitor-name-list "$monitor_name" --query 'AnomalyMonitors[0].MonitorArn' --output text 2>/dev/null || echo "None")
    
    local monitor_arn=""
    if [[ "$existing_monitor" != "None" && "$existing_monitor" != "" ]]; then
        log_warning "Anomaly monitor $monitor_name already exists"
        monitor_arn="$existing_monitor"
    else
        # Create new monitor
        monitor_arn=$(aws ce create-anomaly-monitor \
            --anomaly-monitor "$monitor_config" \
            --query 'MonitorArn' --output text)
        log_success "Created anomaly monitor: $monitor_name"
    fi
    
    # Create anomaly subscription if email is provided
    if [[ -n "$ALERT_EMAIL" && -n "$monitor_arn" ]]; then
        local subscription_name="${APP_NAME}-cost-anomaly-subscription"
        
        local subscription_config=$(cat << EOF
{
    "SubscriptionName": "$subscription_name",
    "MonitorArnList": ["$monitor_arn"],
    "Subscribers": [
        {
            "Address": "$ALERT_EMAIL",
            "Type": "EMAIL"
        }
    ],
    "Threshold": 10.0,
    "Frequency": "DAILY"
}
EOF
        )
        
        # Check if subscription already exists
        local existing_subscription=$(aws ce get-anomaly-subscriptions --subscription-arn-list --query "AnomalySubscriptions[?SubscriptionName=='$subscription_name'].SubscriptionArn" --output text 2>/dev/null || echo "")
        
        if [[ -n "$existing_subscription" ]]; then
            log_warning "Anomaly subscription $subscription_name already exists"
        else
            aws ce create-anomaly-subscription \
                --anomaly-subscription "$subscription_config" > /dev/null
            log_success "Created anomaly subscription: $subscription_name"
        fi
    fi
}

# Generate cost monitoring dashboard
create_cost_dashboard() {
    log_step "Creating cost monitoring dashboard..."
    
    local dashboard_name="${APP_NAME}-cost-dashboard"
    
    # Create dashboard body
    local dashboard_body=$(cat << 'EOF'
{
    "widgets": [
        {
            "type": "metric",
            "x": 0,
            "y": 0,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "AWS/Billing", "EstimatedCharges", "Currency", "USD" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "Estimated Monthly Charges",
                "period": 86400,
                "stat": "Maximum"
            }
        },
        {
            "type": "metric",
            "x": 12,
            "y": 0,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "llm-chess-game-games" ],
                    [ ".", "ConsumedWriteCapacityUnits", ".", "." ],
                    [ ".", "ConsumedReadCapacityUnits", ".", "llm-chess-game-moves" ],
                    [ ".", "ConsumedWriteCapacityUnits", ".", "." ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "DynamoDB Capacity Usage",
                "period": 300
            }
        },
        {
            "type": "metric",
            "x": 0,
            "y": 6,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "AWS/AppRunner", "RequestCount", "ServiceName", "llm-chess-game-service" ],
                    [ ".", "ActiveInstances", ".", "." ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "App Runner Usage",
                "period": 300
            }
        },
        {
            "type": "log",
            "x": 12,
            "y": 6,
            "width": 12,
            "height": 6,
            "properties": {
                "query": "SOURCE '/aws/apprunner/llm-chess-game/application'\n| fields @timestamp, @message\n| filter @message like /ERROR/\n| sort @timestamp desc\n| limit 100",
                "region": "us-east-1",
                "title": "Recent Errors",
                "view": "table"
            }
        }
    ]
}
EOF
    )
    
    # Create or update dashboard
    aws cloudwatch put-dashboard \
        --dashboard-name "$dashboard_name" \
        --dashboard-body "$dashboard_body"
    
    log_success "Cost monitoring dashboard created: $dashboard_name"
    
    local dashboard_url="https://${AWS_REGION}.console.aws.amazon.com/cloudwatch/home?region=${AWS_REGION}#dashboards:name=${dashboard_name}"
    log_info "Dashboard URL: $dashboard_url"
}

# Generate cost monitoring report
generate_cost_report() {
    log_step "Generating current cost report..."
    
    local report_file="./cost-monitoring-report-$(date +%Y%m%d_%H%M%S).md"
    local start_date=$(date -d "$(date +%Y-%m-01)" +%Y-%m-%d)
    local end_date=$(date +%Y-%m-%d)
    
    # Get current costs
    local cost_data=$(aws ce get-cost-and-usage \
        --time-period Start="$start_date",End="$end_date" \
        --granularity MONTHLY \
        --metrics BlendedCost \
        --group-by Type=DIMENSION,Key=SERVICE \
        --region "$AWS_REGION" \
        --output json)
    
    # Create report
    cat > "$report_file" << EOF
# Cost Monitoring Report

**Generated:** $(date -u +%Y-%m-%dT%H:%M:%SZ)
**Period:** $start_date to $end_date
**App Name:** $APP_NAME
**Region:** $AWS_REGION
**Monthly Budget:** \$$MONTHLY_BUDGET_LIMIT

## Cost Monitoring Setup

### Budget Configuration
- **Budget Name:** ${APP_NAME}-monthly-budget
- **Monthly Limit:** \$$MONTHLY_BUDGET_LIMIT
- **Alert Thresholds:** 80% actual, 100% forecasted
- **Alert Email:** ${ALERT_EMAIL:-"Not configured"}

### Anomaly Detection
- **Monitor:** ${APP_NAME}-cost-anomaly-monitor
- **Services Monitored:** DynamoDB, App Runner, ECR, CloudWatch
- **Alert Threshold:** \$10.00
- **Frequency:** Daily

### Cost Dashboard
- **Dashboard Name:** ${APP_NAME}-cost-dashboard
- **URL:** https://${AWS_REGION}.console.aws.amazon.com/cloudwatch/home?region=${AWS_REGION}#dashboards:name=${APP_NAME}-cost-dashboard

## Current Month Costs

\`\`\`json
$cost_data
\`\`\`

## Cost Optimization Recommendations

### DynamoDB
- Tables use on-demand billing (pay per request)
- Point-in-time recovery enabled (additional cost)
- Consider switching to provisioned capacity if usage is predictable

### App Runner
- Auto-scaling enabled (pay for active instances only)
- Minimum instances: 1, Maximum instances: 10
- Consider adjusting instance size based on actual usage

### ECR
- Lifecycle rules configured to delete old images
- Image scanning enabled (additional cost for vulnerabilities)

### CloudWatch
- Log retention set to 30 days for cost optimization
- Custom metrics and alarms incur additional charges

## Monitoring Commands

### Get Current Month Costs
\`\`\`bash
aws ce get-cost-and-usage \\
    --time-period Start=$start_date,End=$end_date \\
    --granularity MONTHLY \\
    --metrics BlendedCost \\
    --group-by Type=DIMENSION,Key=SERVICE \\
    --region $AWS_REGION
\`\`\`

### Get Daily Costs for Last 30 Days
\`\`\`bash
aws ce get-cost-and-usage \\
    --time-period Start=$(date -d '30 days ago' +%Y-%m-%d),End=$(date +%Y-%m-%d) \\
    --granularity DAILY \\
    --metrics BlendedCost \\
    --region $AWS_REGION
\`\`\`

### Check Budget Status
\`\`\`bash
aws budgets describe-budget \\
    --account-id \$(aws sts get-caller-identity --query Account --output text) \\
    --budget-name ${APP_NAME}-monthly-budget
\`\`\`

## Alert Configuration

If you need to update the alert email address:

\`\`\`bash
export ALERT_EMAIL="your-email@example.com"
./scripts/setup-cost-monitoring.sh
\`\`\`

## Cost Cleanup

To remove cost monitoring (when destroying infrastructure):

\`\`\`bash
# Delete budget
aws budgets delete-budget \\
    --account-id \$(aws sts get-caller-identity --query Account --output text) \\
    --budget-name ${APP_NAME}-monthly-budget

# Delete anomaly detection
aws ce delete-anomaly-monitor --monitor-arn <monitor-arn>
aws ce delete-anomaly-subscription --subscription-arn <subscription-arn>

# Delete dashboard
aws cloudwatch delete-dashboards --dashboard-names ${APP_NAME}-cost-dashboard
\`\`\`
EOF
    
    log_success "Cost report generated: $report_file"
}

# Main function
main() {
    echo -e "${CYAN}💰 LLM Chess Game - Cost Monitoring Setup${NC}"
    echo -e "${BLUE}Region: ${AWS_REGION}${NC}"
    echo -e "${BLUE}App Name: ${APP_NAME}${NC}"
    echo -e "${BLUE}Monthly Budget Limit: \$$MONTHLY_BUDGET_LIMIT${NC}"
    echo ""
    
    check_prerequisites
    
    log_step "Setting up comprehensive cost monitoring..."
    
    create_cost_budget
    create_anomaly_detection
    create_cost_dashboard
    generate_cost_report
    
    echo ""
    log_success "🎉 Cost monitoring setup completed!"
    echo ""
    log_info "📊 What was configured:"
    log_info "  • Monthly budget with email alerts"
    log_info "  • Cost anomaly detection"
    log_info "  • Cost monitoring dashboard"
    log_info "  • Detailed cost report generated"
    echo ""
    log_info "📧 Email alerts will be sent when:"
    log_info "  • Monthly costs exceed 80% of budget"
    log_info "  • Forecasted costs exceed 100% of budget"
    log_info "  • Cost anomalies are detected (>$10 unusual spend)"
    echo ""
    log_info "🔗 Access your cost dashboard:"
    log_info "  https://${AWS_REGION}.console.aws.amazon.com/cloudwatch/home?region=${AWS_REGION}#dashboards:name=${APP_NAME}-cost-dashboard"
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "Usage: $0 [--help]"
        echo ""
        echo "Environment Variables:"
        echo "  AWS_REGION              AWS region (default: us-east-1)"
        echo "  MONTHLY_BUDGET_LIMIT    Monthly budget limit in USD (default: 50)"
        echo "  ALERT_EMAIL             Email address for cost alerts"
        echo ""
        echo "Examples:"
        echo "  ALERT_EMAIL=admin@example.com MONTHLY_BUDGET_LIMIT=100 $0"
        echo "  AWS_REGION=us-west-2 $0"
        exit 0
        ;;
esac

# Run main function
main "$@"