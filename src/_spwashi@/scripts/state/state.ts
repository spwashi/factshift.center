export interface GameState {
  previousValue: unknown
  counterVariable: number
  [key: string]: unknown
}

export function gameState(...ingredients: Partial<GameState>[]): GameState {
  return {
    previousValue:   null,
    counterVariable: 0,
    ...ingredients.reduce((acc, ingredient) => ({...acc, ...ingredient}), {})
  }
}
