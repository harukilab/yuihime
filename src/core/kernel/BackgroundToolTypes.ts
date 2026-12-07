export interface BackgroundToolCall {
  toolCallId: string;
  toolName: string;
  args: Record<string, any>;
  timeoutMs?: number;
  metaTimeoutMs?: number;
  attempt?: number;
}

export interface BackgroundToolResult {
  toolCallId: string;
  toolName: string;
  success: boolean;
  observation?: any;
  error?: string;
  durationMs: number;
  notFound?: boolean;
  canceled?: boolean;
}

export type PendingToolStatus = 'pending' | 'completed' | 'failed';

export interface PendingToolSet {
  contextId: string;
  toolCalls: BackgroundToolCall[];
  promise: Promise<BackgroundToolResult[]>;
  results?: BackgroundToolResult[];
  status: PendingToolStatus;
  createdAt: number;
  completedAt?: number;
}

/**
 * Type definitions for background tool operations.
 * 
 * @description
 * - All tool calls must have a valid `toolCallId` and `toolName`
 * - `args` must be a record of string keys to any values
 * - Results must include toolCallId and toolName for traceability
 * - `canceled` flag indicates intentional cancellation (not error)
 */
export type PendingToolStatus = 'pending' | 'completed' | 'failed';

export interface PendingToolSet {
  contextId: string;
  toolCalls: BackgroundToolCall[];
  promise: Promise<BackgroundToolResult[]>;
  results?: BackgroundToolResult[];
  status: PendingToolStatus;
  createdAt: number;
  completedAt?: number;
}