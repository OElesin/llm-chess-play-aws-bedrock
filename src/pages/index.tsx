import React, { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import ChessBoard from '../components/ChessBoard';
import ModelSelector from '../components/ModelSelector';
import { Logger } from '../lib/logger';

interface GameState {
  gameId: string;
  fen: string;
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

export default function Home() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [gameId, setGameId] = useState(() => uuidv4());
  const [selectedWhiteModel, setSelectedWhiteModel] = useState<string>('');
  const [selectedBlackModel, setSelectedBlackModel] = useState<string>('');
  const [gameMode, setGameMode] = useState<'human-vs-ai' | 'ai-vs-ai' | 'setup'>('setup');
  const [playerColor, setPlayerColor] = useState<'white' | 'black'>('white');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [isThinking, setIsThinking] = useState(false);
  const [lastMove, setLastMove] = useState<string>('');
  const [aiMoveTimeout, setAiMoveTimeout] = useState<NodeJS.Timeout | null>(null);
  const aiMoveInProgress = useRef(false);

  // Model selection handlers
  const handleWhiteModelSelect = (modelId: string) => {
    Logger.debug('🎯 White model selected:', modelId);
    setSelectedWhiteModel(modelId);
  };

  const handleBlackModelSelect = (modelId: string) => {
    Logger.debug('🎯 Black model selected:', modelId);
    setSelectedBlackModel(modelId);
  };

  // Game initialization
  const initializeGame = async () => {
    console.log('🎮 Initializing game...');
    console.log('Game ID:', gameId);
    console.log('Selected models:', {
      white: selectedWhiteModel,
      black: selectedBlackModel,
      gameMode,
      playerColor
    });
    
    try {
      const response = await fetch(`/api/game/${gameId}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      
      console.log('📥 Game initialization response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ Game initialization failed:', errorData);
        throw new Error(errorData.error || 'Failed to initialize game');
      }
      
      const data = await response.json();
      console.log('📥 Game initialization data:', data);
      
      if (data.gameState) {
        console.log('✅ Setting game state:', data.gameState);
        setGameState(data.gameState);
        console.log('✅ Game initialized successfully');
      } else {
        console.error('❌ No game state in response');
        throw new Error('No game state returned from server');
      }
    } catch (error) {
      console.error('💥 Failed to initialize game:', error);
      throw error; // Re-throw so caller can handle it
    }
  };

  // AI move logic
  const makeAIMove = useCallback(async (modelId: string) => {
    if (isThinking || aiMoveInProgress.current) {
      console.log('⏳ AI already thinking, skipping...');
      return;
    }
    
    Logger.aiMove('🤖 Making AI move with model:', modelId);
    
    aiMoveInProgress.current = true;
    setIsThinking(true);
    try {
      const requestBody = {
        playerType: 'llm',
        modelId,
        difficulty,
        isLearningMode: gameMode === 'human-vs-ai'
      };
      
      Logger.aiMove('📤 Sending AI move request:', requestBody);
      
      const response = await fetch(`/api/game/${gameId}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      
      Logger.aiMove('📥 AI move response status:', response.status);
      
      const data = await response.json();
      Logger.aiMove('📥 AI move response data:', data);
      
      if (response.ok) {
        Logger.info('✅ AI move successful, updating game state...');
        setGameState(data.gameState);
        if (data.llmResponse) {
          Logger.info('✅ AI made move:', data.llmResponse.move);
          setLastMove(data.llmResponse.move);
        }
        
        // Log the new game state for debugging
        Logger.gameState('📊 New game state after AI move:', {
          turn: data.gameState.turn,
          moveCount: data.gameState.moveHistory.length,
          isGameOver: data.isGameOver,
          isCheckmate: data.gameState.isCheckmate,
          isStalemate: data.gameState.isStalemate
        });
      } else {
        console.error('❌ AI move failed:', data.error);
        console.error('❌ Full error response:', data);
        
        // Show more detailed error to user
        const errorMsg = `AI move failed: ${data.error}\n\nDetails: ${JSON.stringify(data, null, 2)}`;
        alert(errorMsg);
      }
    } catch (error) {
      console.error('💥 Failed to make AI move:', error);
      alert('Network error: ' + error.message);
    } finally {
      setIsThinking(false);
      aiMoveInProgress.current = false;
    }
  }, [gameId, difficulty, gameMode]);

  // Human move handler
  const handleHumanMove = async (move: string) => {
    if (isThinking) return;
    
    try {
      const response = await fetch(`/api/game/${gameId}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          move,
          playerType: 'human'
        })
      });
      
      const data = await response.json();
      if (response.ok) {
        setGameState(data.gameState);
        setLastMove(move);
      } else {
        console.error('Human move failed:', data.error);
      }
    } catch (error) {
      console.error('Failed to make human move:', error);
    }
  };

  // Game control functions
  const startNewGame = () => {
    console.log('🔄 Starting new game...');
    
    // Clear any pending AI moves
    if (aiMoveTimeout) {
      clearTimeout(aiMoveTimeout);
      setAiMoveTimeout(null);
    }
    
    setGameState(null);
    setGameMode('setup');
    setLastMove('');
    setSelectedWhiteModel('');
    setSelectedBlackModel('');
    setIsThinking(false);
    aiMoveInProgress.current = false;
    setGameId(uuidv4()); // Generate fresh game ID
    console.log('✅ Reset to setup mode with new game ID');
  };

  const startGameWithModels = async () => {
    console.log('🎮 Starting game with models...');
    console.log('Game mode:', gameMode);
    console.log('White model:', selectedWhiteModel);
    console.log('Black model:', selectedBlackModel);
    console.log('Player color:', playerColor);
    
    // Simple validation - just check that AI players have models selected
    if (gameMode === 'ai-vs-ai') {
      console.log('🔍 Validating AI vs AI models...');
      if (!selectedWhiteModel || !selectedBlackModel) {
        console.log('❌ Missing models - White:', !!selectedWhiteModel, 'Black:', !!selectedBlackModel);
        alert('Please select AI models for both White and Black players');
        return;
      }
      console.log('✅ AI vs AI validation passed');
    } else if (gameMode === 'human-vs-ai') {
      console.log('🔍 Validating Human vs AI models...');
      if (playerColor === 'white' && !selectedBlackModel) {
        console.log('❌ Missing Black model for Human vs AI');
        alert('Please select an AI model for Black');
        return;
      } else if (playerColor === 'black' && !selectedWhiteModel) {
        console.log('❌ Missing White model for Human vs AI');
        alert('Please select an AI model for White');
        return;
      }
      console.log('✅ Human vs AI validation passed');
    }
    
    // Initialize the game immediately
    console.log('🎮 About to initialize game...');
    try {
      await initializeGame();
      console.log('✅ Game initialization completed successfully');
    } catch (error) {
      console.error('❌ Game initialization failed:', error);
      alert('Failed to start game: ' + error.message);
    }
  };

  const isPlayerTurn = () => {
    if (!gameState || gameMode === 'ai-vs-ai') return false;
    return (playerColor === 'white' && gameState.turn === 'w') || 
           (playerColor === 'black' && gameState.turn === 'b');
  };

  // Monitor gameState changes
  useEffect(() => {
    console.log('📊 Game state changed:', gameState ? 'EXISTS' : 'NULL');
    if (gameState) {
      console.log('Game state details:', {
        gameId: gameState.gameId,
        turn: gameState.turn,
        fen: gameState.fen.slice(0, 20) + '...',
        moveCount: gameState.moveHistory.length
      });
    }
  }, [gameState]);

  // Monitor model selection changes
  useEffect(() => {
    console.log('📊 Model selection state changed:');
    console.log('White model:', selectedWhiteModel);
    console.log('Black model:', selectedBlackModel);
  }, [selectedWhiteModel, selectedBlackModel]);

  // Handle AI moves
  useEffect(() => {
    Logger.aiMove('🔄 AI move effect triggered');
    Logger.aiMove('Game state exists:', !!gameState);
    Logger.aiMove('Game mode:', gameMode);
    Logger.aiMove('Is thinking:', isThinking);
    
    // Don't run AI moves if we don't have a game state or we're in setup mode
    if (!gameState || gameMode === 'setup') {
      console.log('⏹️ No game state or in setup mode');
      return;
    }
    
    if (isThinking || aiMoveInProgress.current) {
      console.log('⏳ AI is already thinking, skipping...');
      return;
    }
    
    if (gameState.isCheckmate || gameState.isStalemate || gameState.isDraw) {
      console.log('⏹️ Game is over:', {
        isCheckmate: gameState.isCheckmate,
        isStalemate: gameState.isStalemate,
        isDraw: gameState.isDraw
      });
      return;
    }
    
    const currentPlayer = gameState.turn === 'w' ? 'white' : 'black';
    console.log('Current player:', currentPlayer);
    console.log('Current turn:', gameState.turn);
    
    // Clear any existing timeout
    if (aiMoveTimeout) {
      clearTimeout(aiMoveTimeout);
    }

    // Add a delay to prevent race conditions and make moves more visible
    const timeoutId = setTimeout(() => {
      if (gameMode === 'ai-vs-ai') {
        // Both players are AI
        const modelId = currentPlayer === 'white' ? selectedWhiteModel : selectedBlackModel;
        console.log('AI vs AI mode - Model ID:', modelId);
        if (modelId) {
          console.log('🤖 Making AI vs AI move...');
          makeAIMove(modelId);
        } else {
          console.log('❌ No model selected for', currentPlayer);
        }
      } else if (gameMode === 'human-vs-ai') {
        // Human vs AI
        const isAITurn = (playerColor === 'white' && gameState.turn === 'b') || 
                        (playerColor === 'black' && gameState.turn === 'w');
        
        console.log('Human vs AI mode');
        console.log('Player color:', playerColor);
        console.log('Is AI turn:', isAITurn);
        
        if (isAITurn) {
          const modelId = playerColor === 'white' ? selectedBlackModel : selectedWhiteModel;
          console.log('AI turn - Model ID:', modelId);
          if (modelId) {
            console.log('🤖 Making Human vs AI move...');
            makeAIMove(modelId);
          } else {
            console.log('❌ No AI model selected');
          }
        } else {
          console.log('👤 Human turn, waiting for player move');
        }
      }
    }, gameMode === 'ai-vs-ai' ? 1500 : 500); // Longer delay for AI vs AI to make moves more visible

    setAiMoveTimeout(timeoutId);

    return () => {
      clearTimeout(timeoutId);
      setAiMoveTimeout(null);
    };
  }, [gameState?.fen, gameMode, selectedWhiteModel, selectedBlackModel, playerColor, isThinking, makeAIMove]);

  // Setup screen - only show if no game is active
  if (!gameState) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl font-bold text-center mb-8 text-gray-800">
            🏆 LLM Chess Game
          </h1>
          
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h2 className="text-2xl font-semibold mb-4">Game Setup</h2>
            
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">Game Mode</label>
              <div className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="gameMode"
                    value="human-vs-ai"
                    checked={gameMode === 'human-vs-ai'}
                    onChange={(e) => {
                      console.log('🎯 Game mode changed to:', e.target.value);
                      setGameMode(e.target.value as any);
                    }}
                    className="mr-2"
                  />
                  Human vs AI
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="gameMode"
                    value="ai-vs-ai"
                    checked={gameMode === 'ai-vs-ai'}
                    onChange={(e) => {
                      console.log('🎯 Game mode changed to:', e.target.value);
                      setGameMode(e.target.value as any);
                    }}
                    className="mr-2"
                  />
                  AI vs AI
                </label>
              </div>
            </div>

            {gameMode === 'human-vs-ai' && (
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Your Color</label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="playerColor"
                      value="white"
                      checked={playerColor === 'white'}
                      onChange={(e) => setPlayerColor(e.target.value as any)}
                      className="mr-2"
                    />
                    White
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="playerColor"
                      value="black"
                      checked={playerColor === 'black'}
                      onChange={(e) => setPlayerColor(e.target.value as any)}
                      className="mr-2"
                    />
                    Black
                  </label>
                </div>
              </div>
            )}

            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">AI Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Always show White model selector */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-center">
                White Player {gameMode === 'human-vs-ai' && playerColor === 'white' ? '(You)' : '(AI)'}
              </h3>
              {gameMode === 'human-vs-ai' && playerColor === 'white' ? (
                <div className="p-4 bg-blue-50 rounded-lg text-center">
                  <p className="text-blue-700">You are playing as White</p>
                </div>
              ) : (
                <ModelSelector
                  onModelSelect={handleWhiteModelSelect}
                  selectedModel={selectedWhiteModel}
                  playerType="white"
                />
              )}
            </div>
            
            {/* Always show Black model selector */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-center">
                Black Player {gameMode === 'human-vs-ai' && playerColor === 'black' ? '(You)' : '(AI)'}
              </h3>
              {gameMode === 'human-vs-ai' && playerColor === 'black' ? (
                <div className="p-4 bg-blue-50 rounded-lg text-center">
                  <p className="text-blue-700">You are playing as Black</p>
                </div>
              ) : (
                <ModelSelector
                  onModelSelect={handleBlackModelSelect}
                  selectedModel={selectedBlackModel}
                  playerType="black"
                />
              )}
            </div>
          </div>

          <div className="text-center mt-6">
            <button
              onClick={startGameWithModels}
              className="px-8 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 mr-4"
            >
              Start Game
            </button>
            
            {/* Debug buttons */}
            <button
              onClick={async () => {
                console.log('🧪 Testing game initialization...');
                try {
                  await initializeGame();
                  console.log('✅ Debug initialization successful');
                } catch (error) {
                  console.error('❌ Debug initialization failed:', error);
                }
              }}
              className="px-4 py-2 bg-gray-500 text-white rounded text-sm hover:bg-gray-600 mr-2"
            >
              Debug: Test Init
            </button>
            
            <button
              onClick={async () => {
                console.log('🧪 Testing Bedrock connection...');
                try {
                  const response = await fetch('/api/test-bedrock');
                  const data = await response.json();
                  console.log('✅ Bedrock test result:', data);
                  alert(`Bedrock Test: ${data.success ? 'SUCCESS' : 'FAILED'}\nModels found: ${data.modelsFound || 0}`);
                } catch (error) {
                  console.error('❌ Bedrock test failed:', error);
                  alert('Bedrock test failed: ' + error.message);
                }
              }}
              className="px-4 py-2 bg-purple-500 text-white rounded text-sm hover:bg-purple-600"
            >
              Debug: Test Bedrock
            </button>
            
            {/* Debug info for setup */}
            <div className="mt-4 p-4 bg-yellow-100 border border-yellow-300 rounded text-sm">
              <p><strong>🔍 Current Status:</strong></p>
              <p>Game Mode: <span className="font-mono bg-white px-1 rounded">{gameMode}</span></p>
              <p>White Player: <span className="font-mono bg-white px-1 rounded">
                {gameMode === 'human-vs-ai' && playerColor === 'white' ? 'Human (You)' : 
                 selectedWhiteModel ? selectedWhiteModel.split('.').pop() : 'No AI selected'}
              </span></p>
              <p>Black Player: <span className="font-mono bg-white px-1 rounded">
                {gameMode === 'human-vs-ai' && playerColor === 'black' ? 'Human (You)' : 
                 selectedBlackModel ? selectedBlackModel.split('.').pop() : 'No AI selected'}
              </span></p>
              <p>Game State: <span className="font-mono bg-white px-1 rounded">{gameState ? 'EXISTS' : 'NULL'}</span></p>
              
              <div className="mt-2 text-xs">
                <p><strong>Instructions:</strong></p>
                {gameMode === 'setup' && <p>• Please select a game mode first</p>}
                {gameMode === 'ai-vs-ai' && (
                  <p>• Select AI models for both White and Black players</p>
                )}
                {gameMode === 'human-vs-ai' && (
                  <p>• Select an AI model for the {playerColor === 'white' ? 'Black' : 'White'} player</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Game screen
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-gray-800">🏆 LLM Chess Game</h1>
          <button
            onClick={startNewGame}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
          >
            New Game
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Game Board */}
          <div className="lg:col-span-2">
            {gameState && (
              <ChessBoard
                gameState={gameState}
                onMove={handleHumanMove}
                isPlayerTurn={isPlayerTurn()}
                playerColor={playerColor}
              />
            )}
          </div>

          {/* Game Info */}
          <div className="space-y-4">
            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-semibold mb-2">Game Status</h3>
              {gameState && (
                <div className="space-y-2 text-sm">
                  <p>Turn: {gameState.turn === 'w' ? 'White' : 'Black'}</p>
                  <p>Mode: {gameMode === 'human-vs-ai' ? 'Human vs AI' : 'AI vs AI'}</p>
                  {gameMode === 'human-vs-ai' && (
                    <p>You are: {playerColor}</p>
                  )}
                  <p>Difficulty: {difficulty}</p>
                  {lastMove && <p>Last move: {lastMove}</p>}
                  {isThinking && (
                    <p className="text-blue-600 animate-pulse">🤔 AI is thinking...</p>
                  )}
                  
                  {/* Game Over Status */}
                  {gameState.isCheckmate && (
                    <div className="bg-red-100 border border-red-400 rounded p-3 mt-3">
                      <p className="text-red-800 font-bold">🏆 CHECKMATE!</p>
                      {(() => {
                        // The winner is the opposite of whose turn it is (since they can't move)
                        const winner = gameState.turn === 'w' ? 'black' : 'white';
                        if (winner === 'white') {
                          const winnerModel = selectedWhiteModel;
                          const modelName = winnerModel ? winnerModel.split('.').pop() : 'White';
                          return <p className="text-red-700 text-xs mt-1"><strong>{modelName}</strong> (White) wins!</p>;
                        } else {
                          const winnerModel = selectedBlackModel;
                          const modelName = winnerModel ? winnerModel.split('.').pop() : 'Black';
                          return <p className="text-red-700 text-xs mt-1"><strong>{modelName}</strong> (Black) wins!</p>;
                        }
                      })()}
                    </div>
                  )}
                  
                  {gameState.isStalemate && (
                    <div className="bg-yellow-100 border border-yellow-400 rounded p-3 mt-3">
                      <p className="text-yellow-800 font-bold">Stalemate - Draw!</p>
                    </div>
                  )}
                  
                  {gameState.isDraw && (
                    <div className="bg-yellow-100 border border-yellow-400 rounded p-3 mt-3">
                      <p className="text-yellow-800 font-bold">Draw!</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-semibold mb-2">Debug Info</h3>
              {gameState && (
                <div className="space-y-1 text-xs text-gray-600">
                  <p>Game ID: {gameId.slice(0, 8)}...</p>
                  <p>FEN: {gameState.fen.slice(0, 20)}...</p>
                  <p>White Model: {selectedWhiteModel ? selectedWhiteModel.split('.').pop() : 'None'}</p>
                  <p>Black Model: {selectedBlackModel ? selectedBlackModel.split('.').pop() : 'None'}</p>
                  <p>Is Player Turn: {isPlayerTurn() ? 'Yes' : 'No'}</p>
                  <p>Move Count: {gameState.moveHistory.length}</p>
                  <p>Is Thinking: {isThinking ? 'Yes' : 'No'}</p>
                </div>
              )}
              
              {/* Manual AI move trigger for debugging */}
              {gameState && gameMode === 'ai-vs-ai' && (
                <div className="mt-3 pt-3 border-t">
                  <button
                    onClick={() => {
                      const currentPlayer = gameState.turn === 'w' ? 'white' : 'black';
                      const modelId = currentPlayer === 'white' ? selectedWhiteModel : selectedBlackModel;
                      if (modelId) {
                        console.log('🔧 Manual AI move trigger for:', currentPlayer, 'with model:', modelId);
                        makeAIMove(modelId);
                      } else {
                        alert('No model selected for ' + currentPlayer);
                      }
                    }}
                    disabled={isThinking}
                    className="px-3 py-1 bg-orange-500 text-white rounded text-xs hover:bg-orange-600 disabled:opacity-50"
                  >
                    {isThinking ? 'AI Thinking...' : 'Force AI Move'}
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-semibold mb-2">Move History</h3>
              <div className="max-h-48 overflow-y-auto text-sm">
                {gameState?.moveHistory.map((move, index) => (
                  <div key={index} className="flex justify-between">
                    <span>{Math.floor(index / 2) + 1}.</span>
                    <span>{move}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
