'use client';

import { useRef } from 'react';

interface PowerBarProps {
    power: number;
    onPowerChange?: (power: number) => void;
    disabled?: boolean;
}

export default function PowerBar({ power, onPowerChange, disabled = false }: PowerBarProps) {
    const percentage = Math.round(power * 100);
    const barRef = useRef<HTMLDivElement>(null);

    const getColor = () => {
        if (power < 0.3) return 'from-green-400 to-green-500';
        if (power < 0.6) return 'from-yellow-400 to-yellow-500';
        if (power < 0.85) return 'from-orange-400 to-orange-500';
        return 'from-red-400 to-red-500';
    };

    const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (disabled || !onPowerChange || !barRef.current) return;

        const rect = barRef.current.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const newPower = Math.max(0, Math.min(1, clickX / rect.width));
        onPowerChange(newPower);
    };

    const handleBarDrag = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.buttons !== 1 || disabled || !onPowerChange || !barRef.current) return;

        const rect = barRef.current.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const newPower = Math.max(0, Math.min(1, clickX / rect.width));
        onPowerChange(newPower);
    };

    return (
        <div className="flex items-center gap-3 bg-gray-800/80 backdrop-blur-sm rounded-full px-4 py-2">
            <span className="text-white text-sm font-medium">力度:</span>
            <div
                ref={barRef}
                className={`relative w-32 h-4 bg-gray-700 rounded-full overflow-hidden ${!disabled && onPowerChange ? 'cursor-pointer' : ''}`}
                onClick={handleBarClick}
                onMouseMove={handleBarDrag}
            >
                <div
                    className={`absolute left-0 top-0 h-full bg-gradient-to-r ${getColor()} transition-all duration-100 rounded-full pointer-events-none`}
                    style={{ width: `${percentage}%` }}
                />
                {/* Divisions */}
                <div className="absolute inset-0 flex pointer-events-none">
                    {[25, 50, 75].map(pos => (
                        <div
                            key={pos}
                            className="absolute top-0 bottom-0 w-px bg-gray-600"
                            style={{ left: `${pos}%` }}
                        />
                    ))}
                </div>
            </div>
            <span className="text-white text-sm font-bold w-12 text-right">{percentage}%</span>
        </div>
    );
}
