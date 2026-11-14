import { useTranslation } from 'react-i18next';
import { useProgression } from '@/hooks/useProgression';

/** O nível de conta na barra lateral: o número, o título e a barra até o próximo nível. */
export function LevelBadge() {
    const { t } = useTranslation();
    const level = useProgression()?.level;

    if (!level) return null;

    const percent = level.xpForNext ? Math.round((level.xpIntoLevel / level.xpForNext) * 100) : 100;

    return (
        <div className='app-level' title={t('levels.hint', { xp: level.xpIntoLevel, need: level.xpForNext })}>
            <span className='app-level__number'>{level.level}</span>
            <span className='app-level__body'>
                <span className='app-level__head'>
                    <span className='app-level__title'>{t(`levels.titles.${level.title}`)}</span>
                    <span className='app-level__xp'>{level.xpForNext ? t('levels.progress', { xp: level.xpIntoLevel, need: level.xpForNext }) : t('levels.max')}</span>
                </span>
                <span className='app-level__bar' role='progressbar' aria-valuemin={0} aria-valuemax={level.xpForNext} aria-valuenow={level.xpIntoLevel}>
                    <span style={{ width: `${percent}%` }} />
                </span>
            </span>
        </div>
    );
}
