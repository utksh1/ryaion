import { useEffect, useId, useRef } from "react";

interface TradingViewChartProps {
    symbol: string;
}

interface TradingViewNamespace {
    widget: new (config: Record<string, unknown>) => unknown;
}

declare global {
    interface Window {
        TradingView?: TradingViewNamespace;
    }
}

export function TradingViewChart({ symbol }: TradingViewChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const reactId = useId().replace(/:/g, '');

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const containerId = `tv-chart-${symbol.toLowerCase()}-${reactId}`;
        container.id = containerId;

        const loadWidget = () => {
            if (window.TradingView && containerRef.current) {
                new window.TradingView.widget({
                    autosize: true,
                    symbol: `NSE:${symbol.toUpperCase()}`,
                    interval: "D",
                    timezone: "Asia/Kolkata",
                    theme: "dark",
                    style: "1",
                    locale: "en",
                    toolbar_bg: "#131722",
                    enable_publishing: false,
                    hide_side_toolbar: false,
                    allow_symbol_change: true,
                    container_id: containerId,
                    studies: [
                        "MASimple@tv-basicstudies",
                        "RSI@tv-basicstudies",
                        "MACD@tv-basicstudies",
                    ],
                    show_popup_button: true,
                    popup_width: "1000",
                    popup_height: "650",
                });
            }
        };

        if (!window.TradingView) {
            const existingScript = document.querySelector<HTMLScriptElement>('script[data-tv-script="true"]');
            if (existingScript) {
                existingScript.addEventListener('load', loadWidget, { once: true });
            } else {
                const script = document.createElement('script');
                script.src = 'https://s3.tradingview.com/tv.js';
                script.async = true;
                script.dataset.tvScript = 'true';
                script.onload = loadWidget;
                document.head.appendChild(script);
            }
        } else {
            loadWidget();
        }

        return () => {
            container.innerHTML = "";
        };
    }, [symbol, reactId]);

    return (
        <div
            ref={containerRef}
            className="tradingview-widget-container"
            style={{ height: "100%", width: "100%" }}
        />
    );
}
