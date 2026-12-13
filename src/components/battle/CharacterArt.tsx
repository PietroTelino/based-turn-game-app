import { CharacterSprite } from './CharacterSprite';
import type { CSSProperties } from 'react';
import { getArtId, getCharacterArt, getFrameSets, getPoseFrames, hasReturnFrame, pickFrameSet } from './artFiles';
import type { ArtKind, FrameAction } from './artFiles';


interface CharacterArtProps {
    characterId: string;
    kind: ArtKind;
    /** A forma em que a unidade está, se estiver transformada (o urso ou o lobo do Druida). */
    form?: string;
    className?: string;
    /** A ação que a unidade está fazendo agora: toca a sequência de quadros dela, se houver. */
    action?: FrameAction | null;
}

/**
 * A imagem de um personagem. Se ainda não existe ilustração para ele,
 * mostra o desenho de reserva (CharacterSprite) no mesmo lugar.
 */
export function CharacterArt({ characterId, kind, form, className = '', action = null }: CharacterArtProps) {
    const src = getCharacterArt(characterId, kind, form);
    const frameSets = kind === 'figure' && src ? getFrameSets(characterId, form) : null;
    // Poses da transformação e da invocação surgindo (shift-*, rise-*).
    const poses = kind === 'figure' && src ? getPoseFrames(characterId, form) : null;
    const playing = frameSets && action ? pickFrameSet(frameSets, action) : null;

    // Figura animada: a figura parada e, por cima, as poses da transformação e
    // as sequências de quadros de cada ação. Todas ficam carregadas e só a da
    // ação toca; battle.css mostra um quadro de cada vez.
    if (src && (poses?.length || frameSets)) {
        return (
            <span className={`${className} bt-art--figure bt-posed bt-posed--${getArtId(characterId, form)}`} aria-hidden='true'>
                <img src={src} alt='' draggable={false} className='bt-posed__still' />
                {poses?.map(({ pose, src: frame }) => (
                    <img key={pose} src={frame} alt='' draggable={false} className={`bt-posed__pose bt-posed__pose--${pose}`} />
                ))}
                {frameSets &&
                    Object.entries(frameSets).map(([name, frames]) => (
                        <span
                            key={name}
                            className={`bt-frames bt-frames--${name}${name === playing ? ' bt-frames--playing' : ''}${hasReturnFrame(characterId, form, name as FrameAction) ? ' bt-frames--return' : ''}`}
                        >
                            {frames.map((frame, index) => (
                                <img
                                    key={index}
                                    src={frame.src}
                                    alt=''
                                    draggable={false}
                                    className='bt-frames__frame'
                                    style={{ '--start': frame.start, '--length': frame.length } as CSSProperties}
                                />
                            ))}
                        </span>
                    ))}
            </span>
        );
    }

    if (!src) {
        return <CharacterSprite characterId={characterId} className={`${className} bt-art--drawn`} />;
    }

    return <img src={src} alt='' draggable={false} className={`${className} bt-art--${kind}`} />;
}
