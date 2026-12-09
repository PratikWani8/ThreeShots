import mongoose, { Schema, Document, Types } from 'mongoose';

export const BUDGET_CATEGORIES = [
  'Venue',
  'Catering',
  'Decoration',
  'Sound and lighting',
  'Photography',
  'Marketing',
  'Transportation',
  'Staff',
  'Equipment',
  'Miscellaneous',
  'Emergency reserve',
] as const;

export type BudgetCategoryName = (typeof BUDGET_CATEGORIES)[number];
export type PriceSource = 'user_provided' | 'verified_external' | 'ai_estimate';

export interface IBudgetCategoryItem {
  category: BudgetCategoryName;
  allocated: number;
  estimated: number;
  actual: number;
  priceSource: PriceSource;
  flexible: boolean;
  notes?: string;
}

export interface IExpenseItem {
  id: string;
  category: BudgetCategoryName;
  title: string;
  amount: number;
  priceSource: PriceSource;
  date: Date;
  notes?: string;
}

export interface IPendingOptimization {
  overspendingCategories: string[];
  overspendAmount: number;
  proposedAllocations: Array<{
    category: BudgetCategoryName;
    currentAllocated: number;
    proposedAllocated: number;
    rationale: string;
  }>;
  summary: string;
  createdAt: Date;
}

export interface IBudget extends Document {
  eventId: Types.ObjectId;
  currency: string;
  totalBudget: number;
  allocatedBudget: number;
  estimatedExpenses: number;
  actualExpenses: number;
  emergencyReserve: number;
  categories: IBudgetCategoryItem[];
  expenses: IExpenseItem[];
  costOptimizations: string[];
  pendingOptimization?: IPendingOptimization | null;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<IBudgetCategoryItem>(
  {
    category: { type: String, enum: BUDGET_CATEGORIES, required: true },
    allocated: { type: Number, required: true, min: 0, default: 0 },
    estimated: { type: Number, required: true, min: 0, default: 0 },
    actual: { type: Number, required: true, min: 0, default: 0 },
    priceSource: {
      type: String,
      enum: ['user_provided', 'verified_external', 'ai_estimate'],
      default: 'ai_estimate',
    },
    flexible: { type: Boolean, default: true },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const expenseSchema = new Schema<IExpenseItem>(
  {
    id: { type: String, required: true },
    category: { type: String, enum: BUDGET_CATEGORIES, required: true },
    title: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    priceSource: {
      type: String,
      enum: ['user_provided', 'verified_external', 'ai_estimate'],
      default: 'user_provided',
    },
    date: { type: Date, default: Date.now },
    notes: { type: String },
  },
  { _id: false }
);

const budgetSchema = new Schema<IBudget>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      unique: true,
      index: true,
    },
    currency: { type: String, default: 'INR' },
    totalBudget: { type: Number, required: true, min: 0 },
    allocatedBudget: { type: Number, default: 0, min: 0 },
    estimatedExpenses: { type: Number, default: 0, min: 0 },
    actualExpenses: { type: Number, default: 0, min: 0 },
    emergencyReserve: { type: Number, default: 0, min: 0 },
    categories: { type: [categorySchema], default: [] },
    expenses: { type: [expenseSchema], default: [] },
    costOptimizations: { type: [String], default: [] },
    pendingOptimization: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

export const Budget = mongoose.model<IBudget>('Budget', budgetSchema);
