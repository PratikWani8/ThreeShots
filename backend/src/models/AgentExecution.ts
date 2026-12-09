import mongoose, { Schema, Document, Types } from 'mongoose';

export type AgentType = 'mastermind' | 'workhorse' | 'devils_advocate';
export type AgentExecutionStatus =
  | 'idle'
  | 'thinking'
  | 'executing'
  | 'reviewing'
  | 'waiting'
  | 'completed'
  | 'failed';

export interface IAgentExecution extends Document {
  eventId: Types.ObjectId;
  runId: string;
  agentType: AgentType;
  input: unknown;
  output?: unknown;
  status: AgentExecutionStatus;
  durationMs: number;
  validationFindings?: unknown;
  retryCount: number;
  cycleNumber: number;
  parentExecutionId?: Types.ObjectId | null;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const agentExecutionSchema = new Schema<IAgentExecution>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    runId: { type: String, required: true, index: true },
    agentType: {
      type: String,
      enum: ['mastermind', 'workhorse', 'devils_advocate'],
      required: true,
      index: true,
    },
    input: { type: Schema.Types.Mixed, required: true },
    output: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: ['idle', 'thinking', 'executing', 'reviewing', 'waiting', 'completed', 'failed'],
      default: 'idle',
      index: true,
    },
    durationMs: { type: Number, default: 0 },
    validationFindings: { type: Schema.Types.Mixed },
    retryCount: { type: Number, default: 0 },
    cycleNumber: { type: Number, default: 1 },
    parentExecutionId: { type: Schema.Types.ObjectId, ref: 'AgentExecution', default: null },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

agentExecutionSchema.index({ eventId: 1, createdAt: -1 });
agentExecutionSchema.index({ eventId: 1, agentType: 1, createdAt: -1 });

export const AgentExecution = mongoose.model<IAgentExecution>('AgentExecution', agentExecutionSchema);
