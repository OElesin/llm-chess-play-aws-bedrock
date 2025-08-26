#!/bin/bash

# LLM Chess Game - Safe Destruction Script
# This script safely destroys the entire infrastructure using AWS CDK with data backup options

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
BACKUP_DIR="./backups/$(date +%Y%m%d_%H%M%S)"
SKIP_BACKUP="${SKIP_BACKUP:-false}"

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

# Check if AWS CLI is available
check_aws_cli() {
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed or not in PATH"
        exit 1
    fi
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials not configured or invalid"
        exit 1
    fi
    
    log_success "AWS CLI configured and credentials valid"
}

# Backup DynamoDB tables
backup_dynamodb_tables() {
    if [[ "$SKIP_BACKUP" == "true" ]]; then
        log_warning "Skipping DynamoDB backup (SKIP_BACKUP=true)"
        return 0
    fi
    
    log_step "Creating backup directory: $BACKUP_DIR"
    mkdir -p "$BACKUP_DIR"
    
    local tables=("${APP_NAME}-games" "${APP_NAME}-moves")
    
    for table in "${tables[@]}"; do
        log_step "Checking if table $table exists..."
        if aws dynamodb describe-table --table-name "$table" --region "$AWS_REGION" &> /dev/null; then
            log_step "Backing up DynamoDB table: $table"
            
            # Export table data to JSON
            aws dynamodb scan \
                --table-name "$table" \
                --region "$AWS_REGION" \
                --output json > "$BACKUP_DIR/${table}-data.json"
            
            # Export table schema
            aws dynamodb describe-table \
                --table-name "$table" \
                --region "$AWS_REGION" \
                --output json > "$BACKUP_DIR/${table}-schema.json"
            
            log_success "Backed up table $table to $BACKUP_DIR"
        else
            log_warning "Table $table does not exist, skipping backup"
        fi
    done
    
    # Create backup metadata
    cat > "$BACKUP_DIR/backup-metadata.json" << EOF
{
    "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "app_name": "$APP_NAME",
    "aws_region": "$AWS_REGION",
    "backup_type": "pre_destruction",
    "tables_backed_up": [
        "${APP_NAME}-games",
        "${APP_NAME}-moves"
    ]
}
EOF
    
    log_success "DynamoDB backup completed in $BACKUP_DIR"
}

# Export ECR images (optional)
backup_ecr_images() {
    if [[ "$SKIP_BACKUP" == "true" ]]; then
        log_warning "Skipping ECR backup (SKIP_BACKUP=true)"
        return 0
    fi
    
    local repo_name="$APP_NAME"
    
    log_step "Checking if ECR repository $repo_name exists..."
    if aws ecr describe-repositories --repository-names "$repo_name" --region "$AWS_REGION" &> /dev/null; then
        log_step "Listing ECR images in repository: $repo_name"
        
        # List all images and save to backup
        aws ecr list-images \
            --repository-name "$repo_name" \
            --region "$AWS_REGION" \
            --output json > "$BACKUP_DIR/ecr-images-list.json"
        
        # Get repository details
        aws ecr describe-repositories \
            --repository-names "$repo_name" \
            --region "$AWS_REGION" \
            --output json > "$BACKUP_DIR/ecr-repository-details.json"
        
        log_success "ECR repository information backed up"
        log_info "Note: Container images are not downloaded. Use 'docker pull' manually if needed."
    else
        log_warning "ECR repository $repo_name does not exist, skipping backup"
    fi
}

# Generate cost report before destruction
generate_cost_report() {
    log_step "Generating cost report for resources..."
    
    # Get current month's costs
    local start_date=$(date -d "$(date +%Y-%m-01)" +%Y-%m-%d)
    local end_date=$(date +%Y-%m-%d)
    
    # Create cost report
    cat > "$BACKUP_DIR/cost-report.md" << EOF
# Cost Report - Pre-Destruction

**Generated:** $(date -u +%Y-%m-%dT%H:%M:%SZ)
**Period:** $start_date to $end_date
**App Name:** $APP_NAME
**Region:** $AWS_REGION

## Resources to be Deleted

### App Runner Service
- Service Name: ${APP_NAME}-service
- Auto-scaling enabled
- Instance configuration: 1 vCPU, 2 GB RAM

### DynamoDB Tables
- Games Table: ${APP_NAME}-games (On-Demand billing)
- Moves Table: ${APP_NAME}-moves (On-Demand billing)

### ECR Repository
- Repository: $APP_NAME
- Image scanning enabled

### CloudWatch Resources
- Log Group: /aws/apprunner/${APP_NAME}/application
- Dashboard: ${APP_NAME}-dashboard
- Multiple CloudWatch alarms

### IAM Roles
- App Runner execution role
- App Runner instance role

## Cost Optimization Notes
- All resources use on-demand/pay-per-use billing
- DynamoDB tables have point-in-time recovery enabled
- CloudWatch logs retention set to 30 days
- ECR lifecycle rules configured for cost optimization

## Manual Cost Verification
Run the following AWS CLI command to get actual costs:

\`\`\`bash
aws ce get-cost-and-usage \\
    --time-period Start=$start_date,End=$end_date \\
    --granularity MONTHLY \\
    --metrics BlendedCost \\
    --group-by Type=DIMENSION,Key=SERVICE \\
    --region $AWS_REGION
\`\`\`
EOF
    
    log_success "Cost report generated: $BACKUP_DIR/cost-report.md"
}

# Main destruction process
main() {
    echo -e "${RED}🗑️  LLM Chess Game - Safe Infrastructure Destruction${NC}"
    echo -e "${BLUE}Region: ${AWS_REGION}${NC}"
    echo -e "${BLUE}App Name: ${APP_NAME}${NC}"
    echo ""
    
    # Check prerequisites
    check_aws_cli
    
    # Warning message
    echo -e "${RED}⚠️  WARNING: This will permanently delete all resources!${NC}"
    echo -e "${RED}Resources to be destroyed:${NC}"
    echo -e "  • DynamoDB tables and all game data"
    echo -e "  • ECR repository and container images"
    echo -e "  • App Runner service"
    echo -e "  • CloudWatch logs, dashboards, and alarms"
    echo -e "  • IAM roles and policies"
    echo -e "  • SNS topics and subscriptions"
    echo ""
    
    # Backup options
    if [[ "$SKIP_BACKUP" != "true" ]]; then
        echo -e "${CYAN}📦 Data backup will be performed before destruction${NC}"
        echo -e "${CYAN}Backup location: $BACKUP_DIR${NC}"
        echo ""
    else
        echo -e "${YELLOW}⚠️  Data backup is DISABLED (SKIP_BACKUP=true)${NC}"
        echo ""
    fi
    
    # Confirmation
    read -p "Are you absolutely sure you want to destroy everything? (type 'yes' to confirm): " -r
    echo
    if [[ ! $REPLY == "yes" ]]; then
        log_warning "Destruction cancelled"
        exit 0
    fi
    
    # Additional confirmation for production
    if [[ "${CDK_DEFAULT_ACCOUNT}" != "" ]]; then
        echo -e "${RED}⚠️  You are about to destroy resources in AWS Account: ${CDK_DEFAULT_ACCOUNT}${NC}"
        read -p "Type the account ID to confirm: " -r account_confirm
        if [[ "$account_confirm" != "${CDK_DEFAULT_ACCOUNT}" ]]; then
            log_error "Account ID confirmation failed. Destruction cancelled."
            exit 1
        fi
    fi
    
    # Start destruction process
    log_step "Starting safe destruction process..."
    
    # Step 1: Create backups
    if [[ "$SKIP_BACKUP" != "true" ]]; then
        log_step "Step 1: Creating data backups..."
        backup_dynamodb_tables
        backup_ecr_images
        generate_cost_report
        log_success "All backups completed"
    else
        log_warning "Step 1: Skipping backups (SKIP_BACKUP=true)"
    fi
    
    # Step 2: List stacks
    log_step "Step 2: Listing CDK stacks to be destroyed..."
    cdk list
    echo ""
    
    # Step 3: Destroy stacks in correct order
    log_step "Step 3: Destroying CDK stacks..."
    
    # Destroy in reverse dependency order
    local stacks=(
        "${APP_NAME}-monitoring-stack"
        "${APP_NAME}-apprunner-stack"
        "${APP_NAME}-security-stack"
        "${APP_NAME}-database-stack"
    )
    
    for stack in "${stacks[@]}"; do
        log_step "Destroying stack: $stack"
        if cdk destroy "$stack" --force; then
            log_success "Stack $stack destroyed successfully"
        else
            log_warning "Stack $stack may not exist or failed to destroy"
        fi
    done
    
    # Step 4: Verify cleanup
    log_step "Step 4: Verifying resource cleanup..."
    
    # Check for remaining resources
    log_step "Checking for remaining DynamoDB tables..."
    for table in "${APP_NAME}-games" "${APP_NAME}-moves"; do
        if aws dynamodb describe-table --table-name "$table" --region "$AWS_REGION" &> /dev/null; then
            log_warning "Table $table still exists"
        else
            log_success "Table $table successfully deleted"
        fi
    done
    
    log_step "Checking for remaining ECR repository..."
    if aws ecr describe-repositories --repository-names "$APP_NAME" --region "$AWS_REGION" &> /dev/null; then
        log_warning "ECR repository $APP_NAME still exists"
    else
        log_success "ECR repository successfully deleted"
    fi
    
    # Step 5: Final summary
    echo ""
    log_success "Infrastructure destruction completed!"
    
    if [[ "$SKIP_BACKUP" != "true" ]]; then
        echo ""
        log_info "📦 Backup Information:"
        log_info "Location: $BACKUP_DIR"
        log_info "Contents:"
        log_info "  • DynamoDB table data and schemas"
        log_info "  • ECR repository information"
        log_info "  • Cost report and metadata"
        echo ""
        log_info "To restore data later, use the backup files and AWS CLI/CDK"
    fi
    
    echo ""
    log_info "📝 Manual verification steps:"
    log_info "1. Check AWS Console for any remaining resources"
    log_info "2. Verify CloudWatch log groups are deleted"
    log_info "3. Check for any remaining IAM roles/policies"
    log_info "4. Review final AWS bill for cost confirmation"
    echo ""
    log_success "🧹 Safe infrastructure cleanup completed!"
}

# Handle script arguments
case "${1:-}" in
    --skip-backup)
        SKIP_BACKUP="true"
        shift
        ;;
    --help|-h)
        echo "Usage: $0 [--skip-backup] [--help]"
        echo ""
        echo "Options:"
        echo "  --skip-backup    Skip data backup before destruction"
        echo "  --help, -h       Show this help message"
        echo ""
        echo "Environment Variables:"
        echo "  AWS_REGION       AWS region (default: us-east-1)"
        echo "  SKIP_BACKUP      Skip backup if set to 'true'"
        exit 0
        ;;
esac

# Run main function
main "$@"