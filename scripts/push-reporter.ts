// A Vitest reporter for the pre-push hook. It tells the hook, over the process's IPC channel, as soon as anything fails, so
// that a run the time limit ends while Vitest is still closing is not taken for a clean one.
import type {
  Reporter,
  TestCase,
  TestModule,
  TestRunEndReason,
} from 'vitest/node';

export const FAILED = 'pre-push:failed';

const tell = () => {
  process.send?.(FAILED);
};

// Vitest constructs a reporter it loads by path, so the default export is a class.
export default class PushReporter implements Reporter {
  onTestCaseResult(testCase: TestCase): void {
    if (testCase.result().state === 'failed') tell();
  }

  // A file that cannot be imported, or a hook of a suite that throws.
  onTestModuleEnd(testModule: TestModule): void {
    if (testModule.state() === 'failed') tell();
  }

  // An error outside every test.
  onTestRunEnd(
    _modules: readonly TestModule[],
    _errors: readonly unknown[],
    reason: TestRunEndReason,
  ): void {
    if (reason === 'failed') tell();
  }
}
