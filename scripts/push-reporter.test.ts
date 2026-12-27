import { afterEach, describe, expect, it, vi } from 'vitest';
import PushReporter, { FAILED } from './push-reporter.ts';

const reporter = new PushReporter();

const testCase = (state: string) =>
  ({ result: () => ({ state }) }) as unknown as Parameters<
    typeof reporter.onTestCaseResult
  >[0];
const testModule = (state: string) =>
  ({ state: () => state }) as unknown as Parameters<
    typeof reporter.onTestModuleEnd
  >[0];

describe('the pre-push reporter', () => {
  const real = process.send;
  afterEach(() => {
    process.send = real;
  });

  /** What the reporter sends to the hook while `run` calls it. */
  function sent(run: () => void): unknown[] {
    const send = vi.fn();
    process.send = send;
    run();
    process.send = real;
    return send.mock.calls.map(([message]) => message);
  }

  it('tells the hook of a failed test, file or run', () => {
    expect(sent(() => reporter.onTestCaseResult(testCase('failed')))).toEqual([
      FAILED,
    ]);
    expect(sent(() => reporter.onTestModuleEnd(testModule('failed')))).toEqual([
      FAILED,
    ]);
    expect(sent(() => reporter.onTestRunEnd([], [], 'failed'))).toEqual([
      FAILED,
    ]);
  });

  it('says nothing about a pass or an interrupted run', () => {
    expect(
      sent(() => {
        reporter.onTestCaseResult(testCase('passed'));
        reporter.onTestModuleEnd(testModule('passed'));
        reporter.onTestRunEnd([], [], 'interrupted');
      }),
    ).toEqual([]);
  });
});
