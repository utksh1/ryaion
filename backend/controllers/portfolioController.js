const portfolioService = require('../services/portfolioService');

async function getPortfolio(req, res, next) {
    try {
        const portfolio = await portfolioService.getPortfolio(req.user.id);
        return res.json(portfolio);
    } catch (err) {
        return next(err);
    }
}

async function executeTrade(req, res, next) {
    try {
        const portfolio = await portfolioService.executeTrade(req.user.id, req.body);
        return res.json(portfolio);
    } catch (err) {
        return next(err);
    }
}

async function resetPortfolio(req, res, next) {
    try {
        const portfolio = await portfolioService.resetPortfolio(req.user.id);
        return res.json(portfolio);
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    getPortfolio,
    executeTrade,
    resetPortfolio,
};
