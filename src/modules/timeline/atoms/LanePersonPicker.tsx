import { useEffect, useRef, useState } from 'react';
import type { Person } from '@/types/workshop';
import { PersonAvatar } from '@/components/atoms/PersonAvatar';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';

interface LanePersonPickerProps {
  persons: Person[];
  selectedIds: string[];
  onToggle: (personId: string) => void;
}

/**
 * Person toggles in a breakout lane header. On touch devices the avatars stay
 * at their normal size until the user taps them; only then do they grow to
 * touch-target size so a selection can be made. A tap anywhere else shrinks
 * them again. Mouse users toggle directly.
 */
export const LanePersonPicker = ({ persons, selectedIds, onToggle }: LanePersonPickerProps) => {
  const isCoarse = useMediaQuery('(pointer: coarse)');
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isActive = !isCoarse || expanded;

  useEffect(() => {
    if (!expanded) return;
    const collapseOnOutside = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setExpanded(false);
    };
    document.addEventListener('pointerdown', collapseOnOutside, true);
    return () => document.removeEventListener('pointerdown', collapseOnOutside, true);
  }, [expanded]);

  useEffect(() => {
    if (!isCoarse) setExpanded(false);
  }, [isCoarse]);

  return (
    <div
      ref={containerRef}
      className={cn('lane-person-picker flex flex-wrap gap-1', isActive && 'is-expanded')}
      onClickCapture={(e) => {
        if (isActive) return;
        // First tap only enlarges the avatars; it must not toggle a person.
        e.preventDefault();
        e.stopPropagation();
        setExpanded(true);
      }}
    >
      {persons.map((person) => {
        const isSelected = selectedIds.includes(person.id);
        return (
          <PersonAvatar
            key={person.id}
            name={person.name}
            color={person.color}
            size="sm"
            selected={isSelected}
            dimmed={!isSelected}
            onClick={(e) => {
              e.stopPropagation();
              onToggle(person.id);
            }}
          />
        );
      })}
    </div>
  );
};
