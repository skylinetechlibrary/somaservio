import { useContext, useEffect, useMemo, type ReactNode } from 'react';
import { UNSAFE_NavigationContext, useLocation, useNavigationType, createPath } from 'react-router-dom';
import { clearNavigationState, copyView, entryKey, readView, writeView } from '@/lib/navigation-state';
import { setRedirectAfterLogin } from '@/hooks/useRoutepersistence';
import { supabase } from '@/integrations/supabase/client';

type Position = { selector: string; x: number; y: number };
function selectorFor(element: Element): string {
  const parts: string[] = [];
  let node: Element | null = element;
  while (node && node !== document.body) {
    const parent: Element | null = node.parentElement;
    if (!parent) break;
    parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${Array.from(parent.children).indexOf(node) + 1})`);
    node = parent;
  }
  return 'body > ' + parts.join(' > ');
}
function captureScroll() {
  const positions: Position[] = [{ selector: 'window', x: window.scrollX, y: window.scrollY }];
  document.querySelectorAll<HTMLElement>('body *').forEach(element => {
    if (element.scrollTop || element.scrollLeft) positions.push({ selector: selectorFor(element), x: element.scrollLeft, y: element.scrollTop });
  });
  writeView(entryKey(), '$scroll', positions);
}

/** Uses the existing BrowserRouter. No separate history stack or retained private pages. */
export default function NavigationLifecycle({ children }: { children: ReactNode }) {
  const context = useContext(UNSAFE_NavigationContext);
  const location = useLocation();
  const action = useNavigationType();
  const navigator = useMemo(() => {
    const base = context.navigator;
    const route = (to: Parameters<typeof base.push>[0], state: unknown, replace: boolean) => {
      const from = window.location.pathname + window.location.search + window.location.hash;
      const target = typeof to === 'string' ? to : createPath(to);
      const before = entryKey();
      captureScroll();
      if (/^\/(auth|login)(\?|$)/.test(target) && !/^\/(auth|login|reset-password|verify-email)(\/|$)/.test(window.location.pathname)) {
        setRedirectAfterLogin(from);
      }
      // Repeated automatic redirects and clicks on the current page do not
      // add phantom entries. State-only detail entries remain intentional.
      const same = target === from && JSON.stringify(state ?? null) === JSON.stringify(window.history.state?.usr ?? null);
      if (same) return;
      if (replace) base.replace(to, state);
      else base.push(to, state);
      if (window.location.pathname === new URL(from, window.location.origin).pathname) copyView(before, entryKey());
    };
    return {
      ...base,
      push: (to: Parameters<typeof base.push>[0], state?: unknown) => route(to, state, false),
      replace: (to: Parameters<typeof base.replace>[0], state?: unknown) => route(to, state, true),
      go: (delta: number) => {
        captureScroll();
        if (delta >= 0 || (window.history.state?.idx ?? 0) > 0) base.go(delta);
        else {
          const path = window.location.pathname.split('/').filter(Boolean);
          base.replace(path.length > 1 ? '/' + path.slice(0, -1).join('/') : '/library');
        }
      },
    };
  }, [context.navigator]);

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const onScroll = () => captureScroll();
    const onHide = () => captureScroll();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('pagehide', onHide);
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        clearNavigationState();
        window.dispatchEvent(new Event('soma-navigation-clear'));
      }
    });
    return () => {
      window.history.scrollRestoration = previous;
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('pagehide', onHide);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // PUSH starts at the top unless this is another view of the same page.
    // POP and reload restore positions as asynchronous lists become available.
    const saved = readView<Position[]>(location.key, '$scroll', []);
    if (action === 'PUSH' && saved.length === 0) window.scrollTo(0, 0);
    if (saved.length === 0) return;
    let cancelled = false;
    const restore = () => {
      if (cancelled) return;
      for (const position of saved) {
        if (position.selector === 'window') window.scrollTo(position.x, position.y);
        else {
          const element = document.querySelector<HTMLElement>(position.selector);
          if (element) { element.scrollLeft = position.x; element.scrollTop = position.y; }
        }
      }
    };
    const cancel = () => { cancelled = true; };
    restore();
    const observer = new MutationObserver(restore);
    observer.observe(document.body, { childList: true, subtree: true });
    const interval = window.setInterval(restore, 100);
    const timeout = window.setTimeout(() => { observer.disconnect(); window.clearInterval(interval); }, 8000);
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    events.forEach(event => window.addEventListener(event, cancel, { passive: true }));
    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      events.forEach(event => window.removeEventListener(event, cancel));
    };
  }, [location.key, action]);

  return <UNSAFE_NavigationContext.Provider value={{ ...context, navigator }}>{children}</UNSAFE_NavigationContext.Provider>;
}