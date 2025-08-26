#!/bin/bash

# LLM Chess Game - Cost Monitoring Cleanup Script
# This script removes all cost monitoring resources (budgets, anomaly detection, dashboards)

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
    
    log_success "Prerequisites checked"
}

# Delete AWS Budget
delete_budget() {
    log_step "Deleting AWS Budget..."
    
    local budget_name="${APP_NAME}-monthly-budget"
    local account_id=$(aws sts get-caller-identity --query Account --output text)
    
    # Check if budget exists
    if aws budgets describe-budget --account-id "$account_id" --budget-name "$budget_name" &> /dev/null; then
        log_step "Deleting budget: $budget_name"
        
        aws budgets delete-budget \
            --account-id "$account_id" \
            --budget-name "$budget_name"
        
        log_success "Budget deleted: $budget_name"
    else
        log_warning "Budget $budget_name does not exist"
    fi
}

# Delete Cost Anomaly Detection
delete_anomaly_detection() {
    log_step "Deleting cost anomaly detection..."
    
    local monitor_name="${APP_NAME}-cost-anomaly-monitor"
    local subscription_name="${APP_NAME}-cost-anomaly-subscription"
    
    # Get existing monitors
    local monitors=$(aws ce get-anomaly-monitors --query 'AnomalyMonitors[?MonitorName==`'$monitor_name'`]' --output json)
    
    if [[ "$monitors" != "[]" ]]; then
        local monitor_arn=$(echo "$monitors" | jq -r '.[0].MonitorArn')
        
        # Delete subscriptions first
        log_step "Checking for anomaly subscriptions..."
        local subscriptions=$(aws ce get-anomaly-subscriptions --query 'AnomalySubscriptions[?SubscriptionName==`'$subscription_name'`]' --output json)
        
        if [[ "$subscriptions" != "[]" ]]; then
            local subscription_arn=$(echo "$subscriptions" | jq -r '.[0].SubscriptionArn')
            log_step "Deleting anomaly subscription: $subscription_name"
            
            aws ce delete-anomaly-subscription --subscription-arn "$subscription_arn"
            log_success "Anomaly subscription deleted: $subscription_name"
        else
            log_warning "Anomaly subscription $subscription_name does not exist"
        fi
        
        # Delete monitor
        log_step "Deleting anomaly monitor: $monitor_name"
        aws ce delete-anomaly-monitor --monitor-arn "$monitor_arn"
        log_success "Anomaly monitor deleted: $monitor_name"
    else
        log_warning "Anomaly monitor $monitor_name does not exist"
    fi
}

# Delete CloudWatch Dashboard
delete_cost_dashboard() {
    log_step "Deleting cost monitoring dashboard..."
    
    local dashboard_name="${APP_NAME}-cost-dashboard"
    
    # Check if dashboard exists
    local dashboards=$(aws cloudwatch list-dashboards --query 'DashboardEntries[?DashboardName==`'$dashboard_name'`]' --output json)
    
    if [[ "$dashboards" != "[]" ]]; then
        log_step "Deleting dashboard: $dashboard_name"
        
        aws cloudwatch delete-dashboards --dashboard-names "$dashboard_name"
        log_success "Dashboard deleted: $dashboard_name"
    else
        log_warning "Dashboard $dashboard_name does not exist"
    fi
}

# Generate cleanup report
generate_cleanup_report() {
    log_step "Generating cleanup report..."
    
    local report_file="./cost-monitoring-cleanup-report-$(date +%Y%m%d_%H%M%S).md"
    
    cat > "$report_file" << EOF
# Cost Monitoring Cleanup Report

**Generated:** $(date -u +%Y-%m-%dT%H:%M:%SZ)
**App Name:** $APP_NAME
**Region:** $AWS_REGION

## Resources Cleaned Up

### AWS Budget
- **Budget Name:** ${APP_NAME}-monthly-budget
- **Status:** Deleted
- **Impact:** No more monthly cost alerts

### Cost Anomaly Detection
- **Monitor Name:** ${APP_NAME}-cost-anomaly-monitor
- **Subscription Name:** ${APP_NAME}-cost-anomaly-subscription
- **Status:** Deleted
- **Impact:** No more anomaly detection alerts

### CloudWatch Dashboard
- **Dashboard Name:** ${APP_NAME}-cost-dashboard
- **Status:** Deleted
- **Impact:** Cost monitoring dashboard no longer available

## Verification Commands

To verify all cost monitoring resources are removed:

\`\`\`bash
# Check for remaining budgets
aws budgets describe-budgets --account-id \$(aws sts get-caller-identity --query Account --output text)

# Check for remaining anomaly monitors
aws ce get-anomaly-monitors

# Check for remaining dashboards
aws cloudwatch list-dashboards --query 'DashboardEntries[?contains(DashboardName, \`${APP_NAME}\`)]'
\`\`\`

## Final Cost Check

To get final cost information before complete cleanup:

\`\`\`bash
# Get current month costs
aws ce get-cost-and-usage \\
    --time-period Start=\$(date -d "\$(date +%Y-%m-01)" +%Y-%m-%d),End=\$(date +%Y-%m-%d) \\
    --granularity MONTHLY \\
    --metrics BlendedCost \\
    --group-by Type=DIMENSION,Key=SERVICE \\
    --region $AWS_REGION

# Get costs for the entire project lifecycle
aws ce get-cost-and-usage \\
    --time-period Start=2024-01-01,End=\$(date +%Y-%m-%d) \\
    --granularity MONTHLY \\
    --metrics BlendedCost \\
    --group-by Type=TAG,Key=Project \\
    --filter '{"Tags":{"Key":"Project","Values":["$APP_NAME"]}}' \\
    --region $AWS_REGION
\`\`\`

## Notes

- Cost monitoring resources have been completely removed
- Historical cost data remains available in AWS Cost Explorer
- No further cost alerts will be sent
- This cleanup is part of the complete infrastructure destruction process

## Next Steps

1. Verify all resources are deleted using the commands above
2. Check AWS Cost Explorer for final cost summary
3. Review final AWS bill when it becomes available
4. Archive this report for future reference

---
*This report was generated automatically by the cost monitoring cleanup script.*
EOF
    
    log_success "Cleanup report generated: $report_file"
}

# Main function
main() {
    echo -e "${RED}🧹 LLM Chess Game - Cost Monitoring Cleanup${NC}"
    echo -e "${BLUE}Region: ${AWS_REGION}${NC}"
    echo -e "${BLUE}App Name: ${APP_NAME}${NC}"
    echo ""
    
    # Warning message
    echo -e "${YELLOW}⚠️  This will delete all cost monitoring resources:${NC}"
    echo -e "  • AWS Budget and cost alerts"
    echo -e "  • Cost anomaly detection"
    echo -e "  • Cost monitoring dashboard"
    echo ""
    
    read -p "Are you sure you want to delete all cost monitoring? (type 'yes' to confirm): " -r
    echo
    if [[ ! $REPLY == "yes" ]]; then
        log_warning "Cost monitoring cleanup cancelled"
        exit 0
    fi
    
    check_prerequisites
    
    log_step "Starting cost monitoring cleanup..."
    
    delete_budget
    delete_anomaly_detection
    delete_cost_dashboard
    generate_cleanup_report
    
    echo ""
    log_success "🎉 Cost monitoring cleanup completed!"
    echo ""
    log_info "📊 What was removed:"
    log_info "  • Monthly budget and email alerts"
    log_info "  • Cost anomaly detection and notifications"
    log_info "  • Cost monitoring dashboard"
    echo ""
    log_info "📝 Important notes:"
    log_info "  • Historical cost data remains in AWS Cost Explorer"
    log_info "  • No further cost alerts will be sent"
    log_info "  • Cleanup report generated for your records"
    echo ""
    log_info "🔍 To verify cleanup, check AWS Console:"
    log_info "  • AWS Budgets: https://console.aws.amazon.com/billing/home#/budgets"
    log_info "  • Cost Anomaly Detection: https://console.aws.amazon.com/cost-management/home#/anomaly-detection"
    log_info "  • CloudWatch Dashboards: https://${AWS_REGION}.console.aws.amazon.com/cloudwatch/home#dashboards:"
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "Usage: $0 [--help]"
        echo ""
        echo "This script removes all cost monitoring resources for the LLM Chess Game:"
        echo "  • AWS Budget and cost alerts"
        echo "  • Cost anomaly detection"
        echo "  • Cost monitoring dashboard"
        echo ""
        echo "Environment Variables:"
        echo "  AWS_REGION    AWS region (default: us-east-1)"
        echo ""
        echo "Note: This script is typically run as part of complete infrastructure cleanup."
        exit 0
        ;;
esac

# Run main function
main "$@"