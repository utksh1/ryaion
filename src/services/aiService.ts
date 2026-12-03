import { fetchLiveStock, fetchMarketSnapshot, getMarketContext } from './marketDataService';

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY ?? '';
const MODEL = 'xiaomi/mimo-v2-flash:free';
const API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface OracleAnalysis {
    verdict: 'BUY' | 'SELL' | 'WATCH';
    riskScore: 'LOW' | 'MED' | 'HIGH';
    summary: string;
    signals: string[];
    mode?: 'ai' | 'local';
}

export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

async function buildLocalStockAnalysis(symbol: string): Promise<OracleAnalysis> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const stock = await fetchLiveStock(cleanSymbol);

    if (!stock) {
        return {
            verdict: 'WATCH',
            riskScore: 'MED',
            summary: `${cleanSymbol} is not in the active NSE watchlist. Monitor liquidity, quarterly earnings momentum, and sector relative strength before taking a position.`,
            signals: [
                'Symbol outside primary tracked basket',
                'Wait for volume confirmation on NSE',
                'Verify institutional delivery percentage',
            ],
            mode: 'local',
        };
    }

    const absMove = Math.abs(stock.changePercent);
    const verdict: OracleAnalysis['verdict'] =
        stock.changePercent >= 1 ? 'BUY' : stock.changePercent <= -1 ? 'SELL' : 'WATCH';
    const riskScore: OracleAnalysis['riskScore'] =
        stock.pe < 0 || stock.pe > 60 || absMove >= 2.5
            ? 'HIGH'
            : absMove >= 1
              ? 'MED'
              : 'LOW';

    const direction = stock.change >= 0 ? 'upward momentum' : 'selling pressure';
    return {
        verdict,
        riskScore,
        summary: `${stock.name} (${stock.symbol}) trades at ₹${stock.price.toLocaleString()} (${stock.change >= 0 ? '+' : ''}${stock.changePercent.toFixed(2)}%), showing ${direction} with a P/E of ${stock.pe} and intraday volume of ${stock.volume}.`,
        signals: [
            `Intraday range: ₹${stock.low.toLocaleString()} – ₹${stock.high.toLocaleString()}`,
            `Valuation multiple: ${stock.pe > 0 ? `${stock.pe}x P/E` : 'Negative earnings multiple'}`,
            `Market Cap: ${stock.marketCap} | Volume: ${stock.volume}`,
        ],
        mode: 'local',
    };
}

async function buildLocalChatReply(question: string): Promise<string> {
    const snapshot = await fetchMarketSnapshot();
    const upper = question.toUpperCase();
    const mentioned = snapshot.stocks.find((s) => upper.includes(s.symbol));

    if (mentioned) {
        const sign = mentioned.change >= 0 ? '+' : '';
        return `${mentioned.name} (${mentioned.symbol}) is currently at ₹${mentioned.price.toLocaleString()} (${sign}${mentioned.changePercent.toFixed(2)}%) with ${mentioned.volume} volume. Overall sentiment is ${snapshot.sentiment.label.toLowerCase()}.`;
    }

    const nifty = snapshot.indices.find((i) => i.name === 'NIFTY50');
    const topGainer = [...snapshot.stocks].sort((a, b) => b.changePercent - a.changePercent)[0];
    const niftyText = nifty
        ? `NIFTY50 is at ${nifty.value.toLocaleString()} (${nifty.change >= 0 ? '+' : ''}${nifty.changePercent.toFixed(2)}%). `
        : '';
    const gainerText = topGainer
        ? `Leading mover is ${topGainer.symbol} at ₹${topGainer.price.toLocaleString()} (${topGainer.change >= 0 ? '+' : ''}${topGainer.changePercent.toFixed(2)}%).`
        : '';

    return `${niftyText}Market sentiment reads ${snapshot.sentiment.label}. ${gainerText} (Local market intelligence mode — set VITE_OPENROUTER_API_KEY for LLM responses.)`;
}

export const chatWithAI = async (messages: ChatMessage[]): Promise<string | null> => {
    if (!OPENROUTER_API_KEY) {
        return null;
    }

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : '',
                'X-Title': 'Ryaion Finance',
            },
            body: JSON.stringify({
                model: MODEL,
                messages,
                max_tokens: 500,
                temperature: 0.7,
            }),
        });

        if (!response.ok) {
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content ?? null;
    } catch (error) {
        console.warn('AI Chat request failed, using local fallback:', error);
        return null;
    }
};

export const analyzeStock = async (symbol: string): Promise<OracleAnalysis> => {
    const cleanSymbol = symbol.trim().toUpperCase();
    if (!OPENROUTER_API_KEY) {
        return buildLocalStockAnalysis(cleanSymbol);
    }

    const marketContext = await getMarketContext();
    const systemPrompt = `You are Rya, a professional financial analyst AI specializing in Indian equities. Your analysis is data-driven, concise, and actionable.

${marketContext}

Rules:
- Use professional financial terminology
- Be direct and confident in your assessments
- Focus on Indian market context (NSE/BSE, Nifty 50, Sensex)
- No emojis or casual language
- Provide clear, actionable insights
- Reference the live market data provided above when relevant`;

    const userPrompt = `Analyze the Indian stock ${cleanSymbol}. Consider the current market conditions. Respond ONLY with valid JSON in this exact format:
{
  "verdict": "BUY" or "SELL" or "WATCH",
  "riskScore": "LOW" or "MED" or "HIGH",
  "summary": "One paragraph professional analysis (max 100 words)",
  "signals": ["Signal 1", "Signal 2", "Signal 3"]
}`;

    const response = await chatWithAI([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
    ]);

    if (!response) {
        return buildLocalStockAnalysis(cleanSymbol);
    }

    try {
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            return {
                verdict: parsed.verdict || 'WATCH',
                riskScore: parsed.riskScore || 'MED',
                summary: parsed.summary || 'Analysis unavailable.',
                signals: Array.isArray(parsed.signals) ? parsed.signals : [],
                mode: 'ai',
            };
        }
    } catch (error) {
        console.warn('Stock analysis JSON parse failed, using local fallback:', error);
    }

    return buildLocalStockAnalysis(cleanSymbol);
};

export const askRya = async (question: string, context: ChatMessage[] = []): Promise<string> => {
    if (!OPENROUTER_API_KEY) {
        return buildLocalChatReply(question);
    }

    const marketContext = await getMarketContext();
    const systemPrompt = `You are Rya, a professional financial advisor AI for Ryaion, an Indian stock market intelligence platform.

${marketContext}

Your communication style:
- Professional and articulate
- Direct and confident without hedging
- No emojis or casual slang
- Concise responses (2-4 sentences unless explaining complex concepts)
- Use proper financial terminology
- Reference the live market data above when answering questions about current prices or market conditions`;

    const messages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        ...context.slice(-6),
        { role: 'user', content: question },
    ];

    const reply = await chatWithAI(messages);
    return reply ?? buildLocalChatReply(question);
};
