#!/bin/bash

# LLM Chess Game - Deployment Script
# This script deploys the entire infrastructure using AWS CDK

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
ENVIRONMENT="${ENVIRONMENT:-production}"

echo -e "${BLUE}🚀 Starting deployment of ${APP_NAME}${NC}"
echo -e "${BLUE}Region: ${AWS_REGION}${NC}"
echo -e "${BLUE}Environment: ${ENVIRONMENT}${NC}"
echo ""

# Check prerequisites
echo -e "${YELLOW}📋 Checking prerequisites...${NC}"

# Check if AWS CLI is installed and configured
if ! command -v aws &> /dev/null; then
    echo -e "${RED}❌ AWS CLI is not installed${NC}"
    exit 1
fi

# Check if CDK is installed
if ! command -v cdk &> /dev/null; then
    echo -e "${RED}❌ AWS CDK is not installed${NC}"
    echo -e "${YELLOW}Install with: npm install -g aws-cdk${NC}"
    exit 1
fi

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed${NC}"
    exit 1
fi

# Check AWS credentials
if ! aws sts get-caller-identity &> /dev/null; then
    echo -e "${RED}❌ AWS credentials not configured${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Prerequisites check passed${NC}"
echo ""

# Install dependencies
echo -e "${YELLOW}📦 Installing dependencies...${NC}"
npm install
echo -e "${GREEN}✅ Dependencies installed${NC}"
echo ""

# Build TypeScript
echo -e "${YELLOW}🔨 Building TypeScript...${NC}"
npm run build
echo -e "${GREEN}✅ TypeScript built${NC}"
echo ""

# Bootstrap CDK (if needed)
echo -e "${YELLOW}🏗️  Checking CDK bootstrap...${NC}"
if ! aws cloudformation describe-stacks --stack-name CDKToolkit --region ${AWS_REGION} &> /dev/null; then
    echo -e "${YELLOW}Bootstrapping CDK...${NC}"
    cdk bootstrap aws://$(aws sts get-caller-identity --query Account --output text)/${AWS_REGION}
    echo -e "${GREEN}✅ CDK bootstrapped${NC}"
else
    echo -e "${GREEN}✅ CDK already bootstrapped${NC}"
fi
echo ""

# Synthesize CloudFormation templates
echo -e "${YELLOW}🔍 Synthesizing CloudFormation templates...${NC}"
cdk synth
echo -e "${GREEN}✅ Templates synthesized${NC}"
echo ""

# Deploy stacks
echo -e "${YELLOW}🚀 Deploying stacks...${NC}"
echo -e "${BLUE}This will deploy the following stacks:${NC}"
echo -e "  • ${APP_NAME}-database-stack"
echo -e "  • ${APP_NAME}-security-stack"
echo -e "  • ${APP_NAME}-apprunner-stack"
echo -e "  • ${APP_NAME}-monitoring-stack"
echo ""

read -p "Continue with deployment? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Deployment cancelled${NC}"
    exit 0
fi

# Deploy all stacks
cdk deploy --all --require-approval never

echo ""
echo -e "${GREEN}🎉 Deployment completed successfully!${NC}"
echo ""
echo -e "${BLUE}📊 Next steps:${NC}"
echo -e "1. Build and push your Docker image to ECR"
echo -e "2. Check the App Runner service in AWS Console"
echo -e "3. Monitor the application using CloudWatch dashboard"
echo ""
echo -e "${BLUE}📝 Important outputs:${NC}"
cdk output --all
echo ""
echo -e "${GREEN}✨ Your LLM Chess Game is now deployed!${NC}"