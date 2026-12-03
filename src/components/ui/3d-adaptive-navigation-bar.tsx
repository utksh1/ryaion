import React, { useState, useRef, useEffect } from 'react';
import { motion, useSpring, AnimatePresence } from 'framer-motion';

interface NavItem {
    label: string;
    id: string;
}

/**
 * 3D Adaptive Navigation Pill
 * Smart navigation with responsive sizing and hover/click expansion
 */
export const PillBase: React.FC<{
    activeSection: string;
    onSectionClick: (id: string) => void;
    isLoggedIn?: boolean;
}> = ({ activeSection, onSectionClick, isLoggedIn = false }) => {
    const [expanded, setExpanded] = useState(false);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [expandedWidth, setExpandedWidth] = useState(() =>
        typeof window !== 'undefined' ? Math.min(540, Math.max(290, window.innerWidth - 32)) : 540
    );

    const navRef = useRef<HTMLElement>(null);
    const collapseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const navItems: NavItem[] = [
        { label: 'Matrix', id: 'matrix' },
        { label: 'Oracle', id: 'oracle' },
        { label: 'Arena', id: 'arena' },
        { label: 'Vault', id: 'vault' },
        isLoggedIn ? { label: 'Settings', id: 'settings' } : { label: 'Login', id: 'login' },
    ];

    const pillWidth = useSpring(132, { stiffness: 220, damping: 25, mass: 1 });

    useEffect(() => {
        const updateWidth = () => {
            setExpandedWidth(Math.min(540, Math.max(290, window.innerWidth - 32)));
        };
        window.addEventListener('resize', updateWidth);
        return () => window.removeEventListener('resize', updateWidth);
    }, []);

    useEffect(() => {
        pillWidth.set(expanded ? expandedWidth : 132);
    }, [expanded, expandedWidth, pillWidth]);

    const openPill = () => {
        if (collapseTimeoutRef.current) {
            clearTimeout(collapseTimeoutRef.current);
            collapseTimeoutRef.current = null;
        }
        setExpanded(true);
    };

    const scheduleCollapse = (delayMs = 700) => {
        if (collapseTimeoutRef.current) {
            clearTimeout(collapseTimeoutRef.current);
        }
        collapseTimeoutRef.current = setTimeout(() => {
            setExpanded(false);
            collapseTimeoutRef.current = null;
        }, delayMs);
    };

    useEffect(() => {
        const handleOutsideClick = (e: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) {
                if (collapseTimeoutRef.current) {
                    clearTimeout(collapseTimeoutRef.current);
                    collapseTimeoutRef.current = null;
                }
                setExpanded(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            if (collapseTimeoutRef.current) {
                clearTimeout(collapseTimeoutRef.current);
            }
        };
    }, []);

    const handleSectionClick = (sectionId: string) => {
        setIsTransitioning(true);
        onSectionClick(sectionId);
        if (collapseTimeoutRef.current) {
            clearTimeout(collapseTimeoutRef.current);
            collapseTimeoutRef.current = null;
        }
        setExpanded(false);
        setTimeout(() => {
            setIsTransitioning(false);
        }, 350);
    };

    const activeItem = navItems.find((item) => item.id === activeSection) ?? navItems[0];

    return (
        <motion.nav
            ref={navRef}
            onMouseEnter={openPill}
            onMouseLeave={() => scheduleCollapse(700)}
            onClick={() => {
                if (!expanded) openPill();
            }}
            className="relative rounded-full backdrop-blur-2xl cursor-pointer"
            style={{
                width: pillWidth,
                height: '52px',
                background: `
          linear-gradient(135deg, 
            rgba(255, 255, 255, 0.08) 0%, 
            rgba(255, 255, 255, 0.03) 15%, 
            rgba(255, 255, 255, 0.01) 30%, 
            rgba(0, 0, 0, 0.2) 45%, 
            rgba(0, 0, 0, 0.4) 60%, 
            rgba(0, 0, 0, 0.6) 75%, 
            rgba(0, 0, 0, 0.7) 90%, 
            rgba(0, 0, 0, 0.8) 100%
          )
        `,
                boxShadow: expanded
                    ? `
            0 10px 40px -10px rgba(0, 0, 0, 0.8),
            0 0 0 1px rgba(255, 255, 255, 0.08),
            inset 0 2px 4px rgba(255, 255, 255, 0.15),
            inset 0 -4px 12px rgba(0, 0, 0, 0.5)
          `
                    : isTransitioning
                      ? `
            0 8px 32px -8px rgba(0, 0, 0, 0.7),
            0 0 0 1px rgba(255, 255, 255, 0.06),
            inset 0 1px 2px rgba(255, 255, 255, 0.1)
          `
                      : `
            0 8px 32px -8px rgba(0, 0, 0, 0.8),
            0 0 0 1px rgba(255, 255, 255, 0.05),
            inset 0 1px 2px rgba(255, 255, 255, 0.08)
          `,
                overflow: 'hidden',
                transition: 'box-shadow 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
        >
            <div
                className="absolute inset-x-0 top-0 rounded-t-full pointer-events-none"
                style={{
                    height: '6px',
                    background:
                        'linear-gradient(180deg, rgba(255, 255, 255, 0.25) 0%, rgba(255, 255, 255, 0.1) 50%, rgba(255, 255, 255, 0) 100%)',
                    filter: 'blur(1px)',
                }}
            />

            <div
                className="absolute inset-0 rounded-full pointer-events-none"
                style={{
                    border: '0.5px solid rgba(255, 255, 255, 0.1)',
                }}
            />

            <div
                className="relative z-10 h-full flex items-center justify-center px-4 md:px-6"
                style={{
                    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "SF Pro", Poppins, sans-serif',
                }}
            >
                {!expanded && (
                    <div className="flex items-center relative">
                        <AnimatePresence mode="wait">
                            {activeItem && (
                                <motion.span
                                    key={activeItem.id}
                                    initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                                    exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                                    transition={{ duration: 0.25, ease: [0.4, 0.0, 0.2, 1] }}
                                    style={{
                                        fontSize: '14.5px',
                                        fontWeight: 680,
                                        color: '#ffffff',
                                        letterSpacing: '0.45px',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {activeItem.label}
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>
                )}

                {expanded && (
                    <div className="flex items-center justify-evenly w-full gap-1">
                        {navItems.map((item, index) => {
                            const isActive = item.id === activeSection;
                            return (
                                <motion.button
                                    key={item.id}
                                    type="button"
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.04, duration: 0.2 }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSectionClick(item.id);
                                    }}
                                    className="relative cursor-pointer transition-all duration-200 px-2 md:px-3.5 py-2 rounded-full"
                                    style={{
                                        fontSize: isActive ? '14px' : '13.5px',
                                        fontWeight: isActive ? 680 : 510,
                                        color: isActive ? '#ffffff' : '#9ca3af',
                                        background: isActive ? 'rgba(255,255,255,0.08)' : 'transparent',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {item.label}
                                </motion.button>
                            );
                        })}
                    </div>
                )}
            </div>
        </motion.nav>
    );
};
