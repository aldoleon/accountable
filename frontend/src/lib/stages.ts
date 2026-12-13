/** Stages and statuses: order, names, colors and usual probabilities (spec 1.3 and 2.1). */

export const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: readonly Stage[] = ['new', 'qualified', 'proposal', 'negotiation'];
export const CLOSED_STAGES: readonly Stage[] = ['won', 'lost'];

type StageInfo = {
  name: string;
  /** For dots, bars and chart marks. */
  color: string;
  /** For a filled block with text on it, and that text's color. */
  fill: string;
  onFill: string;
  probability: number;
};

export const STAGE_INFO: Record<Stage, StageInfo> = {
  new: { name: 'New', color: '#06D6A0', fill: '#06D6A0', onFill: '#073B4C', probability: 10 },
  qualified: { name: 'Qualified', color: '#FFC145', fill: '#FFC145', onFill: '#073B4C', probability: 25 },
  proposal: { name: 'Proposal', color: '#F78C6B', fill: '#F78C6B', onFill: '#073B4C', probability: 50 },
  negotiation: { name: 'Negotiation', color: '#118AB2', fill: '#0E789A', onFill: '#FFFFFF', probability: 75 },
  won: { name: 'Won', color: '#073B4C', fill: '#073B4C', onFill: '#FFFFFF', probability: 100 },
  lost: { name: 'Lost', color: '#8FA3AA', fill: '#8FA3AA', onFill: '#073B4C', probability: 0 },
};

export function isOpen(stage: Stage) {
  return OPEN_STAGES.includes(stage);
}

export function isClosed(stage: Stage) {
  return CLOSED_STAGES.includes(stage);
}

export function stageName(stage: Stage) {
  return STAGE_INFO[stage].name;
}

export function usualProbability(stage: Stage) {
  return STAGE_INFO[stage].probability;
}

export const STATUSES = ['lead', 'qualified', 'customer'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_NAMES: Record<Status, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' };

export type ActivityType = 'note' | 'call' | 'email' | 'stage_change';
export const LOGGED_TYPES = ['note', 'call', 'email'] as const;
export type LoggedType = (typeof LOGGED_TYPES)[number];
export const TYPE_NAMES: Record<ActivityType, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  stage_change: 'Stage change',
};
