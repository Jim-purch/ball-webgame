'use client';

interface PowerBarProps {
    power: number;
}

export default function PowerBar({ power }: PowerBarProps) {
    const percentage = Math.round(power * 100);

    const getColor = () => {
        if (power < 0.3) return 'from-green-400 to-green-500';
        if (power < 0.6) return 'from-yellow-400 to-yellow-500';
        if (power < 0.85) return 'from-orange-400 to-orange-500';
        return 'from-red-400 to-red-500';
    };

    return (
        <div className="flex items-center gap-3 bg-gray-800/80 backdrop-blur-sm rounded-full px-4 py-2">
            <span className="text-white text-sm font-medium">力度:</span>
            <div className="relative w-32 h-4 bg-gray-700 rounded-full overflow-hidden">
                <div
                    className={`absolute left-0 top-0 h-full bg-gradient-to-r ${getColor()} transition-all duration-100 rounded-full`}
                    style={{ width: `${percentage}%` }}
                />
                {/* Divisions */}
                <div className="absolute inset-0 flex">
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
