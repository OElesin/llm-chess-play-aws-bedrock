#!/bin/bash

# LLM Chess Game - Deployment Validation Script
# This script validates that the deployment is working correctly

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="llm-chess-game"
AWS_REGION="${AWS_REGION:-us-east-1}"

echo -e "${BLUE}🔍 Validating ${APP_NAME} deployment${NC}"
echo -e "${BLUE}Region: ${AWS_REGION}${NC}"
echo ""

# Function to check if a resource exists
check_resource() {
    local resource_type=$1
    local resource_name=$2
    local check_command=$3
    
    echo -e "${YELLOW}Checking ${resource_type}: ${resource_name}${NC}"
    
    if eval $check_command &> /dev/null; then
        echo -e "${GREEN}✅ ${resource_type} exists${NC}"
        return 0
    else
        echo -e "${RED}❌ ${resource_type} not found${NC}"
        return 1
    fi
}

# Function to test HTTP endpoint
test_endpoint() {
    local url=$1
    local expected_status=$2
    
    echo -e "${YELLOW}Testing endpoint: ${url}${NC}"
    
    local status_code=$(curl -s -o /dev/null -w "%{http_code}" $url || echo "000")
    
    if [ "$status_code" = "$expected_status" ]; then
        echo -e "${GREEN}✅ Endpoint responding with status ${status_code}${NC}"
        return 0
    else
        echo -e "${RED}❌ Endpoint returned status ${status_code}, expected ${expected_status}${NC}"
        return 1
    fi
}

# Validation counters
TOTAL_CHECKS=0
PASSED_CHECKS=0

# Check DynamoDB tables
echo -e "${BLUE}📊 Checking DynamoDB tables...${NC}"
TOTAL_CHECKS=$((TOTAL_CHECKS + 2))

if check_resource "Games Table" "${APP_NAME}-games" "aws dynamodb describe-table --table-name ${APP_NAME}-games --region ${AWS_REGION}"; then
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
fi

if check_resource "Moves Table" "${APP_NAME}-moves" "aws dynamodb describe-table --table-name ${APP_NAME}-moves --region ${AWS_REGION}"; then
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
fi

echo ""

# Check ECR repository
echo -e "${BLUE}🐳 Checking ECR repository...${NC}"
TOTAL_CHECKS=$((TOTAL_CHECKS + 1))

if check_resource "ECR Repository" "${APP_NAME}" "aws ecr describe-repositories --repository-names ${APP_NAME} --region ${AWS_REGION}"; then
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
    
    # Check if there are images in the repository
    IMAGE_COUNT=$(aws ecr describe-images --repository-name ${APP_NAME} --region ${AWS_REGION} --query 'length(imageDetails)' --output text 2>/dev/null || echo "0")
    echo -e "${BLUE}Images in repository: ${IMAGE_COUNT}${NC}"
fi

echo ""

# Check App Runner service
echo -e "${BLUE}🏃 Checking App Runner service...${NC}"
TOTAL_CHECKS=$((TOTAL_CHECKS + 1))

SERVICE_ARN=$(aws apprunner list-services --region ${AWS_REGION} --query "ServiceSummaryList[?ServiceName=='${APP_NAME}-service'].ServiceArn" --output text 2>/dev/null || echo "")

if [ -n "$SERVICE_ARN" ]; then
    echo -e "${GREEN}✅ App Runner service exists${NC}"
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
    
    # Get service status
    SERVICE_STATUS=$(aws apprunner describe-service --service-arn ${SERVICE_ARN} --region ${AWS_REGION} --query 'Service.Status' --output text 2>/dev/null || echo "UNKNOWN")
    echo -e "${BLUE}Service Status: ${SERVICE_STATUS}${NC}"
    
    # Get service URL
    SERVICE_URL=$(aws apprunner describe-service --service-arn ${SERVICE_ARN} --region ${AWS_REGION} --query 'Service.ServiceUrl' --output text 2>/dev/null || echo "")
    
    if [ -n "$SERVICE_URL" ]; then
        echo -e "${BLUE}Service URL: https://${SERVICE_URL}${NC}"
        
        # Test health endpoint if service is running
        if [ "$SERVICE_STATUS" = "RUNNING" ]; then
            echo ""
            echo -e "${BLUE}🏥 Testing health endpoint...${NC}"
            TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
            
            if test_endpoint "https://${SERVICE_URL}/api/health" "200"; then
                PASSED_CHECKS=$((PASSED_CHECKS + 1))
                
                # Get health check details
                echo -e "${YELLOW}Health check response:${NC}"
                curl -s "https://${SERVICE_URL}/api/health" | jq '.' 2>/dev/null || echo "Could not parse JSON response"
            fi
        else
            echo -e "${YELLOW}⚠️  Service not running, skipping health check${NC}"
        fi
    fi
else
    echo -e "${RED}❌ App Runner service not found${NC}"
fi

echo ""

# Check IAM roles
echo -e "${BLUE}🔐 Checking IAM roles...${NC}"
TOTAL_CHECKS=$((TOTAL_CHECKS + 2))

if check_resource "Execution Role" "${APP_NAME}-apprunner-execution-role" "aws iam get-role --role-name ${APP_NAME}-apprunner-execution-role"; then
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
fi

if check_resource "Instance Role" "${APP_NAME}-apprunner-instance-role" "aws iam get-role --role-name ${APP_NAME}-apprunner-instance-role"; then
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
fi

echo ""

# Check CloudWatch log group
echo -e "${BLUE}📝 Checking CloudWatch log group...${NC}"
TOTAL_CHECKS=$((TOTAL_CHECKS + 1))

if check_resource "Log Group" "/aws/apprunner/${APP_NAME}/application" "aws logs describe-log-groups --log-group-name-prefix /aws/apprunner/${APP_NAME} --region ${AWS_REGION}"; then
    PASSED_CHECKS=$((PASSED_CHECKS + 1))
fi

echo ""

# Summary
echo -e "${BLUE}📋 Validation Summary${NC}"
echo -e "Total checks: ${TOTAL_CHECKS}"
echo -e "Passed: ${GREEN}${PASSED_CHECKS}${NC}"
echo -e "Failed: ${RED}$((TOTAL_CHECKS - PASSED_CHECKS))${NC}"

if [ $PASSED_CHECKS -eq $TOTAL_CHECKS ]; then
    echo ""
    echo -e "${GREEN}🎉 All validation checks passed!${NC}"
    echo -e "${GREEN}Your LLM Chess Game deployment is healthy.${NC}"
    exit 0
else
    echo ""
    echo -e "${RED}❌ Some validation checks failed.${NC}"
    echo -e "${YELLOW}Please check the AWS Console for more details.${NC}"
    exit 1
fi