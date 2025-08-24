import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { Logger } from './logger';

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

  constructor() {
    // Use default credential provider chain (will use ~/.aws/credentials)
    this.client = new BedrockRuntimeClient({ 
      region: process.env.AWS_REGION || 'us-east-1'
    });
  }

  async getMove(modelId: string, request: MoveRequest): Promise<MoveResponse> {
    Logger.bedrockApi('🤖 ChessLLMPlayer.getMove called');
    Logger.bedrockApi('Model ID:', modelId);
    Logger.bedrockApi('Request:', JSON.stringify(request, null, 2));
    
    const prompt = this.buildChessPrompt(request);
    Logger.bedrockApi('📝 Generated prompt:', prompt);
    
    try {
      Logger.bedrockApi('🔄 Sending request to Bedrock...');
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

      Logger.bedrockApi('📡 Bedrock command:', JSON.stringify({
        modelId,
        messageCount: 1,
        inferenceConfig: command.input.inferenceConfig
      }, null, 2));

      const response = await this.client.send(command);
      Logger.bedrockApi('📥 Bedrock response received');
      Logger.bedrockApi('Response structure:', {
        hasOutput: !!response.output,
        hasMessage: !!response.output?.message,
        hasContent: !!response.output?.message?.content,
        contentLength: response.output?.message?.content?.length || 0
      });
      
      const responseText = response.output?.message?.content?.[0]?.text || "";
      Logger.bedrockApi('📄 Response text:', responseText);
      
      const parsedResponse = this.parseResponse(responseText, request.difficulty);
      Logger.info('✅ AI move generated:', parsedResponse.move);
      
      return parsedResponse;
    } catch (error) {
      Logger.error('💥 Bedrock API error:', error);
      Logger.error('Error details:', {
        name: error.name,
        message: error.message,
        code: error.code || error.$metadata?.httpStatusCode,
        requestId: error.$metadata?.requestId,
        modelId: modelId
      });
      
      // Provide more specific error messages
      let errorMessage = 'Failed to get move from LLM: ' + error.message;
      
      if (error.name === 'ValidationException') {
        errorMessage = `Model ${modelId} is not available or not supported. Please check your model access in AWS Bedrock console.`;
      } else if (error.name === 'AccessDeniedException') {
        errorMessage = `Access denied to model ${modelId}. Please ensure you have requested access to this model in AWS Bedrock.`;
      } else if (error.name === 'ThrottlingException') {
        errorMessage = `Rate limit exceeded for model ${modelId}. Please wait a moment and try again.`;
      } else if (error.name === 'ServiceUnavailableException') {
        errorMessage = `Bedrock service is temporarily unavailable. Please try again in a moment.`;
      }
      
      throw new Error(errorMessage);
    }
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

CRITICAL: Respond with ONLY a valid chess move in standard algebraic notation.

Valid move formats:
- Pawn moves: e4, d5, c6
- Piece moves: Nf3, Bb5, Qd1, Re1
- Captures: exd5, Nxf7, Qxh7, Rxe8
- Castling: O-O (kingside), O-O-O (queenside)
- Disambiguated moves: Nbd2, R1e1, Qh4e1

IMPORTANT RULES:
1. Use UPPERCASE letters for pieces (N, B, R, Q, K)
2. Use lowercase letters for files (a-h) and squares
3. Use 'x' for captures: Nxf7, not nxf7 or N×f7
4. For disambiguation, add the file or rank: Nbd2, R1e1
5. Do NOT use descriptive notation or coordinates

Respond with EXACTLY ONE MOVE and nothing else. No explanations, no punctuation, just the move.`;

    return prompt;
  }

  private parseResponse(responseText: string, difficulty: string): MoveResponse {
    Logger.chessParsing('🔍 Parsing response text:', responseText);
    
    // Extract move from text - look for common chess notation patterns
    try {
      const move = this.extractMoveFromText(responseText);
      Logger.chessParsing('✅ Extracted move:', move);
      
      return {
        move,
        reasoning: "Move from LLM response",
        confidence: 75
      };
    } catch (error) {
      Logger.error('❌ Failed to parse move:', error.message);
      throw error;
    }
  }

  private extractMoveFromText(text: string): string {
    Logger.chessParsing('🔍 Extracting move from text:', text);
    
    // Clean the text and look for chess moves
    const cleanText = text.trim().replace(/['"]/g, '');
    Logger.chessParsing('🧹 Cleaned text:', cleanText);
    
    // Try to find moves in order of preference
    const movePatterns = [
      // Castling first (most specific)
      /\b(O-O-O|O-O|0-0-0|0-0)\b/g,
      // Standard algebraic notation with piece names
      /\b([NBRQK][a-h]?[1-8]?x?[a-h][1-8][+#]?)\b/g,
      // Piece moves with rank/file disambiguation (like r6xh7)
      /\b([nbrqk][1-8]x[a-h][1-8])\b/gi,
      /\b([nbrqk][a-h]x[a-h][1-8])\b/gi,
      // Pawn captures
      /\b([a-h]x[a-h][1-8][+#]?)\b/g,
      // Simple pawn moves
      /\b([a-h][1-8][+#]?)\b/g,
      // Alternative notation like r6xh7
      /\b([rnbqkp][1-8]?[a-h]?x?[a-h][1-8])\b/gi,
    ];

    for (let i = 0; i < movePatterns.length; i++) {
      const pattern = movePatterns[i];
      Logger.chessParsing(`🔍 Trying pattern ${i + 1}:`, pattern);
      
      const matches = cleanText.match(pattern);
      if (matches && matches.length > 0) {
        Logger.chessParsing('✅ Found matches:', matches);
        
        // Try each match to see if it's valid
        for (const match of matches) {
          let move = match.replace(/[+#]/g, ''); // Remove check/checkmate symbols
          Logger.chessParsing('🎯 Testing move:', move);
          
          // Skip obviously invalid moves
          if (move.length < 2 || move.length > 7) continue;
          
          // Convert to proper format if needed
          move = this.normalizeMove(move);
          Logger.chessParsing('🔧 Normalized move:', move);
          
          return move;
        }
      }
    }

    // Fallback - look for any sequence that looks like a chess move
    Logger.chessParsing('🔍 Trying fallback extraction...');
    const words = cleanText.split(/\s+/);
    Logger.chessParsing('📝 Words:', words);
    
    for (const word of words) {
      let cleanWord = word.replace(/[.,!?;:()\[\]]/g, '');
      
      // Look for basic move patterns
      if (/^[a-h][1-8]$/.test(cleanWord) || 
          /^[NBRQK][a-h][1-8]$/.test(cleanWord) ||
          /^[a-h]x[a-h][1-8]$/.test(cleanWord) ||
          /^[NBRQK]x[a-h][1-8]$/.test(cleanWord) ||
          cleanWord === 'O-O' || cleanWord === 'O-O-O') {
        Logger.chessParsing('✅ Found move in words:', cleanWord);
        return this.normalizeMove(cleanWord);
      }
      
      // Try to parse moves like "r6xh7"
      if (/^[rnbqkp][1-8]?[a-h]?x?[a-h][1-8]$/i.test(cleanWord)) {
        Logger.chessParsing('✅ Found alternative notation move:', cleanWord);
        return this.normalizeMove(cleanWord);
      }
    }

    Logger.error('❌ No valid move found in text');
    throw new Error('Could not extract valid move from response: ' + text);
  }

  private normalizeMove(move: string): string {
    Logger.chessParsing('🔧 Normalizing move:', move);
    
    // Convert lowercase piece letters to uppercase
    move = move.replace(/^[rnbqk]/, (match) => match.toUpperCase());
    
    // Handle moves like "r6xh7" -> "R6xh7"
    if (/^[RNBQK][1-8]x[a-h][1-8]$/.test(move)) {
      Logger.chessParsing('✅ Move already in correct format:', move);
      return move;
    }
    
    // Handle moves like "rxh7" -> "Rxh7"
    if (/^[RNBQK]x[a-h][1-8]$/.test(move)) {
      Logger.chessParsing('✅ Move already in correct format:', move);
      return move;
    }
    
    // Handle pawn moves
    if (/^[a-h][1-8]$/.test(move) || /^[a-h]x[a-h][1-8]$/.test(move)) {
      Logger.chessParsing('✅ Pawn move in correct format:', move);
      return move;
    }
    
    // Handle piece moves without capture
    if (/^[RNBQK][a-h][1-8]$/.test(move)) {
      Logger.chessParsing('✅ Piece move in correct format:', move);
      return move;
    }
    
    Logger.chessParsing('✅ Move normalized:', move);
    return move;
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
