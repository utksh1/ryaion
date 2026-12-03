import { useState, useRef, useEffect } from "react";
import { GlassCard } from "../ui/GlassCard";
import { X, Send, Bot, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { askRya, type ChatMessage } from "../../services/aiService";

interface Message {
    id: number;
    text: string;
    sender: 'user' | 'rya';
}

export const AskRya = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([
        { id: 1, text: "I'm Rya. Market's open, what's the move?", sender: 'rya' },
    ]);
    const [inputValue, setInputValue] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isOpen]);

    const toChatContext = (history: Message[]): ChatMessage[] => {
        return history.slice(-8).map((m) => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            content: m.text,
        }));
    };

    const handleSend = async () => {
        const prompt = inputValue.trim();
        if (!prompt || isLoading) return;

        const userMsg: Message = { id: Date.now(), text: prompt, sender: 'user' };
        const contextMessages = toChatContext(messages);
        setMessages((prev) => [...prev, userMsg]);
        setInputValue("");
        setIsLoading(true);

        try {
            const response = await askRya(prompt, contextMessages);
            const ryaMsg: Message = {
                id: Date.now() + 1,
                text: response,
                sender: 'rya',
            };
            setMessages((prev) => [...prev, ryaMsg]);
        } catch {
            const errorMsg: Message = {
                id: Date.now() + 1,
                text: "Connection issues right now. Try again in a moment.",
                sender: 'rya',
            };
            setMessages((prev) => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed bottom-20 md:bottom-8 right-6 z-50 flex flex-col items-end pointer-events-none">
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="pointer-events-auto mb-4 w-[330px] md:w-[400px]"
                    >
                        <GlassCard className="flex flex-col h-[480px] border-lavender/30 shadow-[0_0_50px_rgba(105,104,166,0.2)] bg-black/75 backdrop-blur-xl">
                            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-black/40">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 bg-green-400 rounded-full animate-ping" />
                                    <span className="font-bricolage font-bold text-lavender">ASK RYA</span>
                                    <span className="text-[10px] text-gray-500 font-mono">AI POWERED</span>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close Ask Rya"
                                    onClick={() => setIsOpen(false)}
                                    className="text-gray-400 hover:text-white cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white/[0.02]">
                                {messages.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                                    >
                                        <div
                                            className={`max-w-[82%] p-3 rounded-xl text-sm ${
                                                msg.sender === 'user'
                                                    ? 'bg-lavender text-white rounded-br-none'
                                                    : 'bg-white/10 text-gray-200 rounded-bl-none border border-white/5'
                                            }`}
                                        >
                                            {msg.text}
                                        </div>
                                    </div>
                                ))}
                                {isLoading && (
                                    <div className="flex justify-start">
                                        <div className="bg-white/10 p-3 rounded-xl rounded-bl-none border border-white/5">
                                            <Loader2 size={16} className="animate-spin text-lavender" />
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            <div className="p-4 border-t border-white/10 bg-black/40 flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Ask about RELIANCE, NIFTY50..."
                                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-lavender/50 text-white"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && void handleSend()}
                                    disabled={isLoading}
                                />
                                <button
                                    type="button"
                                    onClick={() => void handleSend()}
                                    disabled={isLoading}
                                    className="p-2 bg-lavender text-white rounded-lg hover:bg-[#5a5996] transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                                </button>
                            </div>
                        </GlassCard>
                    </motion.div>
                )}
            </AnimatePresence>

            <motion.button
                type="button"
                aria-label="Toggle Ask Rya assistant"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setIsOpen(!isOpen)}
                className="pointer-events-auto w-14 h-14 rounded-full bg-lavender text-white flex items-center justify-center shadow-[0_0_20px_rgba(105,104,166,0.6)] border-2 border-white/10 hover:border-white/30 z-50 relative cursor-pointer"
            >
                {isOpen ? <X size={24} /> : <Bot size={28} />}
                {!isOpen && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-black animate-pulse" />
                )}
            </motion.button>
        </div>
    );
};
