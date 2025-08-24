// Simple logging utility with configurable levels
export class Logger {
  private static isDebugEnabled(): boolean {
    return process.env.DEBUG_LOGGING === 'true';
  }

  private static isCategoryEnabled(category: string): boolean {
    if (!this.isDebugEnabled()) return false;
    
    switch (category) {
      case 'ai-moves':
        return process.env.DEBUG_AI_MOVES === 'true';
      case 'chess-parsing':
        return process.env.DEBUG_CHESS_PARSING === 'true';
      case 'bedrock-api':
        return process.env.DEBUG_BEDROCK_API === 'true';
      case 'game-state':
        return process.env.DEBUG_GAME_STATE === 'true';
      default:
        return true; // Default debug logs when DEBUG_LOGGING=true
    }
  }

  static debug(message: string, data?: any, category?: string) {
    if (category && !this.isCategoryEnabled(category)) return;
    if (!category && !this.isDebugEnabled()) return;
    
    if (data) {
      console.log(message, data);
    } else {
      console.log(message);
    }
  }

  static info(message: string, data?: any) {
    if (data) {
      console.log(message, data);
    } else {
      console.log(message);
    }
  }

  static warn(message: string, data?: any) {
    if (data) {
      console.warn(message, data);
    } else {
      console.warn(message);
    }
  }

  static error(message: string, data?: any) {
    if (data) {
      console.error(message, data);
    } else {
      console.error(message);
    }
  }

  // Specific category loggers
  static aiMove(message: string, data?: any) {
    this.debug(message, data, 'ai-moves');
  }

  static chessParsing(message: string, data?: any) {
    this.debug(message, data, 'chess-parsing');
  }

  static bedrockApi(message: string, data?: any) {
    this.debug(message, data, 'bedrock-api');
  }

  static gameState(message: string, data?: any) {
    this.debug(message, data, 'game-state');
  }
}