import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buyCharacter } from '@/api/progression';
import type { Currency } from '@/api/progression';
import { CharacterArt } from '@/components/battle/CharacterArt';
import { Amount } from '@/components/battle/Currency';
import { useConfirm } from '@/contexts/ConfirmContext';
import { setProgression, useProgression } from '@/hooks/useProgression';
import type { Character } from '@/types/battle';

/**
 * A loja: o único jeito de conseguir os personagens que não são iniciais,
 * cada um com o preço em ouro e em diamantes (os da rotação da semana dá
 * para jogar de graça até segunda). Comprar pede confirmação. Embaixo, os
 * pacotes de diamantes, ainda sem pagamento ("em breve").
 */
export function Shop({ characters }: { characters: Character[] }) {
    const { t, i18n } = useTranslation();
    const { confirm } = useConfirm();
    const progression = useProgression();
    const [buying, setBuying] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    if (!progression) return <p className='bt-message'>{t('shop.loading')}</p>;

    const rotation = progression.rotation.characterIds;
    const rotationNames = rotation.map((id) => characters.find((c) => c.id === id)?.name ?? id).join(', ');
    const rotationEnds = new Date(progression.rotation.endsAt).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
    const money = (cents: number) => (cents / 100).toLocaleString(i18n.language, { style: 'currency', currency: 'BRL' });

    async function buy(characterId: string, currency: Currency, price: number) {
        const name = characters.find((c) => c.id === characterId)?.name ?? characterId;
        const ok = await confirm({
            title: t('shop.confirmTitle', { name }),
            message: t('shop.confirmMessage', { name, price: price.toLocaleString(), currency: t(`progression.${currency}`) }),
            confirmLabel: t('shop.buy'),
            variant: 'info',
        });

        if (!ok) return;

        setBuying(characterId);
        setError(null);

        try {
            setProgression(await buyCharacter(characterId, currency));
        } catch (err) {
            const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
            setError(message ?? t('shop.error'));
        } finally {
            setBuying(null);
        }
    }

    return (
        <div className='bt-mode bt-shop'>
            <div className='bt-shop__wallet'>
                <span>{t('shop.balance')}</span>
                <Amount currency='gold' value={progression.gold} />
                <Amount currency='diamonds' value={progression.diamonds} />
            </div>
            {error && <p className='bt-message bt-message--error'>{error}</p>}
            {rotation.length > 0 && <p className='bt-shop__rotation'>{t('shop.rotation', { names: rotationNames, date: rotationEnds })}</p>}
            <ul className='bt-shop__grid'>
                {progression.shop.map((item) => {
                    const character = characters.find((c) => c.id === item.characterId);

                    if (!character) return null;

                    return (
                        <li key={item.characterId} className={`bt-shop__item ${item.owned ? 'bt-shop__item--owned' : ''}`}>
                            {!item.owned && rotation.includes(item.characterId) && <span className='bt-shop__free'>{t('shop.freeThisWeek')}</span>}
                            <span className='bt-shop__art'>
                                <CharacterArt characterId={character.id} kind='card' className='bt-shop__sprite' />
                            </span>
                            <h3 className='bt-shop__name'>{character.name}</h3>
                            <p className='bt-shop__role'>{t(`play.roles.${character.role}`)}</p>
                            {item.owned ? (
                                <p className='bt-shop__owned'>{t('shop.owned')}</p>
                            ) : (
                                <div className='bt-shop__buttons'>
                                    {(['gold', 'diamonds'] as const).map((currency) => (
                                        <button
                                            key={currency}
                                            type='button'
                                            className={`bt-btn bt-shop__buy bt-shop__buy--${currency}`}
                                            disabled={buying !== null || progression[currency] < item[currency]}
                                            onClick={() => buy(item.characterId, currency, item[currency])}
                                            title={progression[currency] < item[currency] ? t(`shop.notEnough.${currency}`) : undefined}
                                        >
                                            <Amount currency={currency} value={item[currency]} />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
            <h3 className='bt-shop__section'>{t('shop.packs.title')}</h3>
            <p className='bt-shop__soon'>{t('shop.packs.soon')}</p>
            <ul className='bt-shop__grid bt-shop__grid--packs'>
                {progression.diamondPacks.map((pack) => (
                    <li key={pack.id} className='bt-shop__item bt-shop__pack'>
                        <span className='bt-shop__pack-icon' aria-hidden='true'>
                            💎
                        </span>
                        <h3 className='bt-shop__name'>{t(`shop.packs.items.${pack.id}`)}</h3>
                        <Amount currency='diamonds' value={pack.diamonds} />
                        {pack.bonus > 0 && <p className='bt-shop__bonus'>{t('shop.packs.bonus', { count: pack.bonus })}</p>}
                        <div className='bt-shop__buttons'>
                            <button type='button' className='bt-btn bt-shop__buy' disabled={!pack.available} title={pack.available ? undefined : t('shop.packs.soon')}>
                                {pack.available ? money(pack.priceCents) : t('shop.packs.comingSoon', { price: money(pack.priceCents) })}
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
