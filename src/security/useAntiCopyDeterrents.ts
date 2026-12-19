import { useEffect, useRef, useState } from 'react';
import {
  isBlockedCopyShortcut,
  isEditableTarget,
} from './licenseConfig';

/**
 * Modular anti-copy deterrent hook.
 *
 * Deters right-click context menu, copy/cut, drag-to-copy, and common
 * copy/source/save/print/DevTools shortcuts on protected views without
 * interfering with inputs, textareas, selects, contenteditable elements,
 * opt-in `[data-allow-copy]` regions, or 3D gameplay keys.
 */
export function useAntiCopyDeterrents(enabled: boolean): {
  notice: string | null;
} {
  const [notice, setNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('mv-protected-surface');
      setNotice(null);
      return;
    }

    document.documentElement.classList.add('mv-protected-surface');

    const showNotice = (msg: string) => {
      setNotice(msg);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setNotice(null);
        timerRef.current = null;
      }, 2200);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showNotice('Protected content · Right-click is disabled.');
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showNotice('Protected content · Copying is disabled.');
    };

    const onDragStart = (e: DragEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isBlockedCopyShortcut(e, e.target)) {
        e.preventDefault();
        e.stopPropagation();
        showNotice('Protected content · Shortcut is disabled.');
      }
    };

    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.documentElement.classList.remove('mv-protected-surface');
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('copy', onCopyOrCut, true);
      document.removeEventListener('cut', onCopyOrCut, true);
      document.removeEventListener('dragstart', onDragStart, true);
      document.removeEventListener('keydown', onKeyDown, true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled]);

  return { notice };
}
