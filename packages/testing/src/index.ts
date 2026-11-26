export interface Clock {
  now(): number;
  schedule(delayMs: number, action: () => void): void;
}

interface ScheduledAction {
  readonly at: number;
  readonly order: number;
  readonly action: () => void;
}

export class ManualClock implements Clock {
  private current: number;
  private order = 0;
  private readonly queue: ScheduledAction[] = [];

  constructor(startAt = 0) {
    this.current = startAt;
  }

  now(): number {
    return this.current;
  }

  schedule(delayMs: number, action: () => void): void {
    if (!Number.isFinite(delayMs) || delayMs < 0) throw new Error('Invalid delay');
    this.queue.push({ at: this.current + delayMs, order: this.order++, action });
    this.queue.sort((left, right) => left.at - right.at || left.order - right.order);
  }

  advanceBy(milliseconds: number): void {
    const target = this.current + milliseconds;
    if (!Number.isFinite(target) || milliseconds < 0) throw new Error('Invalid clock advance');
    while (this.queue[0]?.at !== undefined && this.queue[0].at <= target) {
      const next = this.queue.shift();
      if (next === undefined) break;
      this.current = next.at;
      next.action();
    }
    this.current = target;
  }

  runAll(): void {
    while (this.queue.length > 0) {
      const nextAt = this.queue[0]?.at;
      if (nextAt === undefined) return;
      this.advanceBy(nextAt - this.current);
    }
  }
}
