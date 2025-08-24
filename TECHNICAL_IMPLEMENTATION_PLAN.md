# LLM Chess Game - Technical Implementation Plan

## Project Overview

A modern chess application where your son can play against any available LLM in your AWS account, or watch LLMs play against each other. Built with Next.js/React frontend, Amazon Bedrock Converse API, and deployed using AWS CDK v2.

## Architecture Overview

- **Frontend**: Next.js/React with modern UI components
- **Backend**: Next.js API routes
- **AI**: Amazon Bedrock Converse API with dynamic model discovery
- **Database**: DynamoDB for game state and move history
- **Infrastructure**: AWS CDK v2 for complete infrastructure as code
- **Build/Deploy**: CodeBuild → ECR → App Runner

## Key Features

1. **Dynamic Model Discovery**: Automatically detect available Bedrock models in your AWS account
2. **Multi-LLM Support**: Play against different models or watch them compete
3. **Educational Focus**: Learning hints, move explanations, and adaptive difficulty
4. **Modern UI**: Drag-and-drop chess board with smooth animations
5. **Game Analysis**: Post-game review with AI commentary
6. **Progress Tracking**: Store learning metrics and game history

## Technology Stack

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Chess Engine**: chess.js for game logic and validation
- **UI Components**: Headless UI, React DnD for drag-and-drop
- **AWS Services**: Bedrock, DynamoDB, App Runner, CodeBuild, ECR
- **Infrastructure**: AWS CDK v2 with TypeScript
- **Containerization**: Docker for consistent deployments

## Project Structure

```
llm-chess-game/
├── src/
│   ├── components/
│   │   ├── ChessBoard/
│   │   ├── GameControls/
│   │   ├── LearningMode/
│   │   └── UI/
│   ├── lib/
│   │   ├── chess.ts
│   │   ├── bedrock-chess.ts
│   │   ├── dynamodb.ts
│   │   └── model-discovery.ts
│   ├── pages/
│   │   ├── api/
│   │   └── game/
│   └── styles/
├── infrastructure/
│   ├── lib/
│   │   ├── chess-app-stack.ts
│   │   ├── database-stack.ts
│   │   └── pipeline-stack.ts
│   ├── bin/
│   └── cdk.json
├── Dockerfile
├── buildspec.yml
└── package.json
```

## Implementation Details

### 1. Dynamic Model Discovery

The application will automatically discover available Bedrock models in your AWS account:

```typescript
// lib/model-discovery.ts
import { BedrockClient, ListFoundationModelsCommand } from "@aws-sdk/client-bedrock";

export interface ChessModel {
  modelId: string;
  modelName: string;
  provider: string;
  supportsConverse: boolean;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export class ModelDiscoveryService {
  private client: BedrockClient;
  private cachedModels: ChessModel[] = [];
  private lastFetch: number = 0;
  private cacheTimeout = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.client = new BedrockClient({ region: process.env.AWS_REGION || 'us-east-1' });
  }

  async getAvailableModels(): Promise<ChessModel[]> {
    const now = Date.now();
    
    // Return cached models if still valid
    if (this.cachedModels.length > 0 && (now - this.lastFetch) < this.cacheTimeout) {
      return this.cachedModels;
    }

    try {
      const command = new ListFoundationModelsCommand({
        byInferenceType: "ON_DEMAND"
      });
      
      const response = await this.client.send(command);
      const models = response.modelSummaries || [];
      
      // Filter for models that support converse API and are good for chess
      this.cachedModels = models
        .filter(model => 
          model.responseStreamingSupported && 
          this.isChessCapableModel(model.modelId || '')
        )
        .map(model => ({
          modelId: model.modelId || '',
          modelName: model.modelName || '',
          provider: model.providerName || '',
          supportsConverse: true,
          description: this.getModelDescription(model.modelId || ''),
          difficulty: this.getModelDifficulty(model.modelId || '')
        }));

      this.lastFetch = now;
      return this.cachedModels;
    } catch (error) {
      console.error('Error fetching models:', error);
      return this.getDefaultModels();
    }
  }

  private isChessCapableModel(modelId: string): boolean {
    const chessCapableModels = [
      'anthropic.claude-3-5-sonnet',
      'anthropic.claude-3-haiku',
      'anthropic.claude-3-opus',
      'meta.llama3-1-70b-instruct',
      'meta.llama3-1-8b-instruct',
      'amazon.titan-text-premier',
      'cohere.command-r-plus',
      'cohere.command-r'
    ];
    
    return chessCapableModels.some(capable => modelId.includes(capable));
  }

  private getModelDescription(modelId: string): string {
    const descriptions: Record<string, string> = {
      'claude-3-5-sonnet': 'Balanced and strategic player with excellent explanations',
      'claude-3-haiku': 'Fast, beginner-friendly with educational focus',
      'claude-3-opus': 'Advanced tactical player with deep analysis',
      'llama3-1-70b': 'Creative and unpredictable playing style',
      'llama3-1-8b': 'Quick responses, good for casual games',
      'titan-text': 'Steady, methodical approach to chess',
      'command-r-plus': 'Analytical player with detailed reasoning',
      'command-r': 'Balanced gameplay with clear explanations'
    };
    
    for (const [key, desc] of Object.entries(descriptions)) {
      if (modelId.includes(key)) return desc;
    }
    
    return 'AI chess player';
  }

  private getModelDifficulty(modelId: string): 'beginner' | 'intermediate' | 'advanced' {
    if (modelId.includes('haiku') || modelId.includes('8b')) return 'beginner';
    if (modelId.includes('opus') || modelId.includes('70b')) return 'advanced';
    return 'intermediate';
  }

  private getDefaultModels(): ChessModel[] {
    return [
      {
        modelId: 'anthropic.claude-3-haiku-20240307-v1:0',
        modelName: 'Claude 3 Haiku',
        provider: 'Anthropic',
        supportsConverse: true,
        description: 'Fast, beginner-friendly with educational focus',
        difficulty: 'beginner'
      }
    ];
  }
}
```

### 2. Enhanced Chess Engine with LLM Integration

```typescript
// lib/chess.ts
import { Chess } from 'chess.js';
import { saveMove, getGameHistory } from './dynamodb';

export interface GameState {
  gameId: string;
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  moveHistory: string[];
  capturedPieces: {
    white: string[];
    black: string[];
  };
}

export class ChessGameManager {
  private game: Chess;
  private gameId: string;
  private moveCount: number = 0;

  constructor(gameId: string, fen?: string) {
    this.game = new Chess(fen);
    this.gameId = gameId;
  }

  async makeMove(move: string, player: 'human' | 'llm', modelId?: string): Promise<boolean> {
    try {
      const moveResult = this.game.move(move);
      if (!moveResult) return false;

      this.moveCount++;
      
      // Save move to database
      await saveMove(
        this.gameId,
        this.moveCount,
        move,
        this.game.fen(),
        player,
        modelId
      );

      return true;
    } catch (error) {
      console.error('Invalid move:', error);
      return false;
    }
  }

  getLegalMoves(square?: string): string[] {
    return this.game.moves({ square, verbose: false });
  }

  getLegalMovesVerbose(square?: string) {
    return this.game.moves({ square, verbose: true });
  }

  getGameState(): GameState {
    const history = this.game.history();
    const capturedPieces = this.getCapturedPieces();

    return {
      gameId: this.gameId,
      fen: this.game.fen(),
      pgn: this.game.pgn(),
      turn: this.game.turn(),
      isCheck: this.game.inCheck(),
      isCheckmate: this.game.isCheckmate(),
      isStalemate: this.game.isStalemate(),
      isDraw: this.game.isDraw(),
      moveHistory: history,
      capturedPieces
    };
  }

  private getCapturedPieces() {
    const history = this.game.history({ verbose: true });
    const captured = { white: [], black: [] };
    
    history.forEach(move => {
      if (move.captured) {
        if (move.color === 'w') {
          captured.black.push(move.captured);
        } else {
          captured.white.push(move.captured);
        }
      }
    });
    
    return captured;
  }

  isGameOver(): boolean {
    return this.game.isGameOver();
  }

  getWinner(): 'white' | 'black' | 'draw' | null {
    if (!this.isGameOver()) return null;
    if (this.game.isDraw() || this.game.isStalemate()) return 'draw';
    return this.game.turn() === 'w' ? 'black' : 'white';
  }

  async loadFromDatabase(): Promise<void> {
    const history = await getGameHistory(this.gameId);
    
    // Replay moves from database
    this.game.reset();
    for (const moveRecord of history) {
      this.game.move(moveRecord.move);
    }
    
    this.moveCount = history.length;
  }
}
```

### 3. Advanced Bedrock Chess Player

```typescript
// lib/bedrock-chess.ts
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { ModelDiscoveryService, ChessModel } from './model-discovery';

export interface MoveRequest {
  fen: string;
  moveHistory: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  gameContext?: {
    timeRemaining?: number;
    isLearningMode?: boolean;
    playerLevel?: string;
  };
}

export interface MoveResponse {
  move: string;
  reasoning?: string;
  confidence: number;
  alternativeMoves?: string[];
  explanation?: string;
}

export class ChessLLMPlayer {
  private client: BedrockRuntimeClient;
  private modelDiscovery: ModelDiscoveryService;

  constructor() {
    this.client = new BedrockRuntimeClient({ 
      region: process.env.AWS_REGION || 'us-east-1' 
    });
    this.modelDiscovery = new ModelDiscoveryService();
  }

  async getMove(modelId: string, request: MoveRequest): Promise<MoveResponse> {
    const prompt = this.buildChessPrompt(request);
    
    try {
      const command = new ConverseCommand({
        modelId,
        messages: [{
          role: "user",
          content: [{ text: prompt }]
        }],
        inferenceConfig: {
          maxTokens: 500,
          temperature: this.getTemperatureForDifficulty(request.difficulty),
          topP: 0.9
        }
      });

      const response = await this.client.send(command);
      const responseText = response.output?.message?.content?.[0]?.text || "";
      
      return this.parseResponse(responseText, request.difficulty);
    } catch (error) {
      console.error('Bedrock API error:', error);
      throw new Error('Failed to get move from LLM');
    }
  }

  async getAvailableModels(): Promise<ChessModel[]> {
    return await this.modelDiscovery.getAvailableModels();
  }

  async analyzePosition(fen: string, modelId: string): Promise<string> {
    const prompt = `Analyze this chess position (FEN: ${fen}).
    
Provide a detailed analysis including:
1. Material balance
2. Positional factors (king safety, pawn structure, piece activity)
3. Tactical opportunities
4. Strategic plans for both sides
5. Overall evaluation

Keep the analysis educational and suitable for learning.`;

    const command = new ConverseCommand({
      modelId,
      messages: [{
        role: "user",
        content: [{ text: prompt }]
      }],
      inferenceConfig: {
        maxTokens: 800,
        temperature: 0.3
      }
    });

    const response = await this.client.send(command);
    return response.output?.message?.content?.[0]?.text || "Analysis unavailable";
  }

  private buildChessPrompt(request: MoveRequest): string {
    const { fen, moveHistory, difficulty, gameContext } = request;
    
    let prompt = `You are playing chess. Current position (FEN): ${fen}

Move history: ${moveHistory.join(' ')}

Difficulty level: ${difficulty}`;

    // Add difficulty-specific instructions
    switch (difficulty) {
      case 'beginner':
        prompt += `
        
As a beginner-level player:
- Focus on basic chess principles (control center, develop pieces, king safety)
- Avoid overly complex tactics
- Make educational moves that demonstrate good chess fundamentals
- Occasionally make small mistakes that a beginner might make
- Prioritize clear, simple plans`;
        break;
        
      case 'intermediate':
        prompt += `
        
As an intermediate player:
- Look for tactical opportunities (pins, forks, skewers)
- Consider positional factors
- Balance between solid play and calculated risks
- Show good opening knowledge and endgame technique`;
        break;
        
      case 'advanced':
        prompt += `
        
As an advanced player:
- Calculate deeply and look for the strongest moves
- Consider long-term strategic plans
- Find complex tactical combinations
- Play with high precision and minimal errors`;
        break;
    }

    if (gameContext?.isLearningMode) {
      prompt += `

This is a learning game. After suggesting your move, provide a brief explanation of why you chose it, focusing on the chess principles involved.`;
    }

    prompt += `

Respond in the following JSON format:
{
  "move": "your move in algebraic notation (e.g., e4, Nf3, O-O)",
  "reasoning": "brief explanation of your thought process",
  "confidence": number between 0-100,
  "explanation": "educational explanation suitable for learning (if learning mode)"
}

Only respond with valid JSON. Ensure the move is legal in the current position.`;

    return prompt;
  }

  private parseResponse(responseText: string, difficulty: string): MoveResponse {
    try {
      // Try to parse as JSON first
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          move: parsed.move,
          reasoning: parsed.reasoning,
          confidence: parsed.confidence || 75,
          explanation: parsed.explanation
        };
      }
    } catch (error) {
      console.warn('Failed to parse JSON response, falling back to text parsing');
    }

    // Fallback: extract move from text
    const move = this.extractMoveFromText(responseText);
    return {
      move,
      reasoning: "Move extracted from text response",
      confidence: 60
    };
  }

  private extractMoveFromText(text: string): string {
    // Common chess move patterns
    const movePatterns = [
      /\b([a-h][1-8])\b/g,           // Simple moves like e4, d5
      /\b([NBRQK][a-h]?[1-8]?x?[a-h][1-8])\b/g, // Piece moves
      /\b(O-O-O|O-O)\b/g,            // Castling
      /\b([a-h]x[a-h][1-8])\b/g      // Pawn captures
    ];

    for (const pattern of movePatterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        return matches[0];
      }
    }

    throw new Error('Could not extract valid move from response');
  }

  private getTemperatureForDifficulty(difficulty: string): number {
    switch (difficulty) {
      case 'beginner': return 0.8;
      case 'intermediate': return 0.5;
      case 'advanced': return 0.2;
      default: return 0.5;
    }
  }
}
```

### 4. API Routes

```typescript
// pages/api/models/available.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { ModelDiscoveryService } from '../../../lib/model-discovery';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const modelService = new ModelDiscoveryService();
    const models = await modelService.getAvailableModels();
    
    res.json({ models });
  } catch (error) {
    console.error('Error fetching available models:', error);
    res.status(500).json({ error: 'Failed to fetch available models' });
  }
}
```

```typescript
// pages/api/game/[gameId]/move.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { ChessGameManager } from '../../../../lib/chess';
import { ChessLLMPlayer } from '../../../../lib/bedrock-chess';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { gameId } = req.query;
  const { 
    move, 
    playerType, 
    modelId, 
    difficulty = 'intermediate',
    isLearningMode = false 
  } = req.body;

  try {
    const gameManager = new ChessGameManager(gameId as string);
    await gameManager.loadFromDatabase();

    // Make human move if provided
    if (move) {
      const moveSuccess = await gameManager.makeMove(move, 'human');
      if (!moveSuccess) {
        return res.status(400).json({ error: 'Invalid move' });
      }
    }

    let llmResponse = null;
    
    // Get LLM response if needed
    if (playerType === 'llm' && !gameManager.isGameOver()) {
      const llmPlayer = new ChessLLMPlayer();
      const gameState = gameManager.getGameState();
      
      llmResponse = await llmPlayer.getMove(modelId, {
        fen: gameState.fen,
        moveHistory: gameState.moveHistory,
        difficulty,
        gameContext: {
          isLearningMode
        }
      });

      // Make the LLM move
      const llmMoveSuccess = await gameManager.makeMove(
        llmResponse.move, 
        'llm', 
        modelId
      );
      
      if (!llmMoveSuccess) {
        return res.status(500).json({ error: 'LLM made invalid move' });
      }
    }

    const finalGameState = gameManager.getGameState();
    
    res.json({
      gameState: finalGameState,
      llmResponse,
      isGameOver: gameManager.isGameOver(),
      winner: gameManager.getWinner()
    });
  } catch (error) {
    console.error('Game error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
```

```typescript
// pages/api/game/[gameId]/analyze.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { ChessLLMPlayer } from '../../../../lib/bedrock-chess';
import { ChessGameManager } from '../../../../lib/chess';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { gameId } = req.query;
  const { modelId } = req.body;

  try {
    const gameManager = new ChessGameManager(gameId as string);
    await gameManager.loadFromDatabase();
    
    const gameState = gameManager.getGameState();
    const llmPlayer = new ChessLLMPlayer();
    
    const analysis = await llmPlayer.analyzePosition(gameState.fen, modelId);
    
    res.json({ analysis });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: 'Failed to analyze position' });
  }
}
```

### 5. DynamoDB Integration

```typescript
// lib/dynamodb.ts
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { 
  DynamoDBDocumentClient, 
  PutCommand, 
  QueryCommand, 
  GetCommand,
  UpdateCommand 
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || 'us-east-1'
});
const docClient = DynamoDBDocumentClient.from(client);

const GAMES_TABLE = process.env.GAMES_TABLE_NAME || 'chess-games';
const MOVES_TABLE = process.env.MOVES_TABLE_NAME || 'chess-moves';

export interface GameRecord {
  gameId: string;
  createdAt: string;
  updatedAt: string;
  status: 'active' | 'completed' | 'abandoned';
  players: {
    white: { type: 'human' | 'llm'; modelId?: string; name?: string };
    black: { type: 'human' | 'llm'; modelId?: string; name?: string };
  };
  result?: 'white' | 'black' | 'draw';
  finalFen?: string;
  moveCount: number;
}

export interface MoveRecord {
  gameId: string;
  moveNumber: number;
  move: string;
  fen: string;
  player: 'human' | 'llm';
  modelId?: string;
  timestamp: string;
  reasoning?: string;
  timeSpent?: number;
}

export async function createGame(
  gameId: string, 
  players: GameRecord['players']
): Promise<void> {
  const gameRecord: GameRecord = {
    gameId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'active',
    players,
    moveCount: 0
  };

  await docClient.send(new PutCommand({
    TableName: GAMES_TABLE,
    Item: gameRecord
  }));
}

export async function saveMove(
  gameId: string,
  moveNumber: number,
  move: string,
  fen: string,
  player: 'human' | 'llm',
  modelId?: string,
  reasoning?: string
): Promise<void> {
  const moveRecord: MoveRecord = {
    gameId,
    moveNumber,
    move,
    fen,
    player,
    modelId,
    timestamp: new Date().toISOString(),
    reasoning
  };

  // Save move
  await docClient.send(new PutCommand({
    TableName: MOVES_TABLE,
    Item: moveRecord
  }));

  // Update game record
  await docClient.send(new UpdateCommand({
    TableName: GAMES_TABLE,
    Key: { gameId },
    UpdateExpression: 'SET updatedAt = :updatedAt, moveCount = :moveCount',
    ExpressionAttributeValues: {
      ':updatedAt': new Date().toISOString(),
      ':moveCount': moveNumber
    }
  }));
}

export async function getGameHistory(gameId: string): Promise<MoveRecord[]> {
  const result = await docClient.send(new QueryCommand({
    TableName: MOVES_TABLE,
    KeyConditionExpression: 'gameId = :gameId',
    ExpressionAttributeValues: {
      ':gameId': gameId
    },
    ScanIndexForward: true
  }));

  return (result.Items as MoveRecord[]) || [];
}

export async function getGame(gameId: string): Promise<GameRecord | null> {
  const result = await docClient.send(new GetCommand({
    TableName: GAMES_TABLE,
    Key: { gameId }
  }));

  return (result.Item as GameRecord) || null;
}

export async function completeGame(
  gameId: string, 
  result: 'white' | 'black' | 'draw',
  finalFen: string
): Promise<void> {
  await docClient.send(new UpdateCommand({
    TableName: GAMES_TABLE,
    Key: { gameId },
    UpdateExpression: 'SET #status = :status, #result = :result, finalFen = :finalFen, updatedAt = :updatedAt',
    ExpressionAttributeNames: {
      '#status': 'status',
      '#result': 'result'
    },
    ExpressionAttributeValues: {
      ':status': 'completed',
      ':result': result,
      ':finalFen': finalFen,
      ':updatedAt': new Date().toISOString()
    }
  }));
}
```
## Frontend Components

### 6. Modern Chess Board Component

```typescript
// components/ChessBoard/Board.tsx
import React, { useState, useCallback, useEffect } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { Chess } from 'chess.js';
import Square from './Square';
import Piece from './Piece';
import MoveHighlight from './MoveHighlight';

interface ChessBoardProps {
  gameState: any;
  onMove: (move: string) => void;
  isPlayerTurn: boolean;
  playerColor: 'white' | 'black';
  showHints?: boolean;
}

export default function ChessBoard({ 
  gameState, 
  onMove, 
  isPlayerTurn, 
  playerColor,
  showHints = false 
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const chess = new Chess(gameState.fen);
  const board = chess.board();

  const handleSquareClick = useCallback((square: string) => {
    if (!isPlayerTurn) return;

    if (selectedSquare) {
      // Try to make a move
      const move = `${selectedSquare}${square}`;
      if (legalMoves.includes(move)) {
        onMove(move);
        setSelectedSquare(null);
        setLegalMoves([]);
      } else {
        setSelectedSquare(square);
        setLegalMoves(chess.moves({ square, verbose: false }));
      }
    } else {
      setSelectedSquare(square);
      setLegalMoves(chess.moves({ square, verbose: false }));
    }
  }, [selectedSquare, legalMoves, isPlayerTurn, onMove, chess]);

  const handlePieceDrop = useCallback((from: string, to: string) => {
    if (!isPlayerTurn) return false;

    try {
      const move = chess.move({ from, to });
      if (move) {
        onMove(move.san);
        return true;
      }
    } catch (error) {
      console.error('Invalid move:', error);
    }
    return false;
  }, [isPlayerTurn, onMove, chess]);

  const renderSquare = (square: string, piece: any, isDark: boolean) => {
    const isSelected = selectedSquare === square;
    const isLegalMove = legalMoves.some(move => move.includes(square));
    const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);

    return (
      <Square
        key={square}
        square={square}
        isDark={isDark}
        isSelected={isSelected}
        isLegalMove={isLegalMove}
        isLastMove={isLastMove}
        onClick={() => handleSquareClick(square)}
      >
        {piece && (
          <Piece
            piece={piece}
            square={square}
            onDrop={handlePieceDrop}
            canDrag={isPlayerTurn && piece.color === playerColor[0]}
          />
        )}
      </Square>
    );
  };

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="chess-board-container">
        <div className="relative">
          <div className="chess-board grid grid-cols-8 border-4 border-amber-800 rounded-lg shadow-2xl bg-amber-100">
            {board.flat().map((piece, index) => {
              const row = Math.floor(index / 8);
              const col = index % 8;
              const square = `${String.fromCharCode(97 + col)}${8 - row}`;
              const isDark = (row + col) % 2 === 1;
              
              return renderSquare(square, piece, isDark);
            })}
          </div>
          
          {/* Move highlights */}
          <MoveHighlight 
            selectedSquare={selectedSquare}
            legalMoves={legalMoves}
            lastMove={lastMove}
          />
        </div>
        
        {/* Captured pieces */}
        <div className="captured-pieces mt-4">
          <div className="flex justify-between">
            <div className="captured-white">
              <h4 className="text-sm font-semibold mb-2">Captured by Black</h4>
              <div className="flex flex-wrap gap-1">
                {gameState.capturedPieces?.white?.map((piece: string, i: number) => (
                  <span key={i} className="text-2xl">{getPieceSymbol(piece, 'w')}</span>
                ))}
              </div>
            </div>
            <div className="captured-black">
              <h4 className="text-sm font-semibold mb-2">Captured by White</h4>
              <div className="flex flex-wrap gap-1">
                {gameState.capturedPieces?.black?.map((piece: string, i: number) => (
                  <span key={i} className="text-2xl">{getPieceSymbol(piece, 'b')}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DndProvider>
  );
}

function getPieceSymbol(piece: string, color: string): string {
  const symbols = {
    'p': color === 'w' ? '♙' : '♟',
    'r': color === 'w' ? '♖' : '♜',
    'n': color === 'w' ? '♘' : '♞',
    'b': color === 'w' ? '♗' : '♝',
    'q': color === 'w' ? '♕' : '♛',
    'k': color === 'w' ? '♔' : '♚'
  };
  return symbols[piece as keyof typeof symbols] || '';
}
```

### 7. Model Selection Component

```typescript
// components/GameControls/ModelSelector.tsx
import React, { useState, useEffect } from 'react';
import { ChessModel } from '../../lib/model-discovery';

interface ModelSelectorProps {
  onModelSelect: (modelId: string) => void;
  selectedModel?: string;
  playerType: 'white' | 'black';
}

export default function ModelSelector({ 
  onModelSelect, 
  selectedModel, 
  playerType 
}: ModelSelectorProps) {
  const [models, setModels] = useState<ChessModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAvailableModels();
  }, []);

  const fetchAvailableModels = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/models/available');
      const data = await response.json();
      
      if (response.ok) {
        setModels(data.models);
      } else {
        setError(data.error || 'Failed to fetch models');
      }
    } catch (err) {
      setError('Network error while fetching models');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="model-selector">
        <h3 className="text-lg font-semibold mb-3">
          Select AI Model for {playerType === 'white' ? 'White' : 'Black'}
        </h3>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded mb-2"></div>
          <div className="h-4 bg-gray-200 rounded mb-2"></div>
          <div className="h-4 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="model-selector">
        <h3 className="text-lg font-semibold mb-3">
          Select AI Model for {playerType === 'white' ? 'White' : 'Black'}
        </h3>
        <div className="text-red-600 mb-3">{error}</div>
        <button 
          onClick={fetchAvailableModels}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="model-selector">
      <h3 className="text-lg font-semibold mb-3">
        Select AI Model for {playerType === 'white' ? 'White' : 'Black'}
      </h3>
      
      <div className="space-y-3">
        {models.map((model) => (
          <div
            key={model.modelId}
            className={`model-card p-4 border rounded-lg cursor-pointer transition-all ${
              selectedModel === model.modelId
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
            onClick={() => onModelSelect(model.modelId)}
          >
            <div className="flex justify-between items-start mb-2">
              <h4 className="font-semibold">{model.modelName}</h4>
              <span className={`px-2 py-1 text-xs rounded ${
                model.difficulty === 'beginner' ? 'bg-green-100 text-green-800' :
                model.difficulty === 'intermediate' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {model.difficulty}
              </span>
            </div>
            
            <p className="text-sm text-gray-600 mb-2">{model.description}</p>
            
            <div className="flex justify-between items-center text-xs text-gray-500">
              <span>Provider: {model.provider}</span>
              <span>Model ID: {model.modelId.split('.').pop()}</span>
            </div>
          </div>
        ))}
      </div>
      
      {models.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No compatible models found in your AWS account.
          <br />
          Please ensure you have access to Bedrock models.
        </div>
      )}
    </div>
  );
}
```

### 8. Learning Mode Component

```typescript
// components/LearningMode/HintSystem.tsx
import React, { useState, useEffect } from 'react';

interface HintSystemProps {
  gameState: any;
  modelId: string;
  isVisible: boolean;
}

export default function HintSystem({ gameState, modelId, isVisible }: HintSystemProps) {
  const [hints, setHints] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<string>('');

  const getHints = async () => {
    if (!modelId || !gameState) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/game/${gameState.gameId}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId })
      });
      
      const data = await response.json();
      if (response.ok) {
        setAnalysis(data.analysis);
        // Extract hints from analysis
        const hintLines = data.analysis.split('\n').filter((line: string) => 
          line.includes('•') || line.includes('-') || line.includes('1.') || line.includes('2.')
        );
        setHints(hintLines.slice(0, 3)); // Show top 3 hints
      }
    } catch (error) {
      console.error('Error getting hints:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isVisible && gameState && modelId) {
      getHints();
    }
  }, [gameState?.fen, modelId, isVisible]);

  if (!isVisible) return null;

  return (
    <div className="hint-system bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center">
          💡 Chess Insights
        </h3>
        <button
          onClick={getHints}
          disabled={loading}
          className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {loading ? 'Analyzing...' : 'Refresh'}
        </button>
      </div>
      
      {loading ? (
        <div className="space-y-2">
          <div className="animate-pulse h-4 bg-gray-200 rounded"></div>
          <div className="animate-pulse h-4 bg-gray-200 rounded w-3/4"></div>
          <div className="animate-pulse h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      ) : (
        <div className="space-y-3">
          {hints.length > 0 ? (
            hints.map((hint, index) => (
              <div key={index} className="hint-item p-3 bg-white rounded-lg shadow-sm">
                <p className="text-sm text-gray-700">{hint.replace(/^[•\-\d\.]\s*/, '')}</p>
              </div>
            ))
          ) : (
            <p className="text-gray-500 text-sm">Click "Refresh" to get AI insights for this position.</p>
          )}
          
          {analysis && (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-medium text-gray-600 hover:text-gray-800">
                View Full Analysis
              </summary>
              <div className="mt-2 p-3 bg-white rounded-lg text-sm text-gray-700 whitespace-pre-line">
                {analysis}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
```

## AWS CDK v2 Infrastructure

### 9. Main CDK Stack

```typescript
// infrastructure/lib/chess-app-stack.ts
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as apprunner from 'aws-cdk-lib/aws-apprunner';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as codebuild from 'aws-cdk-lib/aws-codebuild';
import * as codecommit from 'aws-cdk-lib/aws-codecommit';
import * as codepipeline from 'aws-cdk-lib/aws-codepipeline';
import * as codepipeline_actions from 'aws-cdk-lib/aws-codepipeline-actions';
import { Construct } from 'constructs';

export class ChessAppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // DynamoDB Tables
    const gamesTable = new dynamodb.Table(this, 'ChessGamesTable', {
      tableName: 'chess-games',
      partitionKey: { name: 'gameId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      pointInTimeRecovery: true,
      encryption: dynamodb.TableEncryption.AWS_MANAGED
    });

    const movesTable = new dynamodb.Table(this, 'ChessMovesTable', {
      tableName: 'chess-moves',
      partitionKey: { name: 'gameId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'moveNumber', type: dynamodb.AttributeType.NUMBER },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      pointInTimeRecovery: true,
      encryption: dynamodb.TableEncryption.AWS_MANAGED
    });

    // ECR Repository
    const ecrRepository = new ecr.Repository(this, 'ChessAppRepository', {
      repositoryName: 'chess-app',
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      imageScanOnPush: true
    });

    // IAM Role for App Runner
    const appRunnerRole = new iam.Role(this, 'ChessAppRunnerRole', {
      assumedBy: new iam.ServicePrincipal('tasks.apprunner.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonBedrockFullAccess')
      ],
      inlinePolicies: {
        DynamoDBAccess: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'dynamodb:GetItem',
                'dynamodb:PutItem',
                'dynamodb:Query',
                'dynamodb:UpdateItem',
                'dynamodb:DeleteItem'
              ],
              resources: [
                gamesTable.tableArn,
                movesTable.tableArn
              ]
            })
          ]
        }),
        BedrockAccess: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'bedrock:InvokeModel',
                'bedrock:ListFoundationModels',
                'bedrock:GetFoundationModel'
              ],
              resources: ['*']
            })
          ]
        })
      }
    });

    // CodeBuild Project
    const buildProject = new codebuild.Project(this, 'ChessAppBuild', {
      projectName: 'chess-app-build',
      source: codebuild.Source.codeCommit({
        repository: codecommit.Repository.fromRepositoryName(
          this, 
          'SourceRepo', 
          'chess-app-repo'
        )
      }),
      environment: {
        buildImage: codebuild.LinuxBuildImage.STANDARD_7_0,
        privileged: true,
        environmentVariables: {
          AWS_DEFAULT_REGION: { value: this.region },
          AWS_ACCOUNT_ID: { value: this.account },
          IMAGE_REPO_NAME: { value: ecrRepository.repositoryName },
          IMAGE_TAG: { value: 'latest' }
        }
      },
      buildSpec: codebuild.BuildSpec.fromObject({
        version: '0.2',
        phases: {
          pre_build: {
            commands: [
              'echo Logging in to Amazon ECR...',
              'aws ecr get-login-password --region $AWS_DEFAULT_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_DEFAULT_REGION.amazonaws.com'
            ]
          },
          build: {
            commands: [
              'echo Build started on `date`',
              'docker build -t $IMAGE_REPO_NAME:$IMAGE_TAG .',
              'docker tag $IMAGE_REPO_NAME:$IMAGE_TAG $AWS_ACCOUNT_ID.dkr.ecr.$AWS_DEFAULT_REGION.amazonaws.com/$IMAGE_REPO_NAME:$IMAGE_TAG'
            ]
          },
          post_build: {
            commands: [
              'echo Build completed on `date`',
              'echo Pushing the Docker image...',
              'docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_DEFAULT_REGION.amazonaws.com/$IMAGE_REPO_NAME:$IMAGE_TAG'
            ]
          }
        }
      })
    });

    // Grant ECR permissions to CodeBuild
    ecrRepository.grantPullPush(buildProject);

    // App Runner Service
    const appRunnerService = new apprunner.CfnService(this, 'ChessAppRunnerService', {
      serviceName: 'chess-app-service',
      sourceConfiguration: {
        imageRepository: {
          imageIdentifier: `${ecrRepository.repositoryUri}:latest`,
          imageConfiguration: {
            port: '3000',
            runtimeEnvironmentVariables: [
              {
                name: 'NODE_ENV',
                value: 'production'
              },
              {
                name: 'AWS_REGION',
                value: this.region
              },
              {
                name: 'GAMES_TABLE_NAME',
                value: gamesTable.tableName
              },
              {
                name: 'MOVES_TABLE_NAME',
                value: movesTable.tableName
              }
            ]
          },
          imageRepositoryType: 'ECR'
        },
        autoDeploymentsEnabled: true
      },
      instanceConfiguration: {
        cpu: '1 vCPU',
        memory: '2 GB',
        instanceRoleArn: appRunnerRole.roleArn
      },
      healthCheckConfiguration: {
        protocol: 'HTTP',
        path: '/api/health',
        interval: 20,
        timeout: 10,
        healthyThreshold: 1,
        unhealthyThreshold: 5
      }
    });

    // Outputs
    new cdk.CfnOutput(this, 'AppRunnerServiceUrl', {
      value: `https://${appRunnerService.attrServiceUrl}`,
      description: 'Chess App URL'
    });

    new cdk.CfnOutput(this, 'ECRRepositoryUri', {
      value: ecrRepository.repositoryUri,
      description: 'ECR Repository URI'
    });

    new cdk.CfnOutput(this, 'GamesTableName', {
      value: gamesTable.tableName,
      description: 'DynamoDB Games Table Name'
    });

    new cdk.CfnOutput(this, 'MovesTableName', {
      value: movesTable.tableName,
      description: 'DynamoDB Moves Table Name'
    });
  }
}
```

### 10. CDK App Entry Point

```typescript
// infrastructure/bin/chess-app.ts
#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { ChessAppStack } from '../lib/chess-app-stack';

const app = new cdk.App();

new ChessAppStack(app, 'ChessAppStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
  },
  description: 'LLM Chess Game Application Stack'
});
```

### 11. CDK Configuration

```json
// infrastructure/cdk.json
{
  "app": "npx ts-node --prefer-ts-exts bin/chess-app.ts",
  "watch": {
    "include": [
      "**"
    ],
    "exclude": [
      "README.md",
      "cdk*.json",
      "**/*.d.ts",
      "**/*.js",
      "tsconfig.json",
      "package*.json",
      "yarn.lock",
      "node_modules",
      "test"
    ]
  },
  "context": {
    "@aws-cdk/aws-lambda:recognizeLayerVersion": true,
    "@aws-cdk/core:checkSecretUsage": true,
    "@aws-cdk/core:target-partitions": ["aws", "aws-cn"],
    "@aws-cdk-containers/ecs-service-extensions:enableDefaultLogDriver": true,
    "@aws-cdk/aws-ec2:uniqueImdsv2TemplateName": true,
    "@aws-cdk/aws-ecs:arnFormatIncludesClusterName": true,
    "@aws-cdk/aws-iam:minimizePolicies": true,
    "@aws-cdk/core:validateSnapshotRemovalPolicy": true,
    "@aws-cdk/aws-codepipeline:crossAccountKeyAliasStackSafeResourceName": true,
    "@aws-cdk/aws-s3:createDefaultLoggingPolicy": true,
    "@aws-cdk/aws-sns-subscriptions:restrictSqsDescryption": true,
    "@aws-cdk/aws-apigateway:disableCloudWatchRole": true,
    "@aws-cdk/core:enablePartitionLiterals": true,
    "@aws-cdk/aws-events:eventsTargetQueueSameAccount": true,
    "@aws-cdk/aws-iam:standardizedServicePrincipals": true,
    "@aws-cdk/aws-ecs:disableExplicitDeploymentControllerForCircuitBreaker": true,
    "@aws-cdk/aws-iam:importedRoleStackSafeDefaultPolicyName": true,
    "@aws-cdk/aws-s3:serverAccessLogsUseBucketPolicy": true,
    "@aws-cdk/aws-route53-patters:useCertificate": true,
    "@aws-cdk/customresources:installLatestAwsSdkDefault": false,
    "@aws-cdk/aws-rds:databaseProxyUniqueResourceName": true,
    "@aws-cdk/aws-codedeploy:removeAlarmsFromDeploymentGroup": true,
    "@aws-cdk/aws-apigateway:authorizerChangeDeploymentLogicalId": true,
    "@aws-cdk/aws-ec2:launchTemplateDefaultUserData": true,
    "@aws-cdk/aws-secretsmanager:useAttachedSecretResourcePolicyForSecretTargetAttachments": true,
    "@aws-cdk/aws-redshift:columnId": true,
    "@aws-cdk/aws-stepfunctions-tasks:enableLogging": true,
    "@aws-cdk/aws-ec2:restrictDefaultSecurityGroup": true,
    "@aws-cdk/aws-apigateway:requestValidatorUniqueId": true,
    "@aws-cdk/aws-kms:aliasNameRef": true,
    "@aws-cdk/aws-autoscaling:generateLaunchTemplateInsteadOfLaunchConfig": true,
    "@aws-cdk/core:includePrefixInUniqueNameGeneration": true,
    "@aws-cdk/aws-efs:denyAnonymousAccess": true,
    "@aws-cdk/aws-opensearchservice:enableLogging": true,
    "@aws-cdk/aws-nordicapis-apigateway:authorizerChangeDeploymentLogicalId": true,
    "@aws-cdk/aws-ec2:ebsDefaultGp3Volume": true,
    "@aws-cdk/aws-ecs-patterns:removeDefaultDesiredCount": true,
    "@aws-cdk/aws-rds:preventRenderingDeprecatedCredentials": true,
    "@aws-cdk/aws-codepipeline-actions:useNewDefaultBranchForSourceAction": true
  }
}
```
