module.exports = (req, res, next) => {
    const startedAt = Date.now();

    res.on('finish', () => {
        console.log({
            timestamp: new Date().toISOString(),
            type: 'http_request',
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            durationMs: Date.now() - startedAt
        });
    });

    next();
};