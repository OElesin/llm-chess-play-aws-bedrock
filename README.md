# LLM Chess Game

A modern chess application where you can play against any available LLM in your AWS account, or watch LLMs play against each other. Built with Next.js, React, and Amazon Bedrock.

## Features

- 🤖 Play against multiple LLM models from your AWS Bedrock account
- 🎯 Dynamic model discovery - automatically finds available models
- 🎮 Multiple game modes: Human vs AI, AI vs AI
- 🎓 Educational focus with different difficulty levels
- 🎨 Modern, responsive UI with drag-and-drop chess board
- ⚡ Real-time game state management

## Screenshots

### Game Setup Screen
Choose your game mode and select AI models for each player:

![Game Setup](img/img01.png)

### Active Chess Game
Watch AI models play against each other or play against an AI yourself:

![Active Game](img/img02.png)

## Prerequisites

1. **AWS Account** with access to Amazon Bedrock
2. **Bedrock Model Access** - Ensure you have access to at least one of these models:
   - Anthropic Claude 3 (Haiku, Sonnet, or Opus)
   - Meta Llama 3.1
   - Amazon Titan Text
   - Cohere Command R/R+

3. **AWS Credentials** configured (either via AWS CLI, environment variables, or IAM roles)

## Quick Start

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.local.example .env.local
   ```
   
   Edit `.env.local` with your AWS credentials:
   ```
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=your_access_key_here
   AWS_SECRET_ACCESS_KEY=your_secret_key_here
   ```

3. **Ensure Bedrock model access:**
   - Go to AWS Console → Bedrock → Model access
   - Request access to at least one supported model
   - Wait for approval (usually instant for Claude Haiku)

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## How to Play

1. **Choose Game Mode:**
   - **Human vs AI**: Play against an LLM
   - **AI vs AI**: Watch two LLMs play each other

2. **Select Models:**
   - The app will automatically discover available models in your AWS account
   - Choose different models for white and black pieces
   - Each model has different playing styles and difficulty levels

3. **Start Playing:**
   - Click on pieces to select them
   - Click on highlighted squares to move
   - Watch as the AI makes its moves with explanations

## Supported Models

The application automatically detects and supports these Bedrock models:

- **Anthropic Claude 3.5 Sonnet** - Balanced strategic play
- **Anthropic Claude 3 Haiku** - Fast, beginner-friendly
- **Anthropic Claude 3 Opus** - Advanced tactical play
- **Meta Llama 3.1 70B** - Creative playing style
- **Meta Llama 3.1 8B** - Quick responses
- **Amazon Titan Text** - Methodical approach
- **Cohere Command R+** - Analytical with reasoning
- **Cohere Command R** - Balanced with explanations

## Troubleshooting

### "No models found" error
- Check your AWS credentials are correct
- Verify you have Bedrock access in your AWS account
- Ensure you've requested access to at least one supported model
- Check the AWS region matches your model access

### "Failed to get move from LLM" error
- The model might not have access or might be rate-limited
- Try a different model
- Check AWS CloudWatch logs for detailed error messages

### Chess moves not working
- Ensure you're clicking on your own pieces first
- Look for highlighted legal move squares
- The game follows standard chess rules

## Development

### Project Structure
```
src/
├── components/          # React components
│   ├── ChessBoard.tsx  # Main chess board component
│   └── ModelSelector.tsx # AI model selection
├── lib/                # Core logic
│   ├── chess.ts        # Chess game management
│   ├── bedrock-chess.ts # LLM integration
│   └── model-discovery.ts # Dynamic model discovery
├── pages/              # Next.js pages
│   ├── api/            # API routes
│   └── index.tsx       # Main game page
└── styles/             # CSS styles
```

### Adding New Features
- Models are discovered dynamically, so new Bedrock models should work automatically
- Game state is managed in-memory for local development
- For production, implement DynamoDB storage as outlined in the technical plan

## Next Steps

- Deploy to AWS using the provided CDK infrastructure
- Add game analysis and learning features
- Implement user accounts and game history
- Add tournament modes between different models

## License

MIT License - feel free to use this for educational purposes and to teach chess!
