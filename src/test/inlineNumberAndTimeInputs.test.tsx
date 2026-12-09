/**
 * Inline number and time fields of the timeline.
 *
 * - NumberInput may be empty while typing; leaving it always settles on a number.
 * - A locked group/breakout duration or fixed start time left empty is unlocked.
 * - ItemStartTime turns into a field on click and applies a changed time on Enter.
 * - DurationTextInput reads a typed duration ("1h30", "1:30", "90", ...) and shows it as "1h 30"
 *   at rest and as "1h30" while focused.
 * - parseClockInput reads the usual ways of typing a clock time.
 * - DayControls focuses the target duration field when a click on the total locks it.
 */
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NumberInput } from '@/components/atoms/NumberInput';
import { DurationTextInput } from '@/components/atoms/DurationTextInput';
import { ItemStartTime } from '@/modules/timeline/atoms/ItemStartTime';
import { ContainerDurationInput } from '@/modules/timeline/atoms/ContainerDurationInput';
import { DayControls } from '@/modules/planner/DayControls';
import { parseClockInput } from '@/lib/clock-time';
import type { WorkshopItem, WorkshopMetadata } from '@/types/workshop';
import { formatDurationInput, parseDurationInput } from '@/lib/duration-input';

const ControlledNumber = ({ initial, onValueChange, min, max }: {
  initial: number;
  onValueChange: (n: number) => void;
  min?: number;
  max?: number;
}) => {
  const [value, setValue] = useState(initial);
  return (
    <NumberInput
      aria-label="n"
      value={value}
      min={min}
      max={max}
      onValueChange={(n) => {
        setValue(n);
        onValueChange(n);
      }}
    />
  );
};

describe('NumberInput', () => {
  it('stays empty while editing and keeps the previous value when left empty', () => {
    const onValueChange = vi.fn();
    render(<ControlledNumber initial={15} onValueChange={onValueChange} min={0} />);
    const input = screen.getByLabelText<HTMLInputElement>('n');

    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    expect(onValueChange).not.toHaveBeenCalled();

    fireEvent.blur(input);
    expect(input.value).toBe('15');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('applies a newly typed number as it is typed', () => {
    const onValueChange = vi.fn();
    render(<ControlledNumber initial={15} onValueChange={onValueChange} min={0} />);
    const input = screen.getByLabelText<HTMLInputElement>('n');

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: '4' } });
    fireEvent.change(input, { target: { value: '45' } });
    expect(onValueChange).toHaveBeenLastCalledWith(45);
    expect(input.value).toBe('45');
  });

  it('clamps an out-of-range entry when leaving the field', () => {
    const onValueChange = vi.fn();
    render(<ControlledNumber initial={2} onValueChange={onValueChange} min={1} max={10} />);
    const input = screen.getByLabelText<HTMLInputElement>('n');

    fireEvent.change(input, { target: { value: '25' } });
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onValueChange).toHaveBeenLastCalledWith(10);
    expect(input.value).toBe('10');
  });

  it('leaves the field on Enter', () => {
    render(<ControlledNumber initial={5} onValueChange={vi.fn()} />);
    const input = screen.getByLabelText<HTMLInputElement>('n');
    input.focus();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(document.activeElement).not.toBe(input);
  });
});

describe('DurationTextInput', () => {
  const ControlledDuration = ({ initial, onValueChange }: { initial: number; onValueChange: (n: number) => void }) => {
    const [value, setValue] = useState(initial);
    return (
      <DurationTextInput
        aria-label="duration"
        value={value}
        onValueChange={(n) => {
          setValue(n);
          onValueChange(n);
        }}
      />
    );
  };
  const setup = (initial: number) => {
    const onValueChange = vi.fn();
    render(<ControlledDuration initial={initial} onValueChange={onValueChange} />);
    return { onValueChange, input: screen.getByLabelText<HTMLInputElement>('duration') };
  };

  it('shows the duration as hours and minutes, with a space only while at rest', () => {
    const { input } = setup(150);
    expect(input.value).toBe('2h 30');
    act(() => input.focus());
    expect(input.value).toBe('2h30');
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4]);
    fireEvent.blur(input);
    expect(input.value).toBe('2h 30');
  });

  it('applies a typed duration on Enter and rewrites it as 1h 30', () => {
    const { onValueChange, input } = setup(45);
    input.focus();
    fireEvent.change(input, { target: { value: '90' } });
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith(90);
    expect(input.value).toBe('1h 30');
    expect(document.activeElement).not.toBe(input);
  });

  it('marks an unreadable entry and keeps the previous value when left', () => {
    const { onValueChange, input } = setup(45);
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(input);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input.value).toBe('0h 45');
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('keeps the previous value on Escape or when left empty', () => {
    const { onValueChange, input } = setup(45);
    input.focus();
    fireEvent.change(input, { target: { value: '2h' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.value).toBe('0h 45');
    input.focus();
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(input.value).toBe('0h 45');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('parseDurationInput', () => {
  it.each([
    ['90', 90],
    ['0', 0],
    ['1:30', 90],
    ['1:05', 65],
    ['1.30', 90],
    ['1,30', 90],
    ['1.5', 90],
    ['1,5', 90],
    ['0.45', 45],
    ['1h30', 90],
    ['1h', 60],
    ['1 h 30 min', 90],
    ['1H30M', 90],
    ['2h05', 125],
    ['0h15min', 15],
    ['2h00min', 120],
    ['1,5h', 90],
    ['45m', 45],
    ['45 min', 45],
    ['90min', 90],
    ['1 Std. 30 Min.', 90],
    ['2 Stunden', 120],
    ['1 hr 30 mins', 90],
    [' 1h30 ', 90],
  ])('reads %j as %i minutes', (input, expected) => {
    expect(parseDurationInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '1:60', '1.75', '1h60', 'h', '1h30x', '-30', '1:30:00'])('rejects %j', (input) => {
    expect(parseDurationInput(input)).toBeNull();
  });

  it.each([
    [0, '0h00'],
    [15, '0h15'],
    [60, '1h00'],
    [90, '1h30'],
    [125, '2h05'],
  ])('formats %i minutes as %s', (minutes, expected) => {
    expect(formatDurationInput(minutes)).toBe(expected);
  });

  it('adds a space after the h when spaced', () => {
    expect(formatDurationInput(90, { spaced: true })).toBe('1h 30');
  });

  it('reads back everything it formats', () => {
    for (const minutes of [0, 5, 45, 60, 90, 125, 600]) {
      expect(parseDurationInput(formatDurationInput(minutes))).toBe(minutes);
      expect(parseDurationInput(formatDurationInput(minutes, { spaced: true }))).toBe(minutes);
    }
  });
});

describe('ItemStartTime', () => {
  const renderTime = (onChange = vi.fn(), { isFixed = false, onUnlock = vi.fn() } = {}) => {
    render(
      <ItemStartTime
        time="09:00"
        isFixed={isFixed}
        onUnlock={onUnlock}
        onChange={onChange}
        className=""
        unlockButtonClassName=""
        lockIconClassName=""
        timeButtonClassName="time-badge"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '09:00' }));
    return { onChange, input: screen.getByRole<HTMLInputElement>('textbox') };
  };

  it('edits the time in place and applies it on Enter', () => {
    const { onChange, input } = renderTime();
    fireEvent.change(input, { target: { value: '930' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('09:30');
    expect(screen.getByRole('button', { name: '09:00' })).toBeTruthy();
  });

  it('keeps the old time on Escape, an unchanged or an invalid entry', () => {
    const { onChange, input } = renderTime();
    fireEvent.change(input, { target: { value: '10:15' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '09:00' }));
    fireEvent.blur(screen.getByRole('textbox'));
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '09:00' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '25:00' } });
    fireEvent.blur(screen.getByRole('textbox'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('releases a fixed time left empty', () => {
    const onUnlock = vi.fn();
    const { onChange, input } = renderTime(vi.fn(), { isFixed: true, onUnlock });
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps a computed (unfixed) time left empty', () => {
    const onUnlock = vi.fn();
    const { onChange, input } = renderTime(vi.fn(), { isFixed: false, onUnlock });
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onUnlock).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('ContainerDurationInput', () => {
  const group = (durationLocked: boolean) =>
    ({ id: 'g', type: 'group', blockTypeId: null, title: '', duration: 45, durationLocked, children: [] }) as unknown as WorkshopItem;

  it('unlocks a locked duration left empty, so it follows its contents again', () => {
    const onUpdate = vi.fn();
    render(<ContainerDurationInput item={group(true)} onUpdate={onUpdate} className="" />);
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onUpdate).toHaveBeenCalledWith({ durationLocked: false });
    expect(onUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ duration: expect.anything() }));
  });

  it('still applies a typed duration to a locked group', () => {
    const onUpdate = vi.fn();
    render(<ContainerDurationInput item={group(true)} onUpdate={onUpdate} className="" />);
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(input, { target: { value: '60' } });
    fireEvent.blur(input);
    expect(onUpdate).toHaveBeenCalledWith({ duration: 60 });
    expect(onUpdate).not.toHaveBeenCalledWith({ durationLocked: false });
  });
});

describe('parseClockInput', () => {
  it.each([
    ['9:30', '09:30'],
    ['09:30', '09:30'],
    ['9.30', '09:30'],
    ['9,30', '09:30'],
    ['930', '09:30'],
    ['0930', '09:30'],
    ['9', '09:00'],
    ['14', '14:00'],
    [' 23:59 ', '23:59'],
  ])('reads %j as %s', (input, expected) => {
    expect(parseClockInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '24:00', '9:60', '12345', '-1'])('rejects %j', (input) => {
    expect(parseClockInput(input)).toBeNull();
  });
});

describe('DayControls target duration', () => {
  const Controls = ({ locked }: { locked: boolean }) => {
    const [metadata, setMetadata] = useState({
      durationLocked: locked,
      targetDuration: 90,
    } as WorkshopMetadata);
    return (
      <DayControls
        metadata={metadata}
        totalDuration={75}
        onUpdate={(updates) => setMetadata((m) => ({ ...m, ...updates }))}
      />
    );
  };

  it('focuses the field when a click on the total locks it', () => {
    render(<Controls locked={false} />);
    fireEvent.click(screen.getByTitle('planner.lockDuration'));
    const input = screen.getByLabelText<HTMLInputElement>('planner.targetDuration');
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('1h15');
  });

  it('leaves the focus alone when the plan is locked already', () => {
    render(<Controls locked />);
    expect(document.activeElement).not.toBe(screen.getByLabelText('planner.targetDuration'));
  });
});
