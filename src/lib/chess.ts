import { Chess } from 'chess.js';
import { Logger } from './logger';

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

  makeMove(move: string): boolean {
    Logger.chessParsing('🎯 Attempting to make move:', move);
    Logger.gameState('Current position:', this.game.fen());
    Logger.chessParsing('Legal moves:', this.game.moves());
    
    try {
      // First try the move as-is
      let moveResult = this.game.move(move);
      
      if (!moveResult) {
        Logger.chessParsing('❌ Move failed, trying alternative formats...');
        
        // Try different move formats
        const alternatives = this.generateMoveAlternatives(move);
        Logger.chessParsing('🔄 Trying alternatives:', alternatives);
        
        for (const altMove of alternatives) {
          try {
            Logger.chessParsing('🎯 Trying alternative:', altMove);
            moveResult = this.game.move(altMove);
            if (moveResult) {
              Logger.chessParsing('✅ Alternative move succeeded:', altMove);
              break;
            }
          } catch (e) {
            Logger.chessParsing('❌ Alternative failed:', altMove);
            continue;
          }
        }
      }
      
      if (!moveResult) {
        Logger.warn('❌ All move attempts failed for:', move);
        return false;
      }

      this.moveCount++;
      Logger.info('✅ Move successful:', moveResult.san);
      return true;
    } catch (error) {
      Logger.error('💥 Move error:', error);
      return false;
    }
  }

  private generateMoveAlternatives(move: string): string[] {
    const alternatives: string[] = [];
    Logger.chessParsing('🔄 Generating alternatives for move:', move);
    
    // Handle moves like "r6xh7" or "R6xh7"
    if (/^[RNBQKrnbqk][1-8]x[a-h][1-8]$/i.test(move)) {
      const piece = move[0].toUpperCase();
      const fromRank = move[1];
      const target = move.slice(3); // "h7"
      
      Logger.chessParsing('🎯 Parsing rank-disambiguated capture:', { piece, fromRank, target });
      
      // Try with rank disambiguation
      alternatives.push(`${piece}${fromRank}x${target}`);
      alternatives.push(`${piece}${fromRank}${target}`);
      
      // Try without disambiguation
      alternatives.push(`${piece}x${target}`);
      alternatives.push(`${piece}${target}`);
      
      Logger.chessParsing('📋 Rank-disambiguated alternatives:', alternatives);
    }
    
    // Handle moves like "rxh7" or "Rxh7"
    if (/^[RNBQKrnbqk]x[a-h][1-8]$/i.test(move)) {
      const piece = move[0].toUpperCase();
      const target = move.slice(2);
      
      alternatives.push(`${piece}x${target}`);
      alternatives.push(`${piece}${target}`);
    }
    
    // Handle moves like "Rh7" or "rh7"
    if (/^[RNBQKrnbqk][a-h][1-8]$/i.test(move)) {
      const piece = move[0].toUpperCase();
      const target = move.slice(1);
      
      alternatives.push(`${piece}${target}`);
    }
    
    // If it's a simple square notation like "c6", try it as different piece moves
    if (/^[a-h][1-8]$/.test(move)) {
      const square = move;
      
      // Try as pawn move from different starting positions
      const file = square[0];
      const rank = parseInt(square[1]);
      
      // Try pawn moves from one or two squares back
      if (rank > 2) alternatives.push(`${file}${rank - 1}-${square}`);
      if (rank > 3) alternatives.push(`${file}${rank - 2}-${square}`);
      
      // Try piece moves to this square
      ['N', 'B', 'R', 'Q', 'K'].forEach(piece => {
        alternatives.push(`${piece}${square}`);
      });
    }
    
    // Handle file-disambiguated moves like "Rae1"
    if (/^[NBRQK][a-h][a-h][1-8]$/.test(move)) {
      const piece = move[0];
      const fromFile = move[1];
      const target = move.slice(2);
      
      alternatives.push(`${piece}${fromFile}${target}`);
      alternatives.push(`${piece}${target}`);
    }
    
    // Handle rank-disambiguated moves like "R1e1"
    if (/^[NBRQK][1-8][a-h][1-8]$/.test(move)) {
      const piece = move[0];
      const fromRank = move[1];
      const target = move.slice(2);
      
      alternatives.push(`${piece}${fromRank}${target}`);
      alternatives.push(`${piece}${target}`);
    }
    
    // Try converting to different formats
    const originalMove = move.toUpperCase();
    if (originalMove !== move) {
      alternatives.push(originalMove);
    }
    
    const lowerMove = move.toLowerCase();
    if (lowerMove !== move) {
      alternatives.push(lowerMove);
    }
    
    Logger.chessParsing('📋 All generated alternatives:', alternatives);
    return alternatives;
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

  getBoard() {
    return this.game.board();
  }

  reset() {
    this.game.reset();
    this.moveCount = 0;
  }
}
