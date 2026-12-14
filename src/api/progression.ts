import { api } from './client';

export type Currency = 'gold' | 'diamonds';

export interface AchievementReward {
    gold?: number;
    diamonds?: number;
}

export interface Achievement {
    id: string;
    metric: 'wins' | 'played' | 'winsHard' | 'campaign' | 'campaignHard' | 'pvpWins' | 'rankedWins' | 'characterWins';
    characterId: string | null;
    goal: number;
    progress: number;
    completed: boolean;
    completedAt: string | null;
    reward: AchievementReward;
}

export interface ShopItem {
    characterId: string;
    gold: number;
    diamonds: number;
    owned: boolean;
}

export interface Mission {
    id: string;
    metric: 'play' | 'win' | 'winRole' | 'winHard' | 'winCampaign' | 'winTower' | 'playVersus' | 'winVersus' | 'playRanked';
    /** Nas missões de categoria: qual (mage, support...). */
    role: string | null;
    goal: number;
    progress: number;
    reward: { gold: number; diamonds: number };
    claimed: boolean;
}

export interface Stars {
    total: number;
    max: number;
    /** Estrelas de cada fase, pelo número da fase. */
    byStage: Record<string, number>;
    chests: { at: number; gold: number; diamonds: number; claimed: boolean }[];
}

/** Pacote de diamantes. `available` falso: a compra ainda não existe ("em breve"). */
export interface DiamondPack {
    id: string;
    diamonds: number;
    bonus: number;
    /** Preço em reais, em centavos. */
    priceCents: number;
    available: boolean;
}

/** Os personagens que o jogador pode usar: os dele e os da rotação da semana. */
export function playableOf(progression: Progression): string[] {
    return [...new Set([...progression.owned, ...progression.rotation.characterIds])];
}

/** Saldo, personagens do jogador, conquistas, missões, estrelas e a loja. */
export interface Progression {
    gold: number;
    diamonds: number;
    starters: string[];
    owned: string[];
    /** Personagens da loja liberados de graça nesta semana: dá para jogar sem comprar. */
    rotation: { characterIds: string[]; endsAt: string };
    achievements: Achievement[];
    shop: ShopItem[];
    diamondPacks: DiamondPack[];
    missions: { daily: Mission[]; weekly: Mission[]; dailyResetsAt: string; weeklyResetsAt: string };
    stars: Stars;
    login: DailyLogin;
    level: AccountLevel;
    event: WeeklyEvent;
    pass: SeasonPass;
}

/** O nível de conta. */
export interface AccountLevel {
    level: number;
    xp: number;
    xpIntoLevel: number;
    /** Quanto o nível atual pede para chegar ao próximo (0 no nível máximo). */
    xpForNext: number;
    /** O título do nível (levels.titles.<id>). */
    title: string;
}

/** O evento da semana: bônus de dano de um elemento e ouro multiplicado num modo. */
export interface WeeklyEvent {
    id: string;
    element: string;
    bonus: number;
    goldMode: 'tower' | 'campaign' | 'pvp' | 'quick' | 'all';
    goldMultiplier: number;
    endsAt: string;
}

export interface PassReward {
    gold: number;
    diamonds: number;
}

/** O passe da temporada (mês): degraus pela experiência ganha no mês. */
export interface SeasonPass {
    season: string;
    endsAt: string;
    xp: number;
    tier: number;
    xpPerTier: number;
    premium: boolean;
    price: number;
    tiers: { tier: number; free: PassReward; premium: PassReward; freeClaimed: boolean; premiumClaimed: boolean }[];
}

/** Compra o passe premium da temporada com diamantes. */
export async function buySeasonPass(): Promise<Progression> {
    const { data } = await api.post<Progression>('/progression/pass/premium');
    return data;
}

/** O prêmio do login diário: a sequência de 7 dias e onde o jogador está nela. */
export interface DailyLogin {
    /** O dia da sequência de hoje (1 a 7): o já resgatado, ou o que será resgatado. */
    day: number;
    claimedToday: boolean;
    rewards: { gold: number; diamonds: number }[];
    resetsAt: string;
}

/** Resgata o prêmio do login de hoje. */
export async function claimDailyLogin(): Promise<Progression> {
    const { data } = await api.post<Progression>('/progression/login');
    return data;
}

/** O que dá para resgatar: uma missão do dia ou da semana, ou um baú de estrelas. */
export type ClaimTarget =
    | { type: 'daily' | 'weekly'; id: string }
    | { type: 'chest'; at: number }
    | { type: 'pass'; tier: number; track: 'free' | 'premium' }
    | { type: 'raid' };

export async function claimReward(target: ClaimTarget): Promise<Progression> {
    const { data } = await api.post<Progression>('/progression/claim', target);
    return data;
}

export interface BattleReward {
    gold: number;
    /** A experiência que a batalha deu. */
    xp?: number;
    achievements: string[];
}

export async function getProgression(): Promise<Progression> {
    const { data } = await api.get<Progression>('/progression');
    return data;
}

export async function buyCharacter(characterId: string, currency: Currency): Promise<Progression> {
    const { data } = await api.post<Progression>('/progression/shop', { characterId, currency });
    return data;
}

export async function getBattleReward(battleId: string): Promise<BattleReward> {
    const { data } = await api.get<BattleReward>(`/progression/battles/${battleId}`);
    return data;
}

/** Administrador: dá (ou tira, com número negativo) ouro e diamantes de um jogador. */
export async function grantResources(userId: string, gold: number, diamonds: number): Promise<void> {
    await api.post(`/progression/users/${userId}/grant`, { gold, diamonds });
}
