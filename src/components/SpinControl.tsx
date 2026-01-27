'use client';

import React, { useState, useCallback } from 'react';

interface SpinControlProps {
    spin: { x: number; y: number };
    onSpinChange: (spin: { x: number; y: number }) => void;
    disabled?: boolean;
}

export default function SpinControl({ spin, onSpinChange, disabled = false }: SpinControlProps) {
    const [isDragging, setIsDragging] = useState(false);

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (disabled) return;
        setIsDragging(true);
        updateSpinFromEvent(e);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDragging || disabled) return;
        updateSpinFromEvent(e);
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const updateSpinFromEvent = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const x = ((e.clientX - rect.left) - centerX) / centerX;
        const y = -((e.clientY - rect.top) - centerY) / centerY; // Inverted Y

        // Clamp to circle
        const dist = Math.sqrt(x * x + y * y);
        if (dist > 1) {
            onSpinChange({ x: x / dist, y: y / dist });
        } else {
            onSpinChange({ x, y });
        }
    }, [onSpinChange]);

    const handlePresetClick = (presetX: number, presetY: number) => {
        if (disabled) return;
        onSpinChange({ x: presetX, y: presetY });
    };

    // Position of the hit point indicator
    const indicatorX = 50 + spin.x * 35;
    const indicatorY = 50 - spin.y * 35; // Inverted Y for display

    const getSpinLabel = () => {
        const labels: string[] = [];
        if (spin.y > 0.3) labels.push('跟球');
        if (spin.y < -0.3) labels.push('缩球');
        if (spin.x > 0.3) labels.push('右塞');
        if (spin.x < -0.3) labels.push('左塞');
        return labels.length > 0 ? labels.join(' + ') : '中心';
    };

    return (
        <div className="bg-gray-800/80 backdrop-blur-sm rounded-xl p-3 flex flex-col items-center gap-2">
            <span className="text-white text-xs font-medium">击球点</span>

            <div className="flex items-center gap-3">
                {/* Cue ball representation */}
                <div
                    className={`relative w-20 h-20 rounded-full bg-gradient-to-br from-white via-gray-100 to-gray-300 shadow-lg border-2 border-gray-400 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-crosshair'}`}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                >
                    {/* Grid lines */}
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="absolute w-px h-full bg-gray-400/30" />
                        <div className="absolute w-full h-px bg-gray-400/30" />
                    </div>

                    {/* Hit point indicator */}
                    <div
                        className="absolute w-4 h-4 rounded-full bg-blue-500 border-2 border-white shadow-md transform -translate-x-1/2 -translate-y-1/2 transition-all duration-75"
                        style={{
                            left: `${indicatorX}%`,
                            top: `${indicatorY}%`,
                        }}
                    />

                    {/* Center dot */}
                    <div className="absolute left-1/2 top-1/2 w-1 h-1 rounded-full bg-gray-400 transform -translate-x-1/2 -translate-y-1/2" />
                </div>

                {/* Quick presets - now on the right side */}
                <div className="grid grid-cols-3 gap-1 text-[10px]">
                    <button
                        onClick={() => handlePresetClick(-0.8, 0.8)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        ↖
                    </button>
                    <button
                        onClick={() => handlePresetClick(0, 0.8)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        跟
                    </button>
                    <button
                        onClick={() => handlePresetClick(0.8, 0.8)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        ↗
                    </button>
                    <button
                        onClick={() => handlePresetClick(-0.8, 0)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        左
                    </button>
                    <button
                        onClick={() => handlePresetClick(0, 0)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-green-400"
                        disabled={disabled}
                    >
                        中
                    </button>
                    <button
                        onClick={() => handlePresetClick(0.8, 0)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        右
                    </button>
                    <button
                        onClick={() => handlePresetClick(-0.8, -0.8)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        ↙
                    </button>
                    <button
                        onClick={() => handlePresetClick(0, -0.8)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        缩
                    </button>
                    <button
                        onClick={() => handlePresetClick(0.8, -0.8)}
                        className="px-1 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        disabled={disabled}
                    >
                        ↘
                    </button>
                </div>
            </div>

            {/* Current spin label */}
            <span className="text-yellow-400 text-xs font-medium">
                {getSpinLabel()}
            </span>
        </div>
    );
}
