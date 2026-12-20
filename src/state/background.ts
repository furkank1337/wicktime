import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { BACKGROUND_TASK } from '../config';
import { hydrate } from './store';
import { refresh } from './orchestrator';

// Must run at module scope (imported from index.ts) so the OS can wake the JS runtime headless.
TaskManager.defineTask(BACKGROUND_TASK, async () => {
  try {
    hydrate();
    await refresh('background');
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** ~every 6 h the OS lets us sync the calendar and roll the alarm window forward. */
export async function registerBackgroundRefresh(): Promise<void> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    await BackgroundTask.registerTaskAsync(BACKGROUND_TASK, { minimumInterval: 6 * 60 });
  } catch {
    /* not available in Expo Go / simulators */
  }
}
