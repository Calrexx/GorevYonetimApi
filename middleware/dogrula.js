const STATUS_VALUES = ['beklemede', 'devam ediyor', 'tamamlandı', 'engellendi'];
const PRIORITY_VALUES = ['düşük', 'orta', 'yüksek', 'acil'];

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const httpErrors = {
    resourceNotFound(label) {
        return new HttpError(404, `${label} bulunamadı.`);
    },
    invalidQueryValue(key) {
        return new HttpError(400, `${key} tek bir metin değeri olmalıdır.`);
    },
    employeeNotFoundForTask() {
        return new HttpError(404, 'Atanacak çalışan bulunamadı.');
    },
    noFieldsToUpdate() {
        return new HttpError(400, 'Güncellenecek en az bir alan gönderilmelidir.');
    },
    invalidFilterValue(key, values) {
        return new HttpError(400, `Geçersiz ${key}. İzin verilen değerler: ${values.join(', ')}.`);
    },
    invalidDateFilter(key) {
        return new HttpError(400, `${key} geçerli bir YYYY-MM-DD tarihi olmalıdır.`);
    },
    employeeHasAssignedTasks() {
        return new HttpError(409, 'Bu çalışana atanmış görevler var; önce görev atamalarını kaldırın.');
    }
};

function notFoundHandler(req, res, next) {
    next(new HttpError(404, 'İstenen adres bulunamadı.'));
}

function errorHandler(err, req, res, next) {
    const status = Number.isInteger(err.status) ? err.status : (Number.isInteger(err.statusCode) ? err.statusCode : 500);
    if (status >= 500) console.error(err.stack || err);
    const message = err.type === 'entity.parse.failed'
        ? 'İstek gövdesi geçerli JSON olmalıdır.'
        : status === 413
            ? 'İstek gövdesi izin verilen boyutu aşıyor.'
            : status === 500
                ? 'Sunucu hatası oluştu.'
                : (err.message || 'İstek işlenemedi.');
    res.status(status).json({ message });
}

const FIELD_MAP = {
    employees: {
        strings: ['name', 'email', 'role', 'department'],
        nullable: ['email', 'role', 'department'],
        required: ['name']
    },
    tasks: {
        strings: ['title', 'description', 'employeeId', 'status', 'priority', 'startDate', 'dueDate'],
        nullable: ['description', 'startDate', 'dueDate'],
        required: ['title', 'employeeId'],
        enums: { status: STATUS_VALUES, priority: PRIORITY_VALUES },
        dates: ['startDate', 'dueDate']
    }
};

function isValidDate(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    const datePart = value.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        const [year, month, day] = datePart.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        const validDate = date.getUTCFullYear() === year
            && date.getUTCMonth() === month - 1
            && date.getUTCDate() === day;
        return validDate && (value.length === 10 || (/^\d{4}-\d{2}-\d{2}T.+/.test(value) && !Number.isNaN(Date.parse(value))));
    }
    return false;
}

function validatePayload(entity, body, { partial = false } = {}) {
    const config = FIELD_MAP[entity];
    if (!config) throw new Error(`Bilinmeyen varlık türü: ${entity}`);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'İstek gövdesi bir JSON nesnesi olmalıdır.');
    }

    const allowed = new Set(config.strings);
    for (const key of Object.keys(body)) {
        if (!allowed.has(key)) throw new HttpError(400, `Geçersiz alan: ${key}`);
    }
    for (const key of config.required) {
        if (!partial) {
            const value = body[key];
            const validEmployeeId = key === 'employeeId'
                && ((Number.isSafeInteger(value) && value > 0)
                    || (typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))));
            const validText = typeof value === 'string' && Boolean(value.trim());
            if (!validEmployeeId && !validText) {
                throw new HttpError(400, `${key} alanı zorunludur.`);
            }
        }
    }

    const result = {};
    for (const [key, value] of Object.entries(body)) {
        if (key === 'employeeId') {
            const id = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
            if (!Number.isSafeInteger(id) || id < 1) {
                throw new HttpError(400, 'employeeId pozitif bir tam sayı olmalıdır.');
            }
            result[key] = id;
            continue;
        }
        if (value === null && config.nullable.includes(key)) {
            result[key] = null;
            continue;
        }
        if (typeof value !== 'string') throw new HttpError(400, `${key} alanı metin olmalıdır.`);
        const normalized = value.trim();
        if (config.required.includes(key) && !normalized) throw new HttpError(400, `${key} alanı boş olamaz.`);
        if (config.enums?.[key] && !config.enums[key].includes(normalized)) {
            throw new HttpError(400, `${key} için geçersiz değer. İzin verilen değerler: ${config.enums[key].join(', ')}.`);
        }
        if (config.dates?.includes(key) && normalized && !isValidDate(normalized)) {
            throw new HttpError(400, `${key} geçerli bir ISO tarih veya tarih-saat olmalıdır.`);
        }
        if (entity === 'employees' && key === 'email' && normalized && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
            throw new HttpError(400, 'email geçerli bir e-posta adresi olmalıdır.');
        }
        result[key] = normalized;
    }

    return result;
}

function validateDateRange(record) {
    if (record.startDate && record.dueDate && Date.parse(record.startDate) > Date.parse(record.dueDate)) {
        throw new HttpError(400, 'dueDate, startDate tarihinden önce olamaz.');
    }
}

module.exports = {
    HttpError,
    httpErrors,
    notFoundHandler,
    errorHandler,
    STATUS_VALUES,
    PRIORITY_VALUES,
    isValidDate,
    validatePayload,
    validateDateRange
};
