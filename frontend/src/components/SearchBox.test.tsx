import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEARCH_DELAY_MS, SearchBox } from './SearchBox';

describe('SearchBox', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('jumps to the search box on /', () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <SearchBox value="" onChange={() => {}} placeholder="Search contacts" />
      </>,
    );
    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: '/' });
    expect(screen.getByRole('searchbox', { name: 'Search contacts' })).toHaveFocus();
  });

  it("doesn't take / away from another field", () => {
    render(
      <>
        <input aria-label="Notes" />
        <SearchBox value="" onChange={() => {}} placeholder="Search contacts" />
      </>,
    );
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    notes.focus();
    fireEvent.keyDown(notes, { key: '/' });
    expect(notes).toHaveFocus();
  });

  it('waits until typing stops', () => {
    const onChange = vi.fn();
    render(<SearchBox value="" onChange={onChange} placeholder="Search contacts" />);
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'ma' } });
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS - 50));
    fireEvent.change(box, { target: { value: 'mar' } });
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS - 50));
    fireEvent.change(box, { target: { value: 'mari' } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('mari');
  });

  it('clears straight away with Esc', () => {
    const onChange = vi.fn();
    render(<SearchBox value="maria" onChange={onChange} placeholder="Search contacts" />);
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    expect(onChange).toHaveBeenCalledWith('');
  });
});
