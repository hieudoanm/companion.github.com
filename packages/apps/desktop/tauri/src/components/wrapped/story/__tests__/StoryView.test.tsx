import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toPng } from 'html-to-image';
import StoryView from '@/components/wrapped/story/StoryView';
import { makeStats } from '../../../../../tests/helpers';

vi.mock('html-to-image', () => ({ toPng: vi.fn() }));

const toPngMock = vi.mocked(toPng);
const hintText = () => document.querySelector('#story-hint')?.textContent ?? '';

describe('StoryView', () => {
  beforeEach(() => {
    toPngMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the first story, progress, controls, and scaled stage', () => {
    const onClose = vi.fn();
    render(<StoryView stats={makeStats()} onClose={onClose} />);
    expect(document.querySelector('#story-viewer')).toBeInTheDocument();
    expect(document.querySelectorAll('#story-progress > div')).toHaveLength(7);
    expect(document.querySelectorAll('#story-export-layer > div')).toHaveLength(
      7
    );
    expect(hintText()).toContain('1 / 7');
    expect(
      screen.getByRole('button', { name: 'Pause stories' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Download this story as PNG' })
    ).toBeEnabled();
    fireEvent(window, new Event('resize'));
    expect(document.querySelector('#story-frame')).toBeInTheDocument();
  });

  it('navigates with tap zones and buttons, wrapping around the slide count', () => {
    render(<StoryView stats={makeStats()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    expect(hintText()).toContain('2 / 7');
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(hintText()).toContain('1 / 7');
    fireEvent.click(screen.getByRole('button', { name: 'Previous story' }));
    expect(hintText()).toContain('7 / 7');
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    expect(hintText()).toContain('1 / 7');
  });

  it('navigates by keyboard and closes on Escape', () => {
    const onClose = vi.fn();
    render(<StoryView stats={makeStats()} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(hintText()).toContain('2 / 7');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(hintText()).toContain('1 / 7');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close stories' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('auto-advances and pauses/resumes the progress timer', () => {
    vi.useFakeTimers();
    render(<StoryView stats={makeStats()} onClose={vi.fn()} />);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(hintText()).toContain('2 / 7');
    fireEvent.click(screen.getByRole('button', { name: 'Pause stories' }));
    expect(
      screen.getByRole('button', { name: 'Play stories' })
    ).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(12000);
    });
    expect(hintText()).toContain('2 / 7');
    fireEvent.click(screen.getByRole('button', { name: 'Play stories' }));
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(hintText()).toContain('3 / 7');
  });

  it('restarts the timer after manual navigation while unpaused', () => {
    vi.useFakeTimers();
    render(<StoryView stats={makeStats()} onClose={vi.fn()} />);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    expect(hintText()).toContain('2 / 7');
    act(() => {
      vi.advanceTimersByTime(5999);
    });
    expect(hintText()).toContain('2 / 7');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(hintText()).toContain('3 / 7');
  });

  it('exports the active slide as a PNG', async () => {
    toPngMock.mockResolvedValue('data:image/png;base64,test');
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    render(<StoryView stats={makeStats()} onClose={vi.fn()} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Download this story as PNG' })
    );
    await waitFor(() => expect(toPngMock).toHaveBeenCalledTimes(1));
    expect(toPngMock).toHaveBeenCalledWith(
      expect.any(HTMLDivElement),
      expect.objectContaining({ pixelRatio: 2, cacheBust: true })
    );
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Download this story as PNG' })
      ).toBeEnabled()
    );
  });
});
