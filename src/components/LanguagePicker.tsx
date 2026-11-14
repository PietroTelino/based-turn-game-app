import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const LANGUAGES = [
    { code: 'pt-BR', flag: '🇧🇷', label: 'Português' },
    { code: 'en', flag: '🇺🇸', label: 'English' },
];

/**
 * A escolha de idioma da barra lateral. A lista do <select> nativo é do
 * sistema e ignora o cursor do jogo; esta é desenhada pela página, então a
 * manopla aparece também sobre as opções. Funciona com teclado: setas,
 * Enter e Esc.
 */
export function LanguagePicker() {
    const { i18n } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const [active, setActive] = useState(0);
    const rootRef = useRef<HTMLDivElement>(null);
    const current = LANGUAGES.find((language) => language.code === i18n.language) ?? LANGUAGES[0]!;

    // Clicar fora fecha a lista.
    useEffect(() => {
        if (!isOpen) return;

        const close = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
        };

        document.addEventListener('pointerdown', close);

        return () => document.removeEventListener('pointerdown', close);
    }, [isOpen]);

    function open() {
        setActive(Math.max(0, LANGUAGES.indexOf(current)));
        setIsOpen(true);
    }

    function choose(code: string) {
        i18n.changeLanguage(code);
        localStorage.setItem('language', code);
        setIsOpen(false);
    }

    function onKeyDown(event: React.KeyboardEvent) {
        if (!isOpen) {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
                event.preventDefault();
                open();
            }

            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            setIsOpen(false);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => (index + (event.key === 'ArrowDown' ? 1 : LANGUAGES.length - 1)) % LANGUAGES.length);
        } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            choose(LANGUAGES[active]!.code);
        }
    }

    return (
        <div ref={rootRef} className='app-lang'>
            <button
                type='button'
                className='app-sidebar__select app-lang__button'
                aria-haspopup='listbox'
                aria-expanded={isOpen}
                onClick={() => (isOpen ? setIsOpen(false) : open())}
                onKeyDown={onKeyDown}
            >
                {current.flag} {current.label}
            </button>
            {isOpen && (
                <ul className='app-lang__list' role='listbox' aria-activedescendant={`app-lang-${LANGUAGES[active]!.code}`}>
                    {LANGUAGES.map((language, index) => (
                        <li
                            key={language.code}
                            id={`app-lang-${language.code}`}
                            role='option'
                            aria-selected={language.code === current.code}
                            className={['app-lang__option', index === active && 'app-lang__option--active', language.code === current.code && 'app-lang__option--current']
                                .filter(Boolean)
                                .join(' ')}
                            onPointerEnter={() => setActive(index)}
                            onClick={() => choose(language.code)}
                        >
                            {language.flag} {language.label}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
