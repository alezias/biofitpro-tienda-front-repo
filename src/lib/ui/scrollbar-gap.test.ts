// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { measureScrollbar } from './scrollbar-gap';

const root = document.documentElement;
const width = (): string => root.style.getPropertyValue('--scrollbar-width');

beforeEach(() => {
  vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(window.innerWidth - 15);
});

afterEach(() => {
  vi.restoreAllMocks();
  root.removeAttribute('style');
  document.body.removeAttribute('style');
});

describe('measureScrollbar', () => {
  it('stores the room the scrollbar takes', () => {
    measureScrollbar();
    expect(width()).toBe('15px');
  });

  it('keeps the stored width while the scroll is already stopped', () => {
    measureScrollbar();
    document.body.style.overflowY = 'hidden';
    vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(window.innerWidth);
    measureScrollbar();
    expect(width()).toBe('15px');
  });
});
