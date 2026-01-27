export type GameType = 'eight-ball' | 'nine-ball' | 'snooker';

export interface RuleSet {
    id: string;
    name: string;
    description: string;
    gameType: GameType;
    config: GameConfig;
}

export type GameConfig = EightBallConfig | NineBallConfig | SnookerConfig;

export interface EightBallConfig {
    type: 'eight-ball';
    // Foul rules
    foulOnScratch: 'ball-in-hand' | 'kitchen'; // WPA/APA vs Old School
    foulOnAllFouls: 'ball-in-hand' | 'kitchen'; // APA/WPA vs Bar rules

    // 8-Ball specific
    lossOnEightBallScratch: boolean; // APA = true, WPA = false (loss only if pocketed)
    lossOnEightBallFoul: boolean; // Old rules = true, WPA = only if pocketed
    callShot: boolean; // WPA = true, APA = false (slop counts)
    openTableAfterMixedBreak: boolean; // True for almost all, but some variants differ
}

export interface NineBallConfig {
    type: 'nine-ball';
    pushOutAllowed: boolean; // WPA = true, some bar rules = false
    threeFoulPenalty: 'loss' | 'none'; // WPA = loss
}

export interface SnookerConfig {
    type: 'snooker';
    foulAndAMiss: boolean; // Pro = true, Club/Casual = false
    freeBall: boolean; // Standard = true
}

export const RULE_PRESETS: RuleSet[] = [
    // --- 8-Ball Presets ---
    {
        id: 'eight-ball-wpa',
        name: 'WPA Standard (Pro)',
        description: 'World Pool-Billiard Association rules. Call shot, ball-in-hand on fouls.',
        gameType: 'eight-ball',
        config: {
            type: 'eight-ball',
            foulOnScratch: 'ball-in-hand',
            foulOnAllFouls: 'ball-in-hand',
            lossOnEightBallScratch: false,
            lossOnEightBallFoul: false,
            callShot: true,
            openTableAfterMixedBreak: true,
        },
    },
    {
        id: 'eight-ball-apa',
        name: 'APA (League)',
        description: 'American Poolplayers Association. "Slop" counts (except 8-ball), ball-in-hand fouls.',
        gameType: 'eight-ball',
        config: {
            type: 'eight-ball',
            foulOnScratch: 'ball-in-hand',
            foulOnAllFouls: 'ball-in-hand',
            lossOnEightBallScratch: true,
            lossOnEightBallFoul: true, // Only if 8-ball is also pocketed? APA is specific: Scratch on 8 is loss.
            callShot: false,
            openTableAfterMixedBreak: true,
        },
    },
    {
        id: 'eight-ball-chinese',
        name: 'Chinese 8-Ball (Heyball)',
        description: 'Played on a snooker-like table. WPA-style rules with high precision.',
        gameType: 'eight-ball',
        config: {
            type: 'eight-ball',
            foulOnScratch: 'ball-in-hand',
            foulOnAllFouls: 'ball-in-hand',
            lossOnEightBallScratch: false, // Similar to WPA
            lossOnEightBallFoul: false,
            callShot: true,
            openTableAfterMixedBreak: true,
        },
    },
    {
        id: 'eight-ball-pub',
        name: 'Pub / Bar Rules',
        description: 'Casual rules. Scratch in kitchen, no ball-in-hand on open table fouls.',
        gameType: 'eight-ball',
        config: {
            type: 'eight-ball',
            foulOnScratch: 'kitchen',
            foulOnAllFouls: 'kitchen', // Often just loss of turn or kitchen
            lossOnEightBallScratch: true,
            lossOnEightBallFoul: true,
            callShot: true,
            openTableAfterMixedBreak: true,
        },
    },

    // --- 9-Ball Presets ---
    {
        id: 'nine-ball-wpa',
        name: 'WPA Standard',
        description: 'Standard 9-Ball rules. Push out after break, 3-foul rule in effect.',
        gameType: 'nine-ball',
        config: {
            type: 'nine-ball',
            pushOutAllowed: true,
            threeFoulPenalty: 'loss',
        },
    },
    {
        id: 'nine-ball-casual',
        name: 'Casual 9-Ball',
        description: 'Relaxed rules. No push out, no 3-foul penalty.',
        gameType: 'nine-ball',
        config: {
            type: 'nine-ball',
            pushOutAllowed: false,
            threeFoulPenalty: 'none',
        },
    },

    // --- Snooker Presets ---
    {
        id: 'snooker-standard',
        name: 'Standard Snooker',
        description: 'Official rules including "Foul and a Miss".',
        gameType: 'snooker',
        config: {
            type: 'snooker',
            foulAndAMiss: true,
            freeBall: true,
        },
    },
    {
        id: 'snooker-casual',
        name: 'Casual Snooker',
        description: 'Relaxed club rules. No "Foul and a Miss" forced replays.',
        gameType: 'snooker',
        config: {
            type: 'snooker',
            foulAndAMiss: false,
            freeBall: true,
        },
    },
];

export function getRuleSet(id: string): RuleSet {
    return RULE_PRESETS.find(r => r.id === id) || RULE_PRESETS[0];
}

export function getDefaultRuleSet(gameType: GameType): RuleSet {
    const defaultIds: Record<GameType, string> = {
        'eight-ball': 'eight-ball-wpa',
        'nine-ball': 'nine-ball-wpa',
        'snooker': 'snooker-standard',
    };
    return getRuleSet(defaultIds[gameType]);
}
