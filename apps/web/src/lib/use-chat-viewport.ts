'use client';

import { useLayoutEffect, useRef, type PointerEvent, type UIEvent } from 'react';

export function useChatViewport(enabled: boolean) {
  const threadPanelRef = useRef<HTMLElement | null>(null);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const followLatestRef = useRef(true);

  function trackMessageScroll(event: UIEvent<HTMLDivElement>) {
    const list = event.currentTarget;
    followLatestRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 32;
  }

  function keepComposerFocus(event: PointerEvent<HTMLButtonElement>) {
    // Keep the active input focused while the tap submits the form.
    if (event.pointerType === 'touch' && document.activeElement === composerInputRef.current) {
      event.preventDefault();
    }
  }

  useLayoutEffect(() => {
    const panel = threadPanelRef.current;
    const list = messageListRef.current;
    if (!enabled || !panel || !list) return;

    followLatestRef.current = true;
    document.body.dataset.fullscreenChat = 'true';
    const viewport = window.visualViewport;
    const mobile = window.matchMedia('(max-width: 767px)');
    let viewportWidth = viewport?.width;
    let fullViewportHeight = viewport?.height ?? 0;

    const syncViewport = () => {
      if (!viewport) return;
      if (viewport.scale !== 1) {
        panel.style.removeProperty('--chat-viewport-height');
        panel.style.removeProperty('--chat-viewport-top');
        panel.removeAttribute('data-keyboard-open');
        return;
      }

      if (viewport.width !== viewportWidth) {
        viewportWidth = viewport.width;
        fullViewportHeight = viewport.height;
      }
      fullViewportHeight = Math.max(fullViewportHeight, viewport.height);

      // Chrome can shrink both viewports, so also compare with the height before the keyboard opened.
      const keyboardOpen = Math.max(fullViewportHeight, document.documentElement.clientHeight) - viewport.height > 100;
      const wasAtBottom = mobile.matches && list.scrollHeight - list.scrollTop - list.clientHeight < 32;
      panel.style.setProperty('--chat-viewport-height', `${viewport.height}px`);
      panel.style.setProperty('--chat-viewport-top', `${viewport.offsetTop}px`);
      panel.toggleAttribute('data-keyboard-open', keyboardOpen);
      if (wasAtBottom) list.scrollTop = list.scrollHeight;
    };

    syncViewport();
    viewport?.addEventListener('resize', syncViewport);
    viewport?.addEventListener('scroll', syncViewport);

    const observer = new ResizeObserver(() => {
      if (mobile.matches && followLatestRef.current) list.scrollTop = list.scrollHeight;
    });
    observer.observe(list);

    return () => {
      delete document.body.dataset.fullscreenChat;
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      observer.disconnect();
      panel.style.removeProperty('--chat-viewport-height');
      panel.style.removeProperty('--chat-viewport-top');
      panel.removeAttribute('data-keyboard-open');
    };
  }, [enabled]);

  return {
    threadPanelRef,
    messageListRef,
    composerInputRef,
    followLatestRef,
    trackMessageScroll,
    keepComposerFocus,
  };
}
