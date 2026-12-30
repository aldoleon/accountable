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

/** Colors are tokens from index.css, so they follow light and dark mode. */
const ON_BRIGHT = 'var(--color-on-bright)';
const WHITE = 'var(--color-white)';

export const STAGE_INFO: Record<Stage, StageInfo> = {
  new: {
    name: 'New',
    color: 'var(--color-stage-new)',
    fill: 'var(--color-stage-new)',
    onFill: ON_BRIGHT,
    probability: 10,
  },
  qualified: {
    name: 'Qualified',
    color: 'var(--color-stage-qualified)',
    fill: 'var(--color-stage-qualified)',
    onFill: ON_BRIGHT,
    probability: 25,
  },
  proposal: {
    name: 'Proposal',
    color: 'var(--color-stage-proposal)',
    fill: 'var(--color-stage-proposal)',
    onFill: ON_BRIGHT,
    probability: 50,
  },
  negotiation: {
    name: 'Negotiation',
    color: 'var(--color-stage-negotiation)',
    fill: 'var(--color-cerulean-fill)',
    onFill: WHITE,
    probability: 75,
  },
  won: {
    name: 'Won',
    color: 'var(--color-stage-won)',
    fill: 'var(--color-stage-won)',
    onFill: WHITE,
    probability: 100,
  },
  lost: {
    name: 'Lost',
    color: 'var(--color-stage-lost)',
    fill: 'var(--color-stage-lost)',
    onFill: ON_BRIGHT,
    probability: 0,
  },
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
