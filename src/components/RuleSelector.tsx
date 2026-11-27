
import React, { useState } from 'react';
import { GameType, RuleSet, RULE_PRESETS, getRuleSet, getDefaultRuleSet } from '@/lib/rules';

interface RuleSelectorProps {
    gameType: GameType;
    onSelect: (ruleSet: RuleSet) => void;
    currentRuleSetId?: string;
}

export function RuleSelector({ gameType, onSelect, currentRuleSetId }: RuleSelectorProps) {
    // Filter presets for this game type
    const availablePresets = RULE_PRESETS.filter(p => p.gameType === gameType);
    const [selectedId, setSelectedId] = useState(currentRuleSetId || getDefaultRuleSet(gameType).id);

    const handleSelect = (id: string) => {
        setSelectedId(id);
        onSelect(getRuleSet(id));
    };

    return (
        <div className="bg-slate-800 p-6 rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-4">Game Rules</h3>

            <div className="space-y-4">
                {availablePresets.map(preset => (
                    <div
                        key={preset.id}
                        onClick={() => handleSelect(preset.id)}
                        className={`p-4 rounded cursor-pointer transition-all border-2 ${selectedId === preset.id
                                ? 'border-blue-500 bg-slate-700'
                                : 'border-transparent bg-slate-900 hover:bg-slate-750 hover:border-slate-600'
                            }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-white">{preset.name}</span>
                            {selectedId === preset.id && (
                                <span className="text-blue-400 text-sm">Selected</span>
                            )}
                        </div>
                        <p className="text-sm text-slate-400">{preset.description}</p>

                        {/* Detailed config preview */}
                        {selectedId === preset.id && (
                            <div className="mt-3 pt-3 border-t border-slate-600 text-xs text-slate-300 space-y-1">
                                {preset.gameType === 'eight-ball' && (
                                    <>
                                        <div>• Foul on Scratch: <span className="text-white">{(preset.config as any).foulOnScratch}</span></div>
                                        <div>• Loss on 8-Ball Scratch: <span className="text-white">{(preset.config as any).lossOnEightBallScratch ? 'Yes' : 'No'}</span></div>
                                        <div>• Call Shot: <span className="text-white">{(preset.config as any).callShot ? 'Required' : 'No'}</span></div>
                                    </>
                                )}
                                {preset.gameType === 'nine-ball' && (
                                    <>
                                        <div>• Push Out: <span className="text-white">{(preset.config as any).pushOutAllowed ? 'Allowed' : 'No'}</span></div>
                                        <div>• 3-Foul Rule: <span className="text-white">{(preset.config as any).threeFoulPenalty === 'loss' ? 'Loss of Game' : 'None'}</span></div>
                                    </>
                                )}
                                {preset.gameType === 'snooker' && (
                                    <>
                                        <div>• Foul & Miss: <span className="text-white">{(preset.config as any).foulAndAMiss ? 'Yes' : 'No'}</span></div>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
