const mongoose = require('mongoose');
const Task = require('../models/taskModel');

const statuses = ['Pending', 'In Progress', 'Completed'];
const priorities = ['Low', 'Medium', 'High'];
const editableFields = ['title', 'description', 'status', 'priority', 'dueDate'];

function validateTaskBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    const error = new Error('Request body must be a JSON object.');
    error.statusCode = 400;
    throw error;
  }

  const unsupportedFields = Object.keys(body).filter((key) => !editableFields.includes(key));
  if (unsupportedFields.length) {
    const error = new Error(`Unsupported field(s): ${unsupportedFields.join(', ')}.`);
    error.statusCode = 400;
    throw error;
  }
}

function assertTaskId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Invalid task ID.');
    error.statusCode = 400;
    throw error;
  }
}

function validateEnumQuery(value, allowedValues, fieldName) {
  if (value !== undefined && !allowedValues.includes(value)) {
    const error = new Error(`Invalid ${fieldName}. Allowed values: ${allowedValues.join(', ')}.`);
    error.statusCode = 400;
    throw error;
  }
}

exports.createTask = async (req, res, next) => {
  try {
    validateTaskBody(req.body);
    const task = await Task.create(req.body);
    res.status(201).json({ message: 'Task created successfully.', data: task });
  } catch (error) {
    next(error);
  }
};

exports.getTasks = async (req, res, next) => {
  try {
    const { status, priority, search, sort = 'latest' } = req.query;
    validateEnumQuery(status, statuses, 'status');
    validateEnumQuery(priority, priorities, 'priority');
    if (search !== undefined && (typeof search !== 'string' || search.length > 200)) {
      const error = new Error('Search must be a string of 200 characters or fewer.');
      error.statusCode = 400;
      throw error;
    }

    const sortOptions = {
      latest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      dueDate: { dueDate: 1, createdAt: -1 },
    };
    if (!Object.prototype.hasOwnProperty.call(sortOptions, sort)) {
      const error = new Error('Invalid sort. Allowed values: latest, oldest, dueDate.');
      error.statusCode = 400;
      throw error;
    }

    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      const error = new Error('Page must be a positive integer and limit must be between 1 and 100.');
      error.statusCode = 400;
      throw error;
    }

    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (search && search.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = { $regex: escapedSearch, $options: 'i' };
    }

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .sort(sortOptions[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Task.countDocuments(filter),
    ]);

    res.json({
      message: 'Tasks retrieved successfully.',
      data: tasks,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

exports.getTaskById = async (req, res, next) => {
  try {
    assertTaskId(req.params.id);
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    res.json({ message: 'Task retrieved successfully.', data: task });
  } catch (error) {
    next(error);
  }
};

exports.updateTask = async (req, res, next) => {
  try {
    assertTaskId(req.params.id);
    validateTaskBody(req.body);
    const keys = Object.keys(req.body);
    if (!keys.length) {
      return res.status(400).json({ message: 'Provide at least one task field to update.' });
    }

    const task = await Task.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
      context: 'query',
    });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    res.json({ message: 'Task updated successfully.', data: task });
  } catch (error) {
    next(error);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    assertTaskId(req.params.id);
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    res.json({ message: 'Task deleted successfully.', data: task });
  } catch (error) {
    next(error);
  }
};

exports.getTaskStats = async (_req, res, next) => {
  try {
    const [total, ...counts] = await Promise.all([
      Task.countDocuments(),
      ...statuses.map((status) => Task.countDocuments({ status })),
    ]);
    res.json({
      message: 'Task summary retrieved successfully.',
      data: {
        total,
        pending: counts[0],
        inProgress: counts[1],
        completed: counts[2],
      },
    });
  } catch (error) {
    next(error);
  }
};
