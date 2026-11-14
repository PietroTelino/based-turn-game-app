/** Abre o modal do dia (o botão "Hoje" da barra lateral usa isto). */
export function openDailyModal(): void {
    window.dispatchEvent(new Event('bt:open-daily'));
}

/** O nome do evento que o modal escuta. */
export const OPEN_DAILY_EVENT = 'bt:open-daily';

/** Quantas coisas do dia estão esperando o jogador: o prêmio de login e as missões do dia não resgatadas. */
export function pendingToday(progression: { login: { claimedToday: boolean }; missions: { daily: { claimed: boolean }[] } } | null): number {
    if (!progression) return 0;

    return (progression.login.claimedToday ? 0 : 1) + progression.missions.daily.filter((mission) => !mission.claimed).length;
}
