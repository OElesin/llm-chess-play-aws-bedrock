import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { 
  DynamoDBDocumentClient, 
  PutCommand, 
  QueryCommand, 
  GetCommand,
  UpdateCommand 
} from "@aws-sdk/lib-dynamodb";

// Initialize DynamoDB client with environment configuration
const client = new DynamoDBClient({
  region: process.env.AWS_REGION || 'us-east-1'
});
const docClient = DynamoDBDocumentClient.from(client);

// Get table names from environment variables
const GAMES_TABLE = process.env.GAMES_TABLE_NAME || 'llm-chess-game-games';
const MOVES_TABLE = process.env.MOVES_TABLE_NAME || 'llm-chess-game-moves';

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
  playerId?: string; // For GSI queries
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
  players: GameRecord['players'],
  playerId?: string
): Promise<void> {
  const gameRecord: GameRecord = {
    gameId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'active',
    players,
    moveCount: 0,
    playerId, // For GSI queries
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

// Export table names for use in other modules
export const TABLE_NAMES = {
  GAMES: GAMES_TABLE,
  MOVES: MOVES_TABLE,
};