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
describe('Returning Back restores the previous listing state', () => {
  it('A learner who searched a list, opened a detail page and pressed Back sees the same search', async () => {
    window.history.replaceState(null, '', '/list');
    const { default: NavigationLifecycle } = await import('./NavigationLifecycle');
    const { useNavigationState } = await import('@/hooks/useNavigationState');
    const { Routes, Route, Link } = await import('react-router-dom');
    const { fireEvent, waitFor } = await import('@testing-library/react');
    const List = () => {
      const [q, setQ] = useNavigationState('test.search', '');
      return <><input aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /><Link to="/detail">Open</Link></>;
    };
    render(<BrowserRouter><NavigationLifecycle><Routes><Route path="/list" element={<List />} /><Route path="/detail" element={<h1>Detail</h1>} /></Routes></NavigationLifecycle></BrowserRouter>);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'fractions' } });
    fireEvent.click(screen.getByText('Open'));
    await screen.findByRole('heading', { name: 'Detail' });
    window.history.back();
    await waitFor(() => expect((screen.getByLabelText('Search') as HTMLInputElement).value).toBe('fractions'));
  });
});
