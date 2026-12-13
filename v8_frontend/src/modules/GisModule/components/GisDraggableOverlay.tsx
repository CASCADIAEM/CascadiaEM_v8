// -------------------------------------------------------------
// GIS Floating Draggable Overlay Container Component
// -------------------------------------------------------------

import React, { useState, useRef, useEffect } from 'react';

interface GisDraggableOverlayProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export const GisDraggableOverlay: React.FC<GisDraggableOverlayProps> = ({
  children,
  className = '',
  style = {},
}) => {
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const startPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      ['INPUT', 'BUTTON', 'A', 'LABEL', 'SELECT', 'OPTION', 'TEXTAREA'].includes(target.tagName) ||
      target.closest('button') ||
      target.closest('a') ||
      target.closest('input') ||
      target.closest('select') ||
      target.closest('textarea') ||
      target.closest('label')
    ) {
      return;
    }
    setDragging(true);
    startPos.current = { x: e.pageX - offset.x, y: e.pageY - offset.y };
    e.stopPropagation();
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      setOffset({ x: e.pageX - startPos.current.x, y: e.pageY - startPos.current.y });
    };
    const onMouseUp = () => setDragging(false);

    if (dragging) {
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [dragging]);

  return (
    <div
      className={`absolute z-[1000] pointer-events-auto ${className}`}
      style={{
        ...style,
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        cursor: dragging ? 'grabbing' : 'grab',
      }}
      onMouseDown={onMouseDown}
    >
      {children}
    </div>
  );
};
