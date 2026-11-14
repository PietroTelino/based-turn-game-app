import { useEffect, useRef } from 'react';

/** Onde o cursor de feitiço vale: as unidades que podem ser alvo. */
const TARGET = '.bt-unit--target';

/**
 * A estrela girando na ponta do cursor de feitiço. Cursor de imagem não
 * anima no navegador, então a estrela é um elemento da tela que segue o
 * mouse enquanto ele está sobre um alvo; a mão continua sendo o cursor
 * (public/cursors/feitico.svg). Fica atrás do cursor e não pega cliques.
 */
export function SpellCursor() {
    const ref = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const star = ref.current;

        if (!star) return;

        const move = (event: PointerEvent) => {
            const over = event.target instanceof Element && event.target.closest(TARGET) !== null;

            star.classList.toggle('bt-spell-star--on', over);
            if (over) star.style.translate = `${event.clientX}px ${event.clientY}px`;
        };
        const hide = () => star.classList.remove('bt-spell-star--on');

        window.addEventListener('pointermove', move, { passive: true });
        window.addEventListener('pointerdown', move, { passive: true });
        document.addEventListener('pointerleave', hide);

        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerdown', move);
            document.removeEventListener('pointerleave', hide);
        };
    }, []);

    return (
        <span ref={ref} className='bt-spell-star' aria-hidden='true'>
            <svg viewBox='-2 -2 4 4'>
                <path d='M0 -1.8 L0.5 -0.5 L1.8 0 L0.5 0.5 L0 1.8 L-0.5 0.5 L-1.8 0 L-0.5 -0.5 Z' />
            </svg>
        </span>
    );
}
