/**
 * Tempo real: uma conexão WebSocket com a API (em /ws) por onde o servidor
 * avisa, na hora, que algo mudou (a jogada do adversário, alguém que entrou na
 * sala, a partida que a fila achou, um pedido de amizade, um convite...).
 *
 * O aviso só diz o que mudou; quem recebe busca os dados pelas rotas de sempre.
 * As telas continuam perguntando de tempos em tempos, por garantia: com a
 * conexão aberta, bem mais devagar (`schedule`); sem ela, no ritmo de antes.
 */

export type RealtimeMessage =
    | { type: 'battle'; id: string }
    | { type: 'room'; id: string }
    | { type: 'ranked' }
    | { type: 'draft'; id: string }
    | { type: 'friends' }
    | { type: 'invites' };

type Listener = (message: RealtimeMessage) => void;

const listeners = new Set<Listener>();
const topics = new Map<string, number>();
let socket: WebSocket | null = null;
let connected = false;
let retry = 0;
let retryTimer: number | undefined;
let closeTimer: number | undefined;

/** O endereço do WebSocket, ao lado da API: "/api" vira "/ws" no mesmo servidor. */
function socketUrl(token: string): string {
    const api = new URL(import.meta.env.VITE_API_URL ?? '/api', window.location.origin);
    const protocol = api.protocol === 'https:' ? 'wss:' : 'ws:';
    const path = api.pathname.replace(/\/api\/?$/, '') + '/ws';

    return `${protocol}//${api.host}${path}?token=${encodeURIComponent(token)}`;
}

function connect(): void {
    window.clearTimeout(retryTimer);

    const token = localStorage.getItem('accessToken');

    if (!token || socket) return;

    const ws = new WebSocket(socketUrl(token));

    socket = ws;
    ws.onopen = () => {
        retry = 0;
    };
    ws.onmessage = (event) => {
        let message: RealtimeMessage | { type: 'ready' };

        try {
            message = JSON.parse(String(event.data));
        } catch {
            return;
        }

        if (message.type === 'ready') {
            connected = true;
            for (const topic of topics.keys()) ws.send(JSON.stringify({ subscribe: topic }));
            return;
        }

        for (const listener of listeners) listener(message);
    };
    ws.onclose = (event) => {
        socket = null;
        connected = false;

        // 4401: token vencido ou inválido. Tenta de novo logo (a API renova o
        // token na próxima chamada); nos outros casos, espera cada vez mais.
        const delay = event.code === 4401 ? 5_000 : Math.min(30_000, 1_000 * 2 ** retry);

        retry += 1;
        if (listeners.size) retryTimer = window.setTimeout(connect, delay);
    };
}

/** Escuta os avisos. Abre a conexão na primeira escuta. Devolve a função que para de escutar. */
export function listen(listener: Listener): () => void {
    listeners.add(listener);
    window.clearTimeout(closeTimer);
    connect();

    return () => {
        listeners.delete(listener);

        // Sem ninguém escutando por um tempo (saiu da conta, por exemplo), fecha.
        // A espera evita fechar e reabrir entre uma conferida e a seguinte.
        if (!listeners.size) {
            window.clearTimeout(closeTimer);
            closeTimer = window.setTimeout(() => {
                if (listeners.size) return;
                window.clearTimeout(retryTimer);
                socket?.close();
                socket = null;
                connected = false;
            }, 15_000);
        }
    };
}

/** Acompanha um assunto de que o jogador não participa (ex.: "battle:<id>", assistindo um amigo). */
export function subscribe(topic: string): () => void {
    topics.set(topic, (topics.get(topic) ?? 0) + 1);
    if (connected) socket?.send(JSON.stringify({ subscribe: topic }));

    return () => {
        const count = (topics.get(topic) ?? 1) - 1;

        if (count > 0) {
            topics.set(topic, count);
            return;
        }

        topics.delete(topic);
        if (connected) socket?.send(JSON.stringify({ unsubscribe: topic }));
    };
}

/** Se a conexão de tempo real está aberta. */
export function isConnected(): boolean {
    return connected;
}

/**
 * Agenda `run` para a próxima conferida: assim que chegar um aviso que `match`
 * aceite, ou, por garantia, depois de `slow` ms com a conexão aberta (`fast`
 * ms sem ela). Devolve a função que cancela.
 */
export function schedule(run: () => void, options: { fast: number; slow: number; match: (message: RealtimeMessage) => boolean }): () => void {
    let done = false;
    const fire = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        stop();
        run();
    };
    const stop = listen((message) => {
        if (options.match(message)) fire();
    });
    const timer = window.setTimeout(fire, connected ? options.slow : options.fast);

    return () => {
        done = true;
        window.clearTimeout(timer);
        stop();
    };
}
