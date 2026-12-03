const marketService = require('../services/marketService');

async function getSnapshot(_req, res, next) {
    try {
        const snapshot = await marketService.getSnapshot();
        return res.json(snapshot);
    } catch (err) {
        return next(err);
    }
}

async function triggerSync(_req, res, next) {
    try {
        const result = await marketService.triggerSync();
        return res.json(result);
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    syncMarketToPostgres: marketService.syncMarketToPostgres,
    getSnapshot,
    triggerSync,
};
