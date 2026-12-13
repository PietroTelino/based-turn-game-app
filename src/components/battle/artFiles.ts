/**
 * As ilustrações dos personagens ficam em src/assets/characters.
 * Cada personagem tem até três arquivos, com o id dele no nome:
 *
 *   <id>.webp        corpo inteiro, com fundo transparente (campo de batalha)
 *   <id>-face.webp   rosto, quadrado (fila de turnos)
 *   <id>-card.webp   busto, quadrado, com fundo transparente (escolha de time)
 *
 * Quem se transforma tem também os arquivos de cada forma, com o id dela
 * depois do id do personagem: druida-urso.webp, druida-urso-face.webp.
 *
 * Basta salvar os arquivos na pasta: o Vite encontra sozinho, sem mexer em
 * código. Personagem sem arquivo aparece com o desenho antigo, de reserva.
 *
 * As animações de golpe e magia ficam em frames/<id>/ (ver getFrameSets).
 * Aqui ficam só as poses da invocação surgindo (<id>-pose-rise-1, -2, -3) e
 * da transformação, nos arquivos da forma nova: druida-urso-pose-shift-0 (o
 * personagem antes, como aparece parado), shift-1 e shift-2. Ver getPoseFrames.
 */
export type ArtKind = 'figure' | 'face' | 'card';

const files = import.meta.glob<string>('../../assets/characters/*.{webp,png}', { eager: true, import: 'default' });

const ART = new Map<string, string>();

for (const [path, url] of Object.entries(files)) {
    // '../../assets/characters/piromante-face.webp' -> 'piromante-face'
    const name = path.split('/').pop()?.replace(/\.(webp|png)$/, '');

    if (name) ART.set(name, url);
}

// Ids antigos dos personagens. Batalhas gravadas antes da troca de nome ainda
// usam esses ids, então eles apontam para a ilustração do nome novo.
const RENAMED: Record<string, string> = {
    brasa: 'piromante',
    muralha: 'cavaleiro',
    brisa: 'sacerdote',
    clerigo: 'sacerdote',
    faisca: 'barbaro',
    geada: 'criomante',
    espinho: 'guardiao',
};

export type PoseName = 'rise-1' | 'rise-2' | 'rise-3' | 'shift-0' | 'shift-1' | 'shift-2';

const POSES: PoseName[] = ['rise-1', 'rise-2', 'rise-3', 'shift-0', 'shift-1', 'shift-2'];

/**
 * As poses da invocação e da transformação (rise-*, shift-*), ou null se o
 * personagem não tem nenhuma. Na forma de quem se transforma, valem as poses
 * da forma (druida-urso-pose-shift-*).
 */
/**
 * O id com que as ilustrações do personagem foram salvas (ids antigos apontam
 * para o nome novo). Com `form`, o da forma: druida-urso.
 */
export function getArtId(characterId: string, form?: string): string {
    const id = RENAMED[characterId] ?? characterId;

    return form === undefined ? id : `${id}-${form}`;
}

export function getPoseFrames(characterId: string, form?: string): { pose: PoseName; src: string }[] | null {
    const id = getArtId(characterId, form);
    const frames = POSES.flatMap((pose) => {
        const src = ART.get(`${id}-pose-${pose}`);

        return src ? [{ pose, src }] : [];
    });

    return frames.length > 0 ? frames : null;
}

/**
 * Quadros de animação: src/assets/characters/frames/<id>/<ação>-NN.webp.
 * Cada ação é uma sequência de quantos quadros forem precisos, tocada em
 * ordem (01, 02, 03...) durante o golpe ou a magia. Todos os quadros de um
 * personagem usam a mesma tela das poses (as medidas --pose-* dele em
 * battle.css). Ver o README da pasta.
 */
export type FrameAction = 'melee' | 'heavy' | 'combo' | 'projectile' | 'area' | 'cast';

/** Quem não tem a sequência própria usa esta: o golpe forte e o combo usam o golpe; projétil e área, a magia. */
const FRAME_FALLBACK: Partial<Record<FrameAction, FrameAction>> = { heavy: 'melee', combo: 'melee', projectile: 'cast', area: 'cast' };

const FRAME_ACTIONS = new Set<string>(['melee', 'heavy', 'combo', 'projectile', 'area', 'cast']);

/** Um quadro e o trecho da animação em que ele aparece (de 0 a 1 dentro da janela dos quadros). */
export interface Frame {
    src: string;
    start: number;
    length: number;
}

export type FrameSets = Partial<Record<FrameAction, Frame[]>>;

const frameFiles = import.meta.glob<string>('../../assets/characters/frames/*/*.{webp,png}', { eager: true, import: 'default' });
/**
 * Opcional: frames/<id>/timing.json com o peso de cada quadro, como { "melee": [4, 3] }. Sem ele, todos duram o mesmo.
 * "return" lista as ações cujo último quadro é a volta à postura parada: essas tocam numa janela mais longa (battle.css).
 */
type Timing = Partial<Record<FrameAction, number[]>> & { return?: FrameAction[] };
const timingFiles = import.meta.glob<Timing>('../../assets/characters/frames/*/timing.json', { eager: true, import: 'default' });

const FRAMES = new Map<string, FrameSets>();
/** `${id}/${ação}` das sequências que terminam com o quadro de volta. */
const RETURNS = new Set<string>();

{
    const found = new Map<string, Map<FrameAction, { order: number; src: string }[]>>();

    for (const [path, url] of Object.entries(frameFiles)) {
        // '../../assets/characters/frames/espadachim/melee-02.webp' -> espadachim, melee, 2
        const parts = path.split('/');
        const match = parts.pop()?.match(/^([a-z]+)-(\d+)\.(webp|png)$/);
        const id = parts.pop();

        if (!id || !match || !FRAME_ACTIONS.has(match[1])) continue;

        const byAction = found.get(id) ?? new Map();
        const list = byAction.get(match[1] as FrameAction) ?? [];

        list.push({ order: Number(match[2]), src: url });
        byAction.set(match[1] as FrameAction, list);
        found.set(id, byAction);
    }

    for (const [id, byAction] of found) {
        const timing = timingFiles[`../../assets/characters/frames/${id}/timing.json`];
        const sets: FrameSets = {};

        for (const [action, list] of byAction) {
            list.sort((a, b) => a.order - b.order);

            const given = timing?.[action];
            const weights = given && given.length === list.length ? given : list.map(() => 1);
            const total = weights.reduce((sum, weight) => sum + weight, 0);
            let start = 0;

            sets[action] = list.map(({ src }, index) => {
                const length = weights[index] / total;
                // Cada quadro sobra um pouco por baixo do seguinte (o último, por cima da
                // figura parada que volta), para não abrir um vão entre eles.
                const frame = { src, start, length: length + 0.01 };

                start += length;

                return frame;
            });
        }

        FRAMES.set(id, sets);

        for (const action of timing?.return ?? []) {
            if (sets[action]) RETURNS.add(`${id}/${action}`);
        }
    }
}

/** As sequências de quadros do personagem (ou da forma), ou null se ele não tem nenhuma. */
export function getFrameSets(characterId: string, form?: string): FrameSets | null {
    return FRAMES.get(getArtId(characterId, form)) ?? null;
}

/** Se a sequência termina com o quadro em que o personagem volta à postura parada. */
export function hasReturnFrame(characterId: string, form: string | undefined, action: FrameAction): boolean {
    return RETURNS.has(`${getArtId(characterId, form)}/${action}`);
}

/** A sequência que toca nesta ação: a própria ou a de reserva. */
export function pickFrameSet(sets: FrameSets, action: FrameAction): FrameAction | null {
    if (sets[action]) return action;

    const fallback = FRAME_FALLBACK[action];

    return fallback && sets[fallback] ? fallback : null;
}

/** `form` é a forma em que a unidade está, se estiver transformada. Sem ilustração da forma, vale a do personagem. */
export function getCharacterArt(characterId: string, kind: ArtKind, form?: string): string | undefined {
    const id = RENAMED[characterId] ?? characterId;
    const find = (name: string) => ART.get(kind === 'figure' ? name : `${name}-${kind}`);

    return (form === undefined ? undefined : find(`${id}-${form}`)) ?? find(id);
}

/** As imagens já pedidas ao navegador, guardadas para ele não descartar. */
const preloaded = new Map<string, HTMLImageElement>();

/**
 * Carrega antes as imagens de uma forma (a figura e as poses), para a
 * transformação não mostrar a figura vazia enquanto elas chegam.
 */
export function preloadForm(characterId: string, form: string): void {
    const sets = Object.values(getFrameSets(characterId, form) ?? {}).flat();
    const urls = [getCharacterArt(characterId, 'figure', form), ...(getPoseFrames(characterId, form) ?? []).map((frame) => frame.src), ...sets.map((frame) => frame.src)];

    for (const url of urls) {
        if (!url || preloaded.has(url)) continue;

        const image = new Image();

        image.src = url;
        image.decode().catch(() => undefined);
        preloaded.set(url, image);
    }
}
