const express = require('express');
const {
    httpErrors,
    STATUS_VALUES,
    PRIORITY_VALUES,
    isValidDate,
    validatePayload,
    validateDateRange
} = require('../middleware/dogrula');
const { loadData, saveData, createId, timestamp } = require('../utils/storage');

const router = express.Router();

const ENTITY_CONFIG = {
    employees: {
        collection: 'employees',
        label: 'Çalışan',
        defaults: { name: '', email: null, role: null, department: null }
    },
    tasks: {
        collection: 'tasks',
        label: 'Görev',
        defaults: {
            title: '',
            description: null,
            status: 'beklemede',
            priority: 'orta',
            startDate: null,
            dueDate: null
        }
    }
};

function findById(collection, id, label) {
    const record = collection.find((item) => String(item.id) === id);
    if (!record) throw httpErrors.resourceNotFound(label);
    return record;
}

function queryString(query, key) {
    const value = query[key];
    if (value !== undefined && typeof value !== 'string') {
        throw httpErrors.invalidQueryValue(key);
    }
    return value;
}

function assertEmployeeReference(data, task) {
    if (!data.employees.some((employee) => employee.id === task.employeeId)) {
        throw httpErrors.employeeNotFoundForTask();
    }
}

function createRecord(entity, body, data) {
    const config = ENTITY_CONFIG[entity];
    const fields = validatePayload(entity, body);
    const record = {
        ...config.defaults,
        ...fields,
        id: createId(data, config.collection),
        createdAt: timestamp(),
        updatedAt: timestamp()
    };
    if (entity !== 'employees') validateDateRange(record);
    return record;
}

function updateRecord(entity, existing, body, partial) {
    const config = ENTITY_CONFIG[entity];
    const fields = validatePayload(entity, body, { partial });
    if (partial && Object.keys(fields).length === 0) {
        throw httpErrors.noFieldsToUpdate();
    }
    const record = {
        ...(partial ? existing : config.defaults),
        ...fields,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: timestamp()
    };
    if (entity !== 'employees') validateDateRange(record);
    return record;
}

function registerEntityRoutes(entity) {
    const config = ENTITY_CONFIG[entity];
    const path = `/${entity}`;

    router.get(path, (req, res) => {
        const data = loadData();
        let records = data[config.collection];

        if (entity === 'tasks') {
            const status = queryString(req.query, 'status');
            const priority = queryString(req.query, 'priority');
            const employeeId = queryString(req.query, 'employeeId');
            const q = queryString(req.query, 'q');
            const dueBefore = queryString(req.query, 'dueBefore');
            const dueAfter = queryString(req.query, 'dueAfter');
            if (status && !STATUS_VALUES.includes(status)) {
                throw httpErrors.invalidFilterValue('status', STATUS_VALUES);
            }
            if (priority && !PRIORITY_VALUES.includes(priority)) {
                throw httpErrors.invalidFilterValue('priority', PRIORITY_VALUES);
            }
            for (const [key, value] of [['dueBefore', dueBefore], ['dueAfter', dueAfter]]) {
                if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !isValidDate(value))) {
                    throw httpErrors.invalidDateFilter(key);
                }
            }
            records = records.filter((task) => {
                if (status && task.status !== status) return false;
                if (priority && task.priority !== priority) return false;
                if (employeeId && String(task.employeeId) !== employeeId) return false;
                if (dueBefore && (!task.dueDate || task.dueDate.slice(0, 10) > dueBefore)) return false;
                if (dueAfter && (!task.dueDate || task.dueDate.slice(0, 10) < dueAfter)) return false;
                if (q) {
                    const query = q.toLocaleLowerCase('tr-TR');
                    if (!`${task.title} ${task.description || ''}`.toLocaleLowerCase('tr-TR').includes(query)) return false;
                }
                return true;
            });
        }

        res.json(records);
    });

    router.post(path, (req, res) => {
        const data = loadData();
        const record = createRecord(entity, req.body, data);
        if (entity === 'tasks') assertEmployeeReference(data, record);
        data[config.collection].push(record);
        saveData(data);
        res.status(201).json(record);
    });

    router.get(`${path}/:id`, (req, res) => {
        const data = loadData();
        res.json(findById(data[config.collection], req.params.id, config.label));
    });

    router.put(`${path}/:id`, (req, res) => {
        const data = loadData();
        const existing = findById(data[config.collection], req.params.id, config.label);
        const record = updateRecord(entity, existing, req.body, false);
        if (entity === 'tasks') assertEmployeeReference(data, record);
        data[config.collection][data[config.collection].indexOf(existing)] = record;
        saveData(data);
        res.json(record);
    });

    router.patch(`${path}/:id`, (req, res) => {
        const data = loadData();
        const existing = findById(data[config.collection], req.params.id, config.label);
        const record = updateRecord(entity, existing, req.body, true);
        if (entity === 'tasks') assertEmployeeReference(data, record);
        data[config.collection][data[config.collection].indexOf(existing)] = record;
        saveData(data);
        res.json(record);
    });

    router.delete(`${path}/:id`, (req, res) => {
        const data = loadData();
        const existing = findById(data[config.collection], req.params.id, config.label);
        if (entity === 'employees' && data.tasks.some((task) => task.employeeId === existing.id)) {
            throw httpErrors.employeeHasAssignedTasks();
        }
        data[config.collection] = data[config.collection].filter((item) => item.id !== existing.id);
        saveData(data);
        res.json({ message: `${config.label} silindi.` });
    });
}

registerEntityRoutes('employees');
registerEntityRoutes('tasks');

router.get('/employees/:id/tasks', (req, res) => {
    const data = loadData();
    findById(data.employees, req.params.id, 'Çalışan');
    res.json(data.tasks.filter((task) => String(task.employeeId) === req.params.id));
});

router.get('/reports/summary', (req, res) => {
    const data = loadData();
    const employeeId = queryString(req.query, 'employeeId');
    if (employeeId) findById(data.employees, employeeId, 'Çalışan');

    const tasks = data.tasks.filter((task) => {
        return !employeeId || String(task.employeeId) === employeeId;
    });
    const countBy = (field, values) => Object.fromEntries(values.map((value) => [
        value,
        tasks.filter((task) => task[field] === value).length
    ]));
    const today = new Date().toISOString().slice(0, 10);
    const assignedTasksByEmployee = data.employees.map((employee) => ({
        employeeId: employee.id,
        employeeName: employee.name,
        taskCount: tasks.filter((task) => task.employeeId === employee.id).length
    })).filter((item) => item.taskCount > 0);
    res.json({
        totalTasks: tasks.length,
        completedTasks: tasks.filter((task) => task.status === 'tamamlandı').length,
        overdueTasks: tasks.filter((task) => task.dueDate && task.dueDate.slice(0, 10) < today && task.status !== 'tamamlandı').length,
        byStatus: countBy('status', STATUS_VALUES),
        byPriority: countBy('priority', PRIORITY_VALUES),
        assignedTasksByEmployee
    });
});

module.exports = router;
