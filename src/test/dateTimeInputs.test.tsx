/**
 * Date and time fields on touch devices open the native picker at once.
 *
 * - With a coarse pointer, the header icons, the block time badge and the empty
 *   start time badge carry a native date/time field. It applies a value once
 *   the picker confirms it (`change`), not while the iOS wheel turns (`input`).
 * - A tap on a set header icon clears it; the next tap opens the picker again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { DayControls } from '@/modules/planner/DayControls';
import { ItemStartTime } from '@/modules/timeline/atoms/ItemStartTime';
import { EmptyStartTimeButton } from '@/modules/timeline/atoms/EmptyStartTimeButton';
import { WorkshopDescription } from '@/modules/timeline/WorkshopDescription';
import type { WorkshopMetadata } from '@/types/workshop';

describe('with a coarse pointer', () => {
  const originalMatchMedia = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      matches: query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('lays native date and time fields over the header icons, without a flyout', () => {
    const onUpdate = vi.fn();
    const { container } = render(
      <DayControls
        metadata={{ title: '', date: null, startTime: null, description: '' } as WorkshopMetadata}
        totalDuration={0}
        onUpdate={onUpdate}
      />,
    );
    const date = container.querySelector<HTMLInputElement>('input[type="date"]')!;
    const time = container.querySelector<HTMLInputElement>('input[type="time"]')!;
    expect(date).not.toBeNull();
    expect(time).not.toBeNull();
    expect(date.className).toContain('opacity-0');
    expect(date.className).toContain('absolute');

    // Turning the iOS wheel (`input`) does not apply yet; the picker's confirming `change` does, without a blur.
    fireEvent.input(time, { target: { value: '08:30' } });
    expect(onUpdate).not.toHaveBeenCalled();
    fireEvent.change(time, { target: { value: '08:30' } });
    expect(onUpdate).toHaveBeenCalledWith({ startTime: '08:30' });

    fireEvent.change(date, { target: { value: '2026-12-01' } });
    expect(onUpdate).toHaveBeenCalledWith({ date: '2026-12-01' });
  });

  it('clears a set date or start time from the picker', () => {
    const onUpdate = vi.fn();
    const { container } = render(
      <DayControls
        metadata={{ title: '', date: '2026-12-01', startTime: '09:00', description: '' } as WorkshopMetadata}
        totalDuration={0}
        onUpdate={onUpdate}
      />,
    );
    const date = container.querySelector<HTMLInputElement>('input[type="date"]')!;
    const time = container.querySelector<HTMLInputElement>('input[type="time"]')!;
    expect(time.value).toBe('09:00');
    // iOS "Reset" returns to the value attribute: it must stay empty.
    expect(time.getAttribute('value')).toBe('');
    expect(date.getAttribute('value')).toBe('');

    // A clear button that fires an event applies at once.
    fireEvent.change(time, { target: { value: '' } });
    expect(onUpdate).toHaveBeenCalledWith({ startTime: null });

    // One that fires none still applies when the field is left.
    date.value = '';
    fireEvent.blur(date);
    expect(onUpdate).toHaveBeenCalledWith({ date: null });
  });

  it('clears a set header value on the next tap; the tap after that opens the picker again', () => {
    const onUpdate = vi.fn();
    const metadata = { title: '', date: '2026-12-01', startTime: null, description: '' } as WorkshopMetadata;
    const { container, rerender } = render(<DayControls metadata={metadata} totalDuration={0} onUpdate={onUpdate} />);
    const clears = () => container.querySelectorAll<HTMLButtonElement>('[data-picker-clear]');

    // Only the date is set: its icon clears, the empty clock icon still opens the picker.
    expect(clears()).toHaveLength(1);
    expect(clears()[0].parentElement?.querySelector('input[type="date"]')).not.toBeNull();
    fireEvent.click(clears()[0]);
    expect(onUpdate).toHaveBeenCalledWith({ date: null });

    rerender(<DayControls metadata={{ ...metadata, date: null }} totalDuration={0} onUpdate={onUpdate} />);
    expect(clears()).toHaveLength(0);
  });

  it('keeps the picker reachable while picking, and clears on the tap after a confirmed value', () => {
    const onUpdate = vi.fn();
    const metadata = { title: '', date: null, startTime: '09:00', description: '' } as WorkshopMetadata;
    const { container } = render(<DayControls metadata={metadata} totalDuration={0} onUpdate={onUpdate} />);
    const time = container.querySelector<HTMLInputElement>('input[type="time"]')!;
    const clear = () => container.querySelector('[data-picker-clear]');

    // A picker opened some other way (keyboard, assistive tech) is not covered by the clearing tap.
    fireEvent.focus(time);
    expect(clear()).toBeNull();
    fireEvent.change(time, { target: { value: '10:00' } });
    expect(onUpdate).toHaveBeenCalledWith({ startTime: '10:00' });
    expect(clear()).not.toBeNull();
  });

  it('opens the time picker from the block time badge and applies the confirmed time', () => {
    const onChange = vi.fn();
    const { container } = render(
      <ItemStartTime
        time="09:00"
        isFixed={false}
        onUnlock={vi.fn()}
        onChange={onChange}
        className=""
        unlockButtonClassName=""
        lockIconClassName=""
        timeButtonClassName="time-badge"
      />,
    );
    const input = container.querySelector<HTMLInputElement>('input[type="time"]')!;
    expect(input.value).toBe('09:00');

    fireEvent.input(input, { target: { value: '09:45' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '09:45' } });
    expect(onChange).toHaveBeenCalledWith('09:45');
  });

  it('sets the start time straight from the empty badge', () => {
    const onPick = vi.fn();
    const onClick = vi.fn();
    const { container } = render(<EmptyStartTimeButton onPick={onPick} onClick={onClick} />);
    const input = container.querySelector<HTMLInputElement>('input[type="time"]')!;

    fireEvent.change(input, { target: { value: '13:00' } });

    expect(onPick).toHaveBeenCalledWith('13:00');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps the empty start time badge while its picker is open, so the first applied time does not close it', () => {
    const Harness = () => {
      const [startTime, setStartTime] = useState<string | null>(null);
      return <WorkshopDescription description="" startTime={startTime} onStartTimePick={setStartTime} />;
    };
    const { container } = render(<Harness />);
    const badge = () => container.querySelector('[data-empty-start-time]');
    const input = container.querySelector<HTMLInputElement>('input[type="time"]')!;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '10:00' } });
    expect(badge()).not.toBeNull();

    fireEvent.blur(input);
    expect(badge()).toBeNull();
  });
});
