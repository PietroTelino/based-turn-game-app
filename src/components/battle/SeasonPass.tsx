import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buySeasonPass, claimReward } from '@/api/progression';
import type { PassReward } from '@/api/progression';
import { seasonName } from '@/battle/rating';
import { Amount } from '@/components/battle/Currency';
import { useToast } from '@/contexts/ToastContext';
import { useConfirm } from '@/contexts/ConfirmContext';
import { setProgression, useProgression } from '@/hooks/useProgression';

function messageOf(error: unknown): string | undefined {
    return (error as { response?: { data?: { message?: string } } }).response?.data?.message;
}

function Reward({ reward }: { reward: PassReward }) {
    return (
        <span className='bt-pass__reward'>
            <Amount currency='gold' value={reward.gold} />
            {reward.diamonds ? <Amount currency='diamonds' value={reward.diamonds} /> : null}
        </span>
    );
}

/**
 * O passe da temporada: 30 degraus, subidos com a experiência ganha no mês.
 * Cada degrau tem o prêmio gratuito (de todos) e o premium (de quem comprou
 * o passe com diamantes). Só recursos: nada que dê vantagem na batalha.
 */
export function SeasonPass() {
    const { t, i18n } = useTranslation();
    const { showToast } = useToast();
    const { confirm } = useConfirm();
    const progression = useProgression();
    const [busy, setBusy] = useState<string | null>(null);

    if (!progression) return <p className='bt-message'>{t('pass.loading')}</p>;

    const { pass } = progression;
    const intoTier = pass.tier >= pass.tiers.length ? pass.xpPerTier : pass.xp - pass.tier * pass.xpPerTier;
    const ends = new Date(pass.endsAt).toLocaleDateString(i18n.language, { day: '2-digit', month: 'long' });

    async function run(id: string, request: () => ReturnType<typeof claimReward>, done: string) {
        setBusy(id);

        try {
            setProgression(await request());
            showToast(t(done), 'success');
        } catch (error) {
            showToast(messageOf(error) ?? t('errors.genericError'), 'error');
        } finally {
            setBusy(null);
        }
    }

    async function buy() {
        const ok = await confirm({
            title: t('pass.buyTitle'),
            message: t('pass.buyText', { price: pass.price }),
            confirmLabel: t('pass.buyConfirm'),
            variant: 'info',
        });

        if (ok) await run('buy', buySeasonPass, 'pass.bought');
    }

    return (
        <div className='bt-mode bt-pass'>
            <section className='bt-panel bt-pass__head'>
                <div>
                    <h3 className='bt-subtitle'>{t('pass.title', { season: seasonName(pass.season, i18n.language) })}</h3>
                    <p className='bt-panel__text'>{t('pass.lead', { ends })}</p>
                    <div className='bt-pass__bar' role='progressbar' aria-valuemin={0} aria-valuemax={pass.xpPerTier} aria-valuenow={intoTier}>
                        <span style={{ width: `${Math.round((intoTier / pass.xpPerTier) * 100)}%` }} />
                    </div>
                    <p className='bt-pass__progress'>
                        {t('pass.progress', { tier: pass.tier, total: pass.tiers.length, xp: intoTier, need: pass.xpPerTier })}
                    </p>
                </div>
                {pass.premium ? (
                    <p className='bt-pass__owned'>{t('pass.owned')}</p>
                ) : (
                    <button type='button' className='bt-btn bt-btn--big' disabled={busy !== null} onClick={buy}>
                        {t('pass.buy')} <Amount currency='diamonds' value={pass.price} />
                    </button>
                )}
            </section>

            <div className='bt-pass__track' role='list'>
                <div className='bt-pass__labels' aria-hidden='true'>
                    <span>{t('pass.free')}</span>
                    <span>{t('pass.premium')}</span>
                </div>
                {pass.tiers.map((tier) => {
                    const reached = tier.tier <= pass.tier;

                    return (
                        <div key={tier.tier} role='listitem' className={['bt-pass__tier', reached && 'bt-pass__tier--reached'].filter(Boolean).join(' ')}>
                            <span className='bt-pass__number'>{tier.tier}</span>
                            <div className='bt-pass__cell'>
                                <Reward reward={tier.free} />
                                {tier.freeClaimed ? (
                                    <span className='bt-pass__done'>✓</span>
                                ) : (
                                    <button
                                        type='button'
                                        className='bt-btn bt-btn--small'
                                        disabled={!reached || busy !== null}
                                        onClick={() => run(`f${tier.tier}`, () => claimReward({ type: 'pass', tier: tier.tier, track: 'free' }), 'missions.claimed')}
                                    >
                                        {t('missions.claim')}
                                    </button>
                                )}
                            </div>
                            <div className={`bt-pass__cell bt-pass__cell--premium ${pass.premium ? '' : 'bt-pass__cell--locked'}`}>
                                <Reward reward={tier.premium} />
                                {tier.premiumClaimed ? (
                                    <span className='bt-pass__done'>✓</span>
                                ) : (
                                    <button
                                        type='button'
                                        className='bt-btn bt-btn--small'
                                        disabled={!reached || !pass.premium || busy !== null}
                                        onClick={() => run(`p${tier.tier}`, () => claimReward({ type: 'pass', tier: tier.tier, track: 'premium' }), 'missions.claimed')}
                                    >
                                        {pass.premium ? t('missions.claim') : '🔒'}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
