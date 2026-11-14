import { useTranslation } from 'react-i18next';
import { useProgression } from '@/hooks/useProgression';

/** O símbolo do elemento do evento. */
const ELEMENT_GLYPHS: Record<string, string> = { ice: '❄', fire: '🔥', shadow: '☾', light: '☀', nature: '❦' };

/**
 * A faixa do evento da semana: o nome, o bônus de dano do elemento, onde o
 * ouro é multiplicado e quando acaba.
 */
export function EventBanner({ compact = false }: { compact?: boolean }) {
    const { t, i18n } = useTranslation();
    const event = useProgression()?.event;

    if (!event) return null;

    const ends = new Date(event.endsAt).toLocaleDateString(i18n.language, { weekday: 'long', day: '2-digit', month: '2-digit' });

    return (
        <section className={`bt-event bt-event--${event.id} ${compact ? 'bt-event--compact' : ''}`} aria-label={t('events.label')}>
            <span className='bt-event__glyph' aria-hidden='true'>
                {ELEMENT_GLYPHS[event.element] ?? '✦'}
            </span>
            <div className='bt-event__text'>
                <p className='bt-event__name'>{t(`events.items.${event.id}`)}</p>
                <p className='bt-event__rules'>
                    {t('events.rules', {
                        element: t(`events.elements.${event.element}`),
                        percent: Math.round(event.bonus * 100),
                        gold: t(`events.gold.${event.goldMode}`, { times: String(event.goldMultiplier).replace('.', ',') }),
                    })}
                </p>
            </div>
            <span className='bt-event__ends'>{t('events.ends', { date: ends })}</span>
        </section>
    );
}
