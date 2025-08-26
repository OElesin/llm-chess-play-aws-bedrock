#!/bin/bash

# LLM Chess Game - Docker Build and Push Script
# This script builds the Docker image and pushes it to ECR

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
IMAGE_TAG="${IMAGE_TAG:-latest}"

echo -e "${BLUE}🐳 Building and pushing Docker image for ${APP_NAME}${NC}"
echo -e "${BLUE}Region: ${AWS_REGION}${NC}"
echo -e "${BLUE}Tag: ${IMAGE_TAG}${NC}"
echo ""

# Get AWS account ID
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ECR_REPOSITORY_URI="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/${APP_NAME}"

echo -e "${BLUE}ECR Repository: ${ECR_REPOSITORY_URI}${NC}"
echo ""

# Check if ECR repository exists
echo -e "${YELLOW}🔍 Checking ECR repository...${NC}"
if ! aws ecr describe-repositories --repository-names ${APP_NAME} --region ${AWS_REGION} &> /dev/null; then
    echo -e "${RED}❌ ECR repository '${APP_NAME}' not found${NC}"
    echo -e "${YELLOW}Please deploy the infrastructure first using: npm run deploy${NC}"
    exit 1
fi
echo -e "${GREEN}✅ ECR repository found${NC}"

# Login to ECR
echo -e "${YELLOW}🔐 Logging in to ECR...${NC}"
aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com
echo -e "${GREEN}✅ Logged in to ECR${NC}"

# Build Docker image
echo -e "${YELLOW}🔨 Building Docker image...${NC}"
cd ..  # Go to project root
docker build -t ${APP_NAME}:${IMAGE_TAG} .
echo -e "${GREEN}✅ Docker image built${NC}"

# Tag image for ECR
echo -e "${YELLOW}🏷️  Tagging image for ECR...${NC}"
docker tag ${APP_NAME}:${IMAGE_TAG} ${ECR_REPOSITORY_URI}:${IMAGE_TAG}
echo -e "${GREEN}✅ Image tagged${NC}"

# Push image to ECR
echo -e "${YELLOW}📤 Pushing image to ECR...${NC}"
docker push ${ECR_REPOSITORY_URI}:${IMAGE_TAG}
echo -e "${GREEN}✅ Image pushed to ECR${NC}"

echo ""
echo -e "${GREEN}🎉 Docker image successfully built and pushed!${NC}"
echo ""
echo -e "${BLUE}📝 Image details:${NC}"
echo -e "Repository: ${ECR_REPOSITORY_URI}"
echo -e "Tag: ${IMAGE_TAG}"
echo ""
echo -e "${BLUE}🚀 App Runner will automatically deploy this image${NC}"
echo -e "${YELLOW}Check the App Runner service in AWS Console for deployment status${NC}"