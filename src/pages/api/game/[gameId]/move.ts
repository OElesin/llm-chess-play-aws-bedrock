import { NextApiRequest, NextApiResponse } from 'next';
import { ChessGameManager } from '../../../../lib/chess';
import { ChessLLMPlayer } from '../../../../lib/bedrock-chess';
import { Logger } from '../../../../lib/logger';

// In-memory game storage for local development
const games = new Map<string, ChessGameManager>();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  Logger.debug('=== MOVE API CALLED ===');
  Logger.debug('Method:', req.method);
  Logger.debug('Game ID:', req.query.gameId);
  Logger.debug('Request body:', JSON.stringify(req.body, null, 2));

  if (req.method !== 'POST') {
    Logger.warn('❌ Method not allowed:', req.method);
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

  console.log('Parsed request:', {
    gameId,
    move,
    playerType,
    modelId,
    difficulty,
    isLearningMode
  });

  try {
    // Get or create game
    let gameManager = games.get(gameId as string);
    if (!gameManager) {
      console.log('🎮 Creating new game for ID:', gameId);
      gameManager = new ChessGameManager(gameId as string);
      games.set(gameId as string, gameManager);
    } else {
      console.log('🎮 Using existing game for ID:', gameId);
    }

    const initialGameState = gameManager.getGameState();
    console.log('Initial game state:', {
      fen: initialGameState.fen,
      turn: initialGameState.turn,
      moveHistory: initialGameState.moveHistory
    });

    // Make human move if provided
    if (move) {
      console.log('👤 Attempting human move:', move);
      const moveSuccess = gameManager.makeMove(move);
      if (!moveSuccess) {
        console.log('❌ Human move failed:', move);
        return res.status(400).json({ error: 'Invalid move: ' + move });
      }
      console.log('✅ Human move successful:', move);
    }

    let llmResponse = null;
    
    // Get LLM response if needed
    if (playerType === 'llm' && !gameManager.isGameOver()) {
      console.log('🤖 AI turn detected');
      console.log('Model ID:', modelId);
      console.log('Difficulty:', difficulty);
      
      if (!modelId) {
        console.log('❌ No model ID provided for AI move');
        return res.status(400).json({ error: 'Model ID required for AI move' });
      }

      const llmPlayer = new ChessLLMPlayer();
      const gameState = gameManager.getGameState();
      
      console.log('Current game state for AI:', {
        fen: gameState.fen,
        turn: gameState.turn,
        moveHistory: gameState.moveHistory,
        isGameOver: gameManager.isGameOver()
      });
      
      try {
        console.log('🤖 Requesting AI move...');
        llmResponse = await llmPlayer.getMove(modelId, {
          fen: gameState.fen,
          moveHistory: gameState.moveHistory,
          difficulty,
          gameContext: {
            isLearningMode
          }
        });

        console.log('🤖 AI response received:', llmResponse);

        // Make the LLM move
        console.log('🤖 Attempting AI move:', llmResponse.move);
        const llmMoveSuccess = gameManager.makeMove(llmResponse.move);
        
        if (!llmMoveSuccess) {
          console.log('❌ AI move failed, trying fallback...');
          const originalAIMove = llmResponse.move;
          
          // Get legal moves and try a random one as fallback
          const legalMoves = gameManager.getLegalMoves();
          console.log('📋 Legal moves available:', legalMoves);
          
          if (legalMoves.length > 0) {
            const randomMove = legalMoves[Math.floor(Math.random() * legalMoves.length)];
            console.log('🎲 Trying random legal move as fallback:', randomMove);
            
            const fallbackSuccess = gameManager.makeMove(randomMove);
            if (fallbackSuccess) {
              console.log('✅ Fallback move successful:', randomMove);
              llmResponse.move = randomMove;
              llmResponse.reasoning = `AI suggested invalid move "${originalAIMove}", used fallback: ${randomMove}`;
              llmResponse.originalMove = originalAIMove; // Keep for debugging
            } else {
              console.log('❌ Even fallback move failed');
              return res.status(500).json({ 
                error: 'AI made invalid move and fallback failed', 
                originalMove: originalAIMove,
                fallbackMove: randomMove,
                legalMoves: legalMoves
              });
            }
          } else {
            console.log('❌ No legal moves available');
            return res.status(500).json({ 
              error: 'No legal moves available',
              originalMove: originalAIMove
            });
          }
        } else {
          console.log('✅ AI move successful:', llmResponse.move);
        }
      } catch (error) {
        console.error('❌ LLM move error:', error);
        console.error('Error details:', {
          name: error.name,
          message: error.message,
          stack: error.stack
        });
        
        // If it's a move parsing error, try fallback
        if (error.message.includes('Could not extract valid move')) {
          console.log('🎲 LLM parsing failed, using random fallback...');
          const legalMoves = gameManager.getLegalMoves();
          
          if (legalMoves.length > 0) {
            const randomMove = legalMoves[Math.floor(Math.random() * legalMoves.length)];
            console.log('🎲 Using random legal move:', randomMove);
            
            const fallbackSuccess = gameManager.makeMove(randomMove);
            if (fallbackSuccess) {
              console.log('✅ Random fallback successful:', randomMove);
              llmResponse = {
                move: randomMove,
                reasoning: `LLM parsing failed, used random move: ${randomMove}`,
                confidence: 25,
                originalError: error.message
              };
            } else {
              return res.status(500).json({ 
                error: 'LLM parsing failed and random fallback failed',
                originalError: error.message,
                legalMoves: legalMoves
              });
            }
          } else {
            return res.status(500).json({ 
              error: 'LLM parsing failed and no legal moves available',
              originalError: error.message
            });
          }
        } else {
          return res.status(500).json({ error: 'Failed to get LLM move: ' + error.message });
        }
      }
    } else {
      console.log('⏭️ Skipping AI move:', {
        playerType,
        isGameOver: gameManager.isGameOver(),
        reason: playerType !== 'llm' ? 'Not AI turn' : 'Game over'
      });
    }

    const finalGameState = gameManager.getGameState();
    console.log('Final game state:', {
      fen: finalGameState.fen,
      turn: finalGameState.turn,
      moveHistory: finalGameState.moveHistory,
      isGameOver: gameManager.isGameOver(),
      winner: gameManager.getWinner()
    });

    const response = {
      gameState: finalGameState,
      llmResponse,
      isGameOver: gameManager.isGameOver(),
      winner: gameManager.getWinner()
    };

    console.log('📤 Sending response:', JSON.stringify(response, null, 2));
    res.json(response);
  } catch (error) {
    console.error('💥 Game error:', error);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    });
    res.status(500).json({ error: 'Internal server error: ' + error.message });
  }
}
