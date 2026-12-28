import os from 'node:os';

// A conversation needs the processor for a second or two at a time and must not queue behind a long batch job.
export function urgent(child) {
  try { if (child.pid) os.setPriority(child.pid, os.constants.priority.PRIORITY_ABOVE_NORMAL); } catch { /* not permitted here: it still works, only slower on a busy machine */ }
  return child;
}
