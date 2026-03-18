import { GameState, CardLetter, GAME_CONSTANTS } from './gameTypes';

export interface Trophy {
    id: string;
    name: string;
    description: string;
    earned: boolean;
    earnedDate?: string;
}

const TROPHY_LIST: Trophy[] = [
    { id: 'blitz', name: '電光石火 (Blitz Winner)', description: '3ターン以内に勝利する', earned: false },
    { id: 'pacifist', name: '平和主義者 (Pacifist)', description: '「召喚」を一回も行わずに勝利する', earned: false },
    { id: 'warrior', name: '純粋な戦士 (Pure Warrior)', description: '「エフェクト」を一回も使わずに勝利する', earned: false },
    { id: 'perfect', name: '完全無欠 (Perfect Health)', description: '自LP 10000 で勝利する', earned: false },
    { id: 'comeback', name: '逆転の覇者 (Comeback King)', description: 'LP 1000 以下の状態から勝利する', earned: false },
    { id: 'collector', name: '蒐集家 (Collector)', description: `手札が上限（${GAME_CONSTANTS.MAX_HAND_SIZE}枚）の状態で勝利する`, earned: false },
    { id: 'swarm', name: '軍団長 (Uni Swarm)', description: '自分のUniが5体すべてのスロットを埋めた状態で勝利する', earned: false },
    { id: 'destroyer', name: '手札破壊者 (Hand Destroyer)', description: '相手の手札が0枚の状態で勝利する', earned: false },
    { id: 'leisurely', name: '悠長勢 (Leisurely Force)', description: '10ターン以上で勝利する', earned: false },
    { id: 'last_stand', name: '背水の陣 (Last Stand)', description: '自分の山札が0枚の状態で勝利する', earned: false },
    { id: 'no_bones', name: '骨まで残さず (Leaving No Bones)', description: '相手の山札・手札がともに0枚の状態で勝利する', earned: false },
];

const STORAGE_KEY = 'alphabet_card_trophies';

export function getTrophies(): Trophy[] {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return TROPHY_LIST;

        const earnedIds = JSON.parse(stored);
        if (!earnedIds || typeof earnedIds !== 'object' || Array.isArray(earnedIds)) return TROPHY_LIST;

        return TROPHY_LIST.map(t => ({
            ...t,
            earned: !!earnedIds[t.id],
            earnedDate: earnedIds[t.id]
        }));
    } catch (e) {
        console.error('Failed to load trophies:', e);
        return TROPHY_LIST;
    }
}

export function saveTrophies(earnedTrophies: Trophy[]) {
    try {
        const earnedData: Record<string, string> = {};
        earnedTrophies.filter(t => t.earned).forEach(t => {
            earnedData[t.id] = t.earnedDate || new Date().toISOString();
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(earnedData));
    } catch (e) {
        console.error('Failed to save trophies:', e);
    }
}

export function checkAchievements(state: GameState, winnerId: 'player1' | 'player2'): Trophy[] {
    if (winnerId !== 'player1') return []; // Only award to human player

    const player = state.player1;
    const opponent = state.player2;
    const stats = state.matchStats.player1;
    const currentTrophies = getTrophies();
    const newlyEarned: Trophy[] = [];

    const check = (id: string, condition: boolean) => {
        const trophy = currentTrophies.find(t => t.id === id);
        if (trophy && !trophy.earned && condition) {
            trophy.earned = true;
            trophy.earnedDate = new Date().toLocaleString();
            newlyEarned.push(trophy);
        }
    };

    // 1. Blitz Winner: 3 turns or less
    check('blitz', state.turn <= 3);

    // 2. Pacifist: No summons
    check('pacifist', stats.summonsUsed === 0);

    // 3. Pure Warrior: No effects
    check('warrior', stats.effectsUsed === 0);

    // 4. Perfect Health: 10000 LP
    check('perfect', player.life >= 10000);

    // 5. Comeback King: Min life <= 1000
    check('comeback', stats.minLife <= 1000);

    // 6. Collector: Max hand size
    check('collector', player.hand.length >= GAME_CONSTANTS.MAX_HAND_SIZE);

    // 7. Uni Swarm: 5 Uni
    check('swarm', player.unis.length === 5);

    // 8. Hand Destroyer: Opponent hand 0
    check('destroyer', opponent.hand.length === 0);

    // 9. Leisurely Force: 10+ turns
    check('leisurely', state.turn >= 10);

    // 10. Last Stand: Own deck 0
    check('last_stand', player.deck.length === 0);

    // 11. Leaving No Bones: Opponent deck & hand 0
    check('no_bones', opponent.deck.length === 0 && opponent.hand.length === 0);

    if (newlyEarned.length > 0) {
        saveTrophies(currentTrophies);
    }

    return newlyEarned;
}
