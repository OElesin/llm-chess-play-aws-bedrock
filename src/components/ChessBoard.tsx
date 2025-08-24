import React, { useState, useCallback } from 'react';
import { Chess } from 'chess.js';

interface ChessBoardProps {
  gameState: any;
  onMove: (move: string) => void;
  isPlayerTurn: boolean;
  playerColor: 'white' | 'black';
}

const pieceSymbols = {
  'wp': '♙', 'wr': '♖', 'wn': '♘', 'wb': '♗', 'wq': '♕', 'wk': '♔',
  'bp': '♟', 'br': '♜', 'bn': '♞', 'bb': '♝', 'bq': '♛', 'bk': '♚'
};

export default function ChessBoard({ 
  gameState, 
  onMove, 
  isPlayerTurn, 
  playerColor 
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);

  const chess = new Chess(gameState.fen);
  const board = chess.board();
  
  // Debug logging for chess board rendering (only when debug enabled)
  if (process.env.DEBUG_LOGGING === 'true') {
    console.log('🏁 ChessBoard render:', {
      fen: gameState.fen,
      boardLength: board.length,
      firstRow: board[0]?.map(p => p ? `${p.color}${p.type}` : 'empty')
    });
  }

  const handleSquareClick = useCallback((square: string, piece: any) => {
    if (!isPlayerTurn) return;

    if (selectedSquare) {
      // Try to make a move
      try {
        const moveAttempt = chess.move({
          from: selectedSquare,
          to: square,
          promotion: 'q' // Always promote to queen for simplicity
        });
        
        if (moveAttempt) {
          onMove(moveAttempt.san);
          setSelectedSquare(null);
          setLegalMoves([]);
          return;
        }
      } catch (error) {
        // Move failed, continue to selection logic
      }
      
      // If move failed and clicked on own piece, select it
      if (piece && piece.color === playerColor[0]) {
        setSelectedSquare(square);
        const moves = chess.moves({ square, verbose: true });
        setLegalMoves(moves.map(m => m.to));
      } else {
        setSelectedSquare(null);
        setLegalMoves([]);
      }
    } else {
      // Select piece if it's the player's piece
      if (piece && piece.color === playerColor[0]) {
        setSelectedSquare(square);
        const moves = chess.moves({ square, verbose: true });
        setLegalMoves(moves.map(m => m.to));
      }
    }
  }, [selectedSquare, isPlayerTurn, onMove, chess, playerColor]);

  const renderSquare = (square: string, piece: any, row: number, col: number) => {
    const isDark = (row + col) % 2 === 1;
    const isSelected = selectedSquare === square;
    const isLegalMove = legalMoves.includes(square);
    
    return (
      <div
        key={square}
        className={`chess-square ${
          isDark ? 'bg-chess-dark' : 'bg-chess-light'
        } ${isSelected ? 'selected-square' : ''}`}
        onClick={() => handleSquareClick(square, piece)}
      >
        {piece && (
          <span className="chess-piece">
            {pieceSymbols[`${piece.color}${piece.type}` as keyof typeof pieceSymbols]}
          </span>
        )}
        {isLegalMove && (
          <div className="legal-move-indicator"></div>
        )}
      </div>
    );
  };

  return (
    <div className="chess-board-container">
      <div className="chess-board grid grid-cols-8 border-4 border-amber-800 rounded-lg shadow-2xl">
        {board.map((row, rowIndex) =>
          row.map((piece, colIndex) => {
            const square = `${String.fromCharCode(97 + colIndex)}${8 - rowIndex}`;
            return renderSquare(square, piece, rowIndex, colIndex);
          })
        )}
      </div>
      
      {/* Game status */}
      <div className="mt-4 text-center">
        {gameState.isCheck && <p className="text-red-600 font-bold">Check!</p>}
        {gameState.isCheckmate && <p className="text-red-600 font-bold">Checkmate!</p>}
        {gameState.isStalemate && <p className="text-yellow-600 font-bold">Stalemate!</p>}
        {gameState.isDraw && <p className="text-yellow-600 font-bold">Draw!</p>}
      </div>
      
      {/* Captured pieces */}
      <div className="captured-pieces mt-4">
        <div className="flex justify-between">
          <div className="captured-white">
            <h4 className="text-sm font-semibold mb-2">Captured by Black</h4>
            <div className="flex flex-wrap gap-1">
              {gameState.capturedPieces?.white?.map((piece: string, i: number) => (
                <span key={i} className="text-xl">{pieceSymbols[`w${piece}` as keyof typeof pieceSymbols]}</span>
              ))}
            </div>
          </div>
          <div className="captured-black">
            <h4 className="text-sm font-semibold mb-2">Captured by White</h4>
            <div className="flex flex-wrap gap-1">
              {gameState.capturedPieces?.black?.map((piece: string, i: number) => (
                <span key={i} className="text-xl">{pieceSymbols[`b${piece}` as keyof typeof pieceSymbols]}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
