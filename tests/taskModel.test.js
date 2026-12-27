const test = require('node:test');
const assert = require('node:assert/strict');
const Task = require('../models/taskModel');

test('task schema applies the documented defaults', () => {
  const task = new Task({ title: 'Plan the week' });

  assert.equal(task.status, 'Pending');
  assert.equal(task.priority, 'Medium');
  assert.equal(task.description, '');
  assert.equal(task.dueDate, null);
});

test('task schema requires a non-empty title', async () => {
  const task = new Task({ title: '   ' });

  await assert.rejects(task.validate(), (error) => {
    assert.equal(error.name, 'ValidationError');
    assert.match(error.errors.title.message, /required/i);
    return true;
  });
});

test('task schema rejects unsupported status and priority values', async () => {
  const task = new Task({ title: 'Plan the week', status: 'Started', priority: 'Urgent' });

  await assert.rejects(task.validate(), (error) => {
    assert.equal(error.name, 'ValidationError');
    assert.ok(error.errors.status);
    assert.ok(error.errors.priority);
    return true;
  });
});
