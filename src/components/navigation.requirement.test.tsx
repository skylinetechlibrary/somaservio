import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BrowserRouter, useLocation } from 'react-router-dom';

afterEach(() => { cleanup(); sessionStorage.clear(); localStorage.clear(); vi.restoreAllMocks(); });

describe('Back, Forward and refresh keep the actual page instead of redirecting Home', () => {
  it('A visitor refreshing Home stays on Home even when Library was previously visited', async () => {
    sessionStorage.setItem('soma_last_route', '/library');
    window.history.replaceState({ idx: 0 }, '', '/');
    Object.defineProperty(performance, 'getEntriesByType', { configurable: true, value: () => [{ type: 'reload' }] });
    const { default: RouteTracker } = await import('./RouteTracker');
    const Page = () => <h1>{useLocation().pathname}</h1>;
    render(<BrowserRouter><RouteTracker /><Page /></BrowserRouter>);
    expect(screen.getByRole('heading').textContent).toBe('/');
  });
});