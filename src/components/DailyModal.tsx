import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getChallenge } from '@/api/battles';
import { claimDailyLogin, claimReward } from '@/api/progression';
import type { Mission } from '@/api/progression';
import { sfx } from '@/audio/sfx';
import { CharacterArt } from '@/components/battle/CharacterArt';
import { EventBanner } from '@/components/battle/EventBanner';
import { Amount } from '@/components/battle/Currency';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { OPEN_DAILY_EVENT, pendingToday } from '@/hooks/dailyModal';
import { setProgression, useProgression } from '@/hooks/useProgression';
import { useTutorialStatus } from '@/hooks/useTutorialStatus';
import type { ChallengeView } from '@/types/battle';
import '@/styles/daily.css';

/** O símbolo de cada tipo de missão, no selo da carta. */
const MISSION_GLYPHS: Record<Mission['metric'], string> = {
    play: '⚔',
    win: '♛',
    winRole: '✦',
    winHard: '☠',
    winCampaign: '⚑',
    winTower: '♜',
    playVersus: '⚔',
    winVersus: '♚',
    playRanked: '♞',
};

/** Telas em que o modal não abre sozinho: no meio de uma partida, ninguém quer ser interrompido. */
const BUSY_PATH = /^\/(battle|room|replay|watch)\//;

function storageKey(userId: string): string {
    return `bt-daily-seen:${userId}:${new Date().toISOString().slice(0, 10)}`;
}

/** Já mostrou hoje nesta sessão do navegador? (sem acesso ao armazenamento, conta como não mostrado). */
function wasSeen(key: string): boolean {
    try {
        return sessionStorage.getItem(key) === '1';
    } catch {
        return false;
    }
}

function markSeen(key: string): void {
    try {
        sessionStorage.setItem(key, '1');
    } catch {
        // Sem armazenamento: o modal pode aparecer de novo nesta sessão, sem problema.
    }
}

function messageOf(error: unknown): string | undefined {
    return (error as { response?: { data?: { message?: string } } }).response?.data?.message;
}

/** Quanto falta para `when`, em "5h 12min". */
function timeLeft(t: (key: string, options?: Record<string, unknown>) => string, when: string): string {
    const minutes = Math.max(0, Math.round((new Date(when).getTime() - Date.now()) / 60000));

    return t('missions.leftHours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/**
 * O modal do dia: a primeira coisa que o jogador vê ao entrar, enquanto
 * houver algo esperando por ele. Mostra o prêmio do login (a sequência de 7
 * dias), as missões do dia e o desafio diário. Abre sozinho uma vez por dia
 * (por sessão do navegador) e também pelo botão "Hoje" da barra lateral.
 */
export function DailyModal() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { user } = useAuth();
    const { showToast } = useToast();
    const progression = useProgression();
    const tutorialDone = useTutorialStatus();
    const [manual, setManual] = useState(false);
    const [closedKey, setClosedKey] = useState<string | null>(null);
    const [challenge, setChallenge] = useState<ChallengeView | null>(null);
    const [busy, setBusy] = useState<string | null>(null);

    const key = user ? storageKey(user.id) : null;
    const pending = pendingToday(progression);
    // Abre sozinho: tutorial feito (antes dele, o tutorial é a prioridade), algo pendente, fora de partida e ainda não visto hoje.
    const autoOpen = !!key && tutorialDone === true && pending > 0 && !BUSY_PATH.test(pathname) && closedKey !== key && !wasSeen(key);
    const isOpen = !!progression && (manual || autoOpen);

    useEffect(() => {
        const open = () => setManual(true);

        window.addEventListener(OPEN_DAILY_EVENT, open);

        return () => window.removeEventListener(OPEN_DAILY_EVENT, open);
    }, []);

    useEffect(() => {
        if (!isOpen) return;

        let cancelled = false;

        getChallenge()
            .then((data) => !cancelled && setChallenge(data))
            .catch(() => undefined);

        return () => {
            cancelled = true;
        };
    }, [isOpen]);

    // Esc fecha.
    useEffect(() => {
        if (!isOpen) return;

        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    });

    if (!isOpen || !progression) return null;

    function close() {
        if (key) {
            markSeen(key);
            setClosedKey(key);
        }
        setManual(false);
    }

    async function run(id: string, request: () => Promise<Parameters<typeof setProgression>[0]>, done: string) {
        setBusy(id);

        try {
            setProgression(await request());
            sfx.play('select');
            showToast(t(done), 'success');
        } catch (error) {
            showToast(messageOf(error) ?? t('errors.genericError'), 'error');
        } finally {
            setBusy(null);
        }
    }

    const { login, missions } = progression;

    return (
        <div className='dm-overlay' role='dialog' aria-modal='true' aria-labelledby='dm-title' onClick={(event) => event.target === event.currentTarget && close()}>
            <div className='dm-panel'>
                <button type='button' className='dm-close' aria-label={t('daily.close')} onClick={close}>
                    ×
                </button>

                <h2 id='dm-title' className='dm-ribbon'>
                    <span>{t('daily.title')}</span>
                </h2>

                {/* O evento da semana. */}
                <div className='dm-event'>
                    <EventBanner compact />
                </div>

                {/* O prêmio do login: a sequência de 7 dias. */}
                <section className='dm-section' aria-label={t('daily.loginTitle')}>
                    <header className='dm-section__head'>
                        <h3 className='dm-section__title'>{t('daily.loginTitle')}</h3>
                        <p className='dm-section__note'>{t('daily.loginNote')}</p>
                    </header>
                    <ol className='dm-streak'>
                        {login.rewards.map((reward, index) => {
                            const day = index + 1;
                            const isToday = day === login.day;
                            const isDone = day < login.day || (isToday && login.claimedToday);

                            return (
                                <li
                                    key={day}
                                    className={['dm-day', isToday && 'dm-day--today', isDone && 'dm-day--done', day === login.rewards.length && 'dm-day--big'].filter(Boolean).join(' ')}
                                >
                                    <span className='dm-day__label'>{t('daily.day', { day })}</span>
                                    <span className='dm-day__chest' aria-hidden='true'>
                                        {isDone ? '✓' : day === login.rewards.length ? '🎁' : '◆'}
                                    </span>
                                    <span className='dm-day__reward'>
                                        <Amount currency='gold' value={reward.gold} />
                                        {reward.diamonds ? <Amount currency='diamonds' value={reward.diamonds} /> : null}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <div className='dm-section__action'>
                        {login.claimedToday ? (
                            <p className='dm-done'>{t('daily.loginDone', { time: timeLeft(t, login.resetsAt) })}</p>
                        ) : (
                            <button type='button' className='bt-btn bt-btn--big' disabled={busy !== null} onClick={() => run('login', claimDailyLogin, 'daily.loginClaimed')}>
                                {t('daily.loginClaim', { day: login.day })}
                            </button>
                        )}
                    </div>
                </section>

                {/* As missões do dia, como cartas. */}
                <section className='dm-section' aria-label={t('missions.daily')}>
                    <header className='dm-section__head'>
                        <h3 className='dm-section__title'>{t('missions.daily')}</h3>
                        <p className='dm-section__note'>{t('missions.resetsIn', { time: timeLeft(t, missions.dailyResetsAt) })}</p>
                    </header>
                    <ul className='dm-cards'>
                        {missions.daily.map((mission) => {
                            const done = mission.progress >= mission.goal;

                            return (
                                <li key={mission.id} className={['dm-card', mission.claimed && 'dm-card--claimed', done && !mission.claimed && 'dm-card--ready'].filter(Boolean).join(' ')}>
                                    <span className='dm-card__reward'>
                                        <Amount currency='gold' value={mission.reward.gold} />
                                        {mission.reward.diamonds ? <Amount currency='diamonds' value={mission.reward.diamonds} /> : null}
                                    </span>
                                    <span className='dm-card__art' aria-hidden='true'>
                                        {MISSION_GLYPHS[mission.metric]}
                                    </span>
                                    <p className='dm-card__text'>
                                        {t(`missions.metric.${mission.metric}`, { count: mission.goal, role: mission.role ? t(`play.roles.${mission.role}`) : '' })}
                                    </p>
                                    {mission.claimed ? (
                                        <span className='dm-card__stamp'>{t('missions.done')}</span>
                                    ) : done ? (
                                        <button
                                            type='button'
                                            className='bt-btn bt-btn--small'
                                            disabled={busy !== null}
                                            onClick={() => run(mission.id, () => claimReward({ type: 'daily', id: mission.id }), 'missions.claimed')}
                                        >
                                            {t('missions.claim')}
                                        </button>
                                    ) : (
                                        <span className='dm-card__progress'>
                                            {mission.progress} / {mission.goal}
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>

                {/* O desafio do dia. */}
                <section className='dm-section dm-challenge' data-arena={challenge?.arena ?? 'muralha'} aria-label={t('challenge.title')}>
                    <div className='dm-challenge__body'>
                        <h3 className='dm-section__title'>{t('challenge.title')}</h3>
                        {challenge ? (
                            <>
                                <p className='dm-section__note'>{t('challenge.lead')}</p>
                                <ul className='dm-challenge__enemies'>
                                    {challenge.enemyTeam.map((id) => (
                                        <li key={id} className='dm-challenge__enemy'>
                                            <CharacterArt characterId={id} kind='face' className='dm-challenge__face' />
                                        </li>
                                    ))}
                                </ul>
                                <p className='dm-challenge__mods'>
                                    {challenge.modifiers.map((id) => t(`tower.modifiers.${id}.name`).replace(':', '')).join(' · ')}
                                </p>
                                <p className='dm-challenge__status'>
                                    {challenge.you ? t('challenge.yourBest', { turns: challenge.you.turns, position: challenge.you.position }) : t('challenge.notYet')}
                                </p>
                            </>
                        ) : (
                            <p className='dm-section__note'>{t('challenge.loading')}</p>
                        )}
                    </div>
                    <div className='dm-challenge__side'>
                        {challenge && !challenge.you && (
                            <span className='dm-challenge__reward'>
                                <Amount currency='gold' value={challenge.reward.gold} />
                                <Amount currency='diamonds' value={challenge.reward.diamonds} />
                            </span>
                        )}
                        <button
                            type='button'
                            className='bt-btn bt-btn--big'
                            onClick={() => {
                                close();
                                navigate('/play/challenge');
                            }}
                        >
                            {t(challenge?.you ? 'challenge.improve' : 'challenge.play')}
                        </button>
                    </div>
                </section>

                <footer className='dm-footer'>
                    <button
                        type='button'
                        className='bt-btn bt-btn--plain'
                        onClick={() => {
                            close();
                            navigate('/play/missions');
                        }}
                    >
                        {t('daily.allMissions')}
                    </button>
                    <button type='button' className='bt-btn' onClick={close}>
                        {t('daily.letsPlay')}
                    </button>
                </footer>
            </div>
        </div>
    );
}
