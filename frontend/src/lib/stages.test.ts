import { describe, expect, it } from 'vitest';
import { CLOSED_STAGES, OPEN_STAGES, STAGES, isClosed, isOpen, stageName, usualProbability } from './stages';

describe('stages', () => {
  it('come in order', () => {
    expect(STAGES.map(stageName)).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']);
  });

  it('are open or closed', () => {
    expect(OPEN_STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation']);
    expect(CLOSED_STAGES).toEqual(['won', 'lost']);
    expect(isOpen('proposal')).toBe(true);
    expect(isOpen('won')).toBe(false);
    expect(isClosed('lost')).toBe(true);
  });

  it('have their usual probabilities', () => {
    expect(STAGES.map(usualProbability)).toEqual([10, 25, 50, 75, 100, 0]);
  });
});
