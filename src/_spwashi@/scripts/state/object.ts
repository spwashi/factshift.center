export interface LoopObject {
  interval: number
  quantity: number
}

export function resolveObject(interval: number): LoopObject {
  return {
    interval,
    quantity: 13,
  }
}
