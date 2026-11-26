import { readFile } from 'node:fs/promises';

const registry = JSON.parse(
  await readFile(new URL('../planning/tasks/tasks.json', import.meta.url), 'utf8'),
);
const statuses = new Set(['TODO', 'READY', 'IN_PROGRESS', 'BLOCKED', 'IN_REVIEW', 'DONE']);
const priorities = new Set(['P0', 'P1', 'P2', 'P3']);
const required = [
  'id',
  'title',
  'milestone',
  'epic',
  'description',
  'priority',
  'status',
  'dependencies',
  'implementationRequirements',
  'acceptanceCriteria',
  'testingRequirements',
  'relevantFiles',
  'securityConsiderations',
  'knownBlockers',
  'completionEvidence',
];
const errors = [];
const ids = new Set();
for (const task of registry.tasks ?? []) {
  for (const field of required)
    if (!(field in task)) errors.push(`${task.id ?? '?'} missing ${field}`);
  if (ids.has(task.id)) errors.push(`duplicate ${task.id}`);
  ids.add(task.id);
  if (!statuses.has(task.status)) errors.push(`${task.id} invalid status`);
  if (!priorities.has(task.priority)) errors.push(`${task.id} invalid priority`);
  if (task.status === 'DONE' && task.completionEvidence.length === 0)
    errors.push(`${task.id} DONE without evidence`);
  if (task.status === 'BLOCKED' && task.knownBlockers.length === 0)
    errors.push(`${task.id} BLOCKED without a concrete blocker`);
}
for (const task of registry.tasks ?? []) {
  for (const dependency of task.dependencies)
    if (!ids.has(dependency)) errors.push(`${task.id} unknown dependency ${dependency}`);
}

const taskById = new Map((registry.tasks ?? []).map((task) => [task.id, task]));
const visiting = new Set();
const visited = new Set();
function visit(taskId, path) {
  if (visiting.has(taskId)) {
    errors.push(`dependency cycle: ${[...path, taskId].join(' -> ')}`);
    return;
  }
  if (visited.has(taskId)) return;
  const task = taskById.get(taskId);
  if (task === undefined) return;
  visiting.add(taskId);
  for (const dependency of task.dependencies) visit(dependency, [...path, taskId]);
  visiting.delete(taskId);
  visited.add(taskId);
}
for (const taskId of ids) visit(taskId, []);
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Validated ${ids.size} tasks from schema version ${registry.schemaVersion}.`);
}
