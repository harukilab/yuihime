export class GlobalOutputDeduplicator {
  private static instance: GlobalOutputDeduplicator;
  private recentOutputs: Map<string, number> = new Map();
  private readonly windowMs: number = 300000;

  private constructor() {}

  public static getInstance(): GlobalOutputDeduplicator {
    if (!GlobalOutputDeduplicator.instance) {
      GlobalOutputDeduplicator.instance = new GlobalOutputDeduplicator();
    }
    return GlobalOutputDeduplicator.instance;
  }

  private normalize(str: string): string {
    return (str || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private hash(str: string): string {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h).toString(36);
  }

  private makeKey(content: string, contextKey: string): string | null {
    const normalized = this.normalize(content);
    if (!normalized || !contextKey) return null;
    return `${contextKey}:${this.hash(normalized)}`;
  }

  public isDuplicate(content: string, contextKey: string): boolean {
    const key = this.makeKey(content, contextKey);
    if (!key) return false;
    const now = Date.now();
    this.cleanup(now);
    return this.recentOutputs.has(key);
  }

  public markSent(content: string, contextKey: string): void {
    const key = this.makeKey(content, contextKey);
    if (!key) return;
    this.recentOutputs.set(key, Date.now());
  }

  private cleanup(now: number): void {
    for (const [key, ts] of this.recentOutputs) {
      if (now - ts > this.windowMs) {
        this.recentOutputs.delete(key);
      }
    }
  }
}
