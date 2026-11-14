import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { BattleLog, EnergyPips, SkillBar, TurnQueue } from '@/components/battle/BattleHud';
import { ReplayBar } from '@/components/battle/ReplayBar';
import { SpellCursor } from '@/components/battle/SpellCursor';
import { CharacterArt } from '@/components/battle/CharacterArt';
import { Arena3DLayer } from '@/components/battle/Arena3DLayer';
import { FxLayer } from '@/components/battle/FxLayer';
import { SoundControl } from '@/components/battle/SoundControl';
import { TutorialGuide } from '@/components/battle/TutorialGuide';
import { UnitToken } from '@/components/battle/UnitToken';
import { bonusOf, corpsesOf } from '@/battle/passives';
import { toPercent } from '@/battle/playback';
import { ratingKey } from '@/battle/rating';
import { useBattle } from '@/hooks/useBattle';
import { useTutorial } from '@/hooks/useTutorial';
import { followsStep } from '@/battle/tutorial';
import type { BattleResponse, TeamId } from '@/types/battle';
import { BattleRewards } from '@/components/battle/BattleRewards';
import '@/styles/battle.css';

/** 75 -> "1:15": o prazo da vez, na partida ranqueada. */
function formatClock(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Abaixo disto o relógio da vez fica vermelho. */
const URGENT_SECONDS = 10;

function BattleScreen({ battleId, opening, isReplay = false, isSpectating = false }: { battleId: string; opening?: BattleResponse; isReplay?: boolean; isSpectating?: boolean }) {
    const { t } = useTranslation();
    const {
        view,
        state,
        phase,
        effects,
        log,
        actions,
        selected: chosen,
        activeUnit,
        canAct,
        turnSecondsLeft,
        replay,
        targetIds: allTargetIds,
        targetPreviews,
        selectSkill: chooseSkill,
        act,
        canSurrender: canGiveUp,
        surrender,
    } = useBattle(battleId, opening, { replay: isReplay, spectate: isSpectating });
    /** Batalha de treino: mostra o guia e destaca a parte da tela de que ele fala. No replay ninguém joga, então não há guia. */
    const isTutorial = !isReplay && view?.state.training === true;
    const tutorial = useTutorial(isTutorial, { view, state, canAct, selected: chosen });
    /**
     * A trava do roteiro do tutorial: no começo guiado, só a habilidade do
     * passo fica liberada e, escolhida ela, só o alvo do passo. Enquanto o
     * jogador não escolhe a habilidade, nenhuma fica escolhida, para a arena
     * não marcar alvos de uma habilidade que ele não pode usar.
     */
    const lock = tutorial?.lock ?? null;
    const isPicked = lock !== null && (lock.stage === 'target' || lock.stage === 'confirm');
    const selected = lock && !isPicked ? null : chosen;
    const targetIds = !lock
        ? allTargetIds
        : lock.stage === 'confirm'
          ? allTargetIds
          : lock.stage === 'target' && lock.step.targetId
            ? allTargetIds.filter((id) => id === lock.step.targetId)
            : [];
    /** As prévias de dano e cura, só nos alvos que o passo deixa clicar. */
    const previews = lock ? targetPreviews.filter((preview) => targetIds.includes(preview.unitId)) : targetPreviews;
    /** O alvo do passo, que ganha a seta "clique aqui". */
    const coachTargetId = lock?.stage === 'target' ? (lock.step.targetId ?? null) : null;
    /** Desistir no meio do roteiro não é uma das jogadas guiadas. */
    const canSurrender = canGiveUp && !lock;
    const selectSkill = (skillId: string) => {
        if (lock && skillId !== lock.step.skillId) return;
        tutorial?.notePick(skillId);
        chooseSkill(skillId);
    };

    if (phase === 'loading') {
        return <p className='bt-message'>{t(isReplay ? 'replay.loading' : 'battle.loading')}</p>;
    }

    if (phase === 'error' || !view || !state) {
        return (
            <div className='bt-message'>
                <p>{t(isReplay ? 'replay.unavailable' : 'battle.notFound')}</p>
                <Link to='/play' className='bt-btn'>
                    {t('battle.backToPlay')}
                </Link>
            </div>
        );
    }

    const playerTeam = view.playerTeam;
    const enemyTeam: TeamId = playerTeam === 'A' ? 'B' : 'A';
    const isAnimating = phase === 'busy';
    const isOver = !isAnimating && view.status === 'finished';
    const playerWon = view.winner === playerTeam;
    /** Time com mais de três: as figuras e as placas encolhem para caber (bt-arena--crowd). */
    const isCrowded = state.units.filter((unit) => unit.team === playerTeam).length > 3 || state.units.filter((unit) => unit.team === enemyTeam).length > 3;
    /** Berserk em porcentagem (50 = dano +50%); 0 enquanto não começou. */
    const berserk = toPercent(state.fury);

    const renderTeam = (team: TeamId, side: 'left' | 'right') => {
        return (
            <div className={`bt-team bt-team--${side}`}>
                {state.units
                    .filter((unit) => unit.team === team)
                    .map((unit) => (
                        <UnitToken
                            key={unit.id}
                            unit={unit}
                            units={state.units}
                            isActive={state.activeUnitId === unit.id}
                            acting={effects.skill?.sourceId === unit.id ? effects.skill : null}
                            isHit={effects.hitUnitIds.includes(unit.id)}
                            isHealed={effects.healedUnitIds.includes(unit.id)}
                            isMorphing={effects.morphingUnitIds.includes(unit.id)}
                            isFalling={effects.fallingUnitIds.includes(unit.id)}
                            isTargetable={targetIds.includes(unit.id)}
                            isCoachTarget={coachTargetId === unit.id}
                            preview={previews.find((preview) => preview.unitId === unit.id) ?? null}
                            impact={effects.impacts.find((impact) => impact.unitId === unit.id) ?? null}
                            floaters={effects.floaters.filter((floater) => floater.unitId === unit.id)}
                            onSelect={(unitId) => play(unitId)}
                        />
                    ))}
                {/* Depois das unidades, para não mudar a posição delas na fila (nth-child). */}
                {coachFocus === 'teams' && (
                    <span className={`bt-coach-label bt-coach-label--${side}`}>{t(side === 'left' ? 'tutorial.yourTeam' : 'tutorial.enemyTeam')}</span>
                )}
            </div>
        );
    };

    let hint: string;

    const playerSurrendered = state.surrenderedBy === playerTeam;
    const enemySurrendered = state.surrenderedBy === enemyTeam;
    const isVersus = view.mode === 'pvp';
    /** Batalha entre jogadores, na vez do outro: não há jogada para escolher, só esperar. */
    const isWaitingOpponent = isVersus && view.status === 'in_progress' && actions.length === 0;
    /** Para onde o jogador volta quando a batalha acaba. */
    const isTower = typeof view.towerFloor === 'number';
    const isChallenge = typeof view.challengeDay === 'string';
    const isRaid = typeof view.raidWeek === 'string';
    const lobbyPath = isSpectating
        ? '/multiplayer/friends'
        : view.ranked
          ? '/multiplayer/ranked'
          : isVersus
            ? '/multiplayer'
            : typeof view.campaignStage === 'number'
              ? '/play/campaign'
              : isTower
                ? '/play/tower'
                : isChallenge
                  ? '/play/challenge'
                  : isRaid
                    ? '/play/raid'
                    : '/play';
    /** A desistência foi por tempo esgotado (partida ranqueada). */
    const timedOut = state.timedOut === true;
    /** As passivas de quem está na vez: são mostradas junto das habilidades dele. */
    const actingUnit = actions.length > 0 ? view.state.units.find((unit) => unit.id === view.state.activeUnitId) : undefined;
    const actingPassives = actingUnit?.passives ?? [];
    /** A parte da tela que o guia do treino está explicando agora. */
    const coachFocus = tutorial?.guide.focus ?? null;

    /** No roteiro do tutorial, só a jogada do passo passa. */
    const play = (targetId?: string) => {
        if (lock && (!isPicked || !followsStep(lock.step, selected, targetId))) return;
        act(targetId);
    };
    /** Os nomes que o guia usa no passo de agora. */
    const stepSkillName = lock ? (actions.find((action) => action.skill.id === lock.step.skillId)?.skill.name ?? '') : '';
    const stepTargetName = lock?.step.targetId ? (state.units.find((unit) => unit.id === lock.step.targetId)?.name ?? '') : '';

    if (isReplay) {
        hint = t(isOver ? 'replay.finished' : 'replay.hint');
    } else if (isSpectating && !isOver) {
        hint = t('spectate.hint');
    } else if (isOver) {
        hint = playerSurrendered ? t('battle.log.surrendered') : playerWon ? t('battle.log.won') : t('battle.log.lost');
    } else if (isWaitingOpponent && !isAnimating) {
        hint = t('battle.waitingOpponent');
    } else if (lock && canAct && !selected) {
        hint = t('tutorial.followGuide');
    } else if (!canAct || !selected) {
        hint = t('battle.resolving');
    } else if (selected.skill.target === 'corpse') {
        // Escolher qual aliado caído trazer de volta (ou erguer como esqueleto).
        const revives = selected.skill.effects.some((effect) => effect.type === 'revive');

        hint = t(revives ? 'battle.chooseRevive' : 'battle.chooseRaise', { skill: selected.skill.name });
    } else if (selected.requiresTarget) {
        hint = t('battle.chooseTarget', { skill: selected.skill.name });
    } else {
        hint = t('battle.hitsAll', { skill: selected.skill.name });
    }

    return (
        <div className='bt bt--battle' {...(coachFocus && { 'data-coach': coachFocus })}>
            <div
                className={['bt-arena', isCrowded && 'bt-arena--crowd', effects.quake && 'bt-arena--quake', isOver && !playerWon && 'bt-arena--lost']
                    .filter(Boolean)
                    .join(' ')}
                data-arena={state.arena ?? 'muralha'}
            >
                {/* O cenário e as figuras em 3D: vêm primeiro, atrás de todo o resto da arena. */}
                <Arena3DLayer skill={effects.skill} impacts={effects.impacts} quake={effects.quake} />

                {/* Vem antes de tudo para ficar só sobre o cenário, atrás das figuras e dos selos. */}
                {berserk > 0 && !isOver && <span className='bt-berserk-veil' aria-hidden='true' />}

                <div className='bt-topbar'>
                    <span className='bt-topbar__turn'>
                        <span className='bt-chip'>{t('battle.turn', { turn: state.turn })}</span>
                        {isReplay && <span className='bt-chip bt-chip--tag'>{t('replay.tag')}</span>}
                        {isSpectating && <span className='bt-chip bt-chip--tag'>{t('spectate.tag')}</span>}
                        {isChallenge && <span className='bt-chip bt-chip--tag'>{t('challenge.title')}</span>}
                        {isRaid && <span className='bt-chip bt-chip--tag'>{t('raid.title')}</span>}
                        {state.chaos && <span className='bt-chip bt-chip--tag'>🎲 {t('singlePlayer.chaos')}</span>}
                        {state.eventId && (
                            <span className='bt-chip bt-chip--tag' title={t('events.battleHint', { element: t(`events.elements.${state.elementBonus?.element ?? ''}`), percent: Math.round((state.elementBonus?.amount ?? 0) * 100) })}>
                                {t(`events.items.${state.eventId}`)}
                            </span>
                        )}
                        {isTower && (
                            <span className='bt-chip bt-chip--tag' title={(state.towerModifiers ?? []).map((id) => t(`tower.modifiers.${id}.name`)).join(', ')}>
                                {t('tower.floorLabel', { floor: view.towerFloor })}
                            </span>
                        )}
                        {view.ranked && <span className='bt-chip bt-chip--tag bt-chip--ranked'>{t('battle.ranked')}</span>}
                        {/* O prazo de quem está na vez. Só aparece com a tela parada, que é quando ele corre. */}
                        {turnSecondsLeft !== null && (
                            <span
                                className={`bt-chip bt-chip--timer ${turnSecondsLeft <= URGENT_SECONDS ? 'bt-chip--urgent' : ''}`}
                                title={t(canAct ? 'battle.timerYours' : 'battle.timerTheirs')}
                                role='timer'
                            >
                                {formatClock(turnSecondsLeft)}
                            </span>
                        )}
                        {/* A chave faz o selo "pular" de novo cada vez que o bônus cresce. */}
                        {berserk > 0 && (
                            <span key={berserk} className='bt-chip bt-chip--berserk' title={t('battle.berserkHint', { percent: berserk })}>
                                {t('battle.berserk', { percent: berserk })}
                            </span>
                        )}
                    </span>
                    <TurnQueue
                        order={state.order}
                        activeUnitId={state.activeUnitId}
                        units={state.units}
                        isOver={state.winner !== null}
                        justChanged={effects.orderChanged}
                    />
                    <span className='bt-chip bt-chip--energy'>
                        <span className='bt-chip__label'>{t('battle.enemyEnergy')}</span>
                        <EnergyPips value={state.energy[enemyTeam]} turnEnergy={state.turnEnergy} label={t('battle.enemyEnergy')} />
                    </span>
                </div>

                {/* Habilidade em área: o mouse em qualquer alvo mostra a prévia em todos (veja .bt-field--area). */}
                <div className={canAct && selected && !selected.requiresTarget ? 'bt-field bt-field--area' : 'bt-field'}>
                    {renderTeam(playerTeam, 'left')}
                    {renderTeam(enemyTeam, 'right')}
                </div>

                <FxLayer skill={effects.skill} />

                {effects.quake && <span className='bt-flash' aria-hidden='true' />}

                {effects.banner && (
                    <p key={effects.banner} className='bt-banner' role='status'>
                        {effects.banner}
                    </p>
                )}

                {effects.announce && (
                    <p
                        key={effects.announce.text}
                        className={['bt-announce', !effects.announce.big && 'bt-announce--turn', effects.announce.berserk && 'bt-announce--berserk']
                            .filter(Boolean)
                            .join(' ')}
                        role='status'
                    >
                        {effects.announce.text}
                        {effects.announce.detail && <span className='bt-announce__detail'>{effects.announce.detail}</span>}
                    </p>
                )}

                {isOver && (
                    <div
                        className={`bt-result ${playerWon ? 'bt-result--won' : 'bt-result--lost'}`}
                        role='dialog'
                        aria-label={playerWon ? t('battle.victory') : t('battle.defeat')}
                    >
                        {playerWon && <span className='bt-result__rays' aria-hidden='true' />}
                        <div className={`bt-result__card ${playerWon ? 'bt-result__card--won' : ''}`}>
                            <p className='bt-result__title'>{playerWon ? t('battle.victory') : t('battle.defeat')}</p>
                            <p className='bt-result__text'>
                                {t(
                                    playerSurrendered
                                        ? timedOut
                                            ? 'battle.timedOutText'
                                            : 'battle.surrenderedText'
                                        : enemySurrendered
                                          ? timedOut
                                              ? 'battle.enemyTimedOutText'
                                              : 'battle.enemySurrenderedText'
                                          : playerWon
                                            ? 'battle.victoryText'
                                            : 'battle.defeatText',
                                    { turn: state.turn },
                                )}
                            </p>
                            {/* Partida ranqueada: quantos pontos ela valeu. */}
                            {view.ratingChange !== null && (
                                <p className={`bt-result__rating ${view.ratingChange > 0 ? 'bt-result__rating--up' : ''}`}>
                                    {t(ratingKey(view.ratingChange), { count: Math.abs(view.ratingChange) })}
                                </p>
                            )}
                            {/* O ouro e as conquistas desta batalha (o replay não ganha nada de novo). */}
                            {!isReplay && !isSpectating && <BattleRewards battleId={battleId} />}
                            {/* Quem do seu time ficou de pé */}
                            <ul className='bt-result__team' aria-label={t('battle.survivors')}>
                                {state.units
                                    .filter((unit) => unit.team === playerTeam)
                                    .map((unit) => (
                                        <li
                                            key={unit.id}
                                            className={`bt-result__face ${unit.hp <= 0 ? 'bt-result__face--down' : ''}`}
                                            title={unit.name}
                                        >
                                            <CharacterArt characterId={unit.characterId} form={unit.form} kind='face' className='bt-queue__sprite' />
                                            <span className='bt-visually-hidden'>
                                                {t(unit.hp > 0 ? 'battle.survived' : 'battle.fell', { unit: unit.name })}
                                            </span>
                                        </li>
                                    ))}
                            </ul>
                            <div className='bt-result__buttons'>
                                {isSpectating ? (
                                    <Link to={lobbyPath} className='bt-btn'>
                                        {t('spectate.back')}
                                    </Link>
                                ) : isReplay && replay ? (
                                    <>
                                        <button type='button' className='bt-btn' onClick={replay.restart}>
                                            {t('replay.again')}
                                        </button>
                                        <Link to='/play' className='bt-btn bt-btn--plain'>
                                            {t('replay.back')}
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        {/* No tutorial, só a vitória libera o resto: quem perde volta para refazer. */}
                                        <Link to={isTutorial && !playerWon ? '/play/tutorial' : lobbyPath} className='bt-btn'>
                                            {t(
                                                isTutorial
                                                    ? playerWon
                                                        ? 'tutorial.buildTeam'
                                                        : 'tutorial.retry'
                                                    : view.ranked
                                                      ? 'battle.newRanked'
                                                      : typeof view.campaignStage === 'number'
                                                        ? 'battle.backToCampaign'
                                                        : isTower
                                                          ? 'battle.backToTower'
                                                          : isChallenge
                                                            ? 'battle.backToChallenge'
                                                            : isRaid
                                                              ? 'battle.backToRaid'
                                                            : 'battle.newBattle',
                                            )}
                                        </Link>
                                        {view.hasReplay && (
                                            <Link to={`/replay/${view.id}`} className='bt-btn bt-btn--plain'>
                                                {t('replay.watch')}
                                            </Link>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {tutorial && (
                <TutorialGuide
                    guide={tutorial.guide}
                    unitName={activeUnit?.name ?? ''}
                    skillName={stepSkillName}
                    targetName={stepTargetName}
                    onAdvance={tutorial.advance}
                />
            )}

            <section className='bt-hud' aria-label={t('battle.hudLabel')}>
                <div className='bt-hud__head'>
                    <h2 className='bt-hud__title'>
                        {isReplay
                            ? t('replay.title')
                            : isSpectating
                              ? t('spectate.title')
                            : activeUnit
                              ? t(activeUnit.team === playerTeam ? 'battle.yourTurn' : 'battle.enemyTurn', { unit: activeUnit.name })
                              : t('battle.title')}
                    </h2>
                    <div className='bt-hud__side'>
                        <span className='bt-hud__energy'>
                            <span className='bt-chip__label'>{t('battle.energy')}</span>
                            <EnergyPips value={state.energy[playerTeam]} turnEnergy={state.turnEnergy} label={t('battle.energy')} />
                        </span>
                        <SoundControl />
                    </div>
                </div>

                {replay ? (
                    <ReplayBar replay={replay} />
                ) : isSpectating ? (
                    <p className='bt-hud__waiting'>{t('spectate.watching')}</p>
                ) : isWaitingOpponent ? (
                    <p className='bt-hud__waiting'>{t('battle.waitingOpponentLong')}</p>
                ) : (
                    <SkillBar
                        actions={actions}
                        passives={actingPassives}
                        // Quem conta cadáveres mostra a conta mesmo zerada.
                        charge={corpsesOf(actingUnit) ?? bonusOf(actingUnit, state.units)}
                        selectedSkillId={selected?.skill.id ?? null}
                        disabled={!canAct}
                        berserk={berserk > 0}
                        onSelect={selectSkill}
                        {...(lock && {
                            // Enquanto o guia explica, nenhuma carta; depois, só a do passo.
                            onlySkillId: lock.stage === 'read' ? null : lock.step.skillId,
                            coachSkillId: lock.stage === 'skill' ? lock.step.skillId : null,
                        })}
                    />
                )}

                <div className='bt-hud__foot'>
                    <p className='bt-hud__hint' aria-live='polite'>
                        {hint}
                    </p>
                    <div className='bt-hud__buttons'>
                        {canAct && selected && !selected.requiresTarget && (
                            <button type='button' className={`bt-btn ${lock?.stage === 'confirm' ? 'bt-btn--coach' : ''}`} onClick={() => play()}>
                                {t('battle.useSkill', { skill: selected.skill.name })}
                            </button>
                        )}
                        {view.status === 'in_progress' && !isSpectating && (
                            <button type='button' className='bt-btn bt-btn--quiet' disabled={!canSurrender} onClick={surrender}>
                                {t('battle.surrender')}
                            </button>
                        )}
                    </div>
                </div>
            </section>

            <BattleLog entries={log} />

            {/* A estrela que gira na ponta do cursor quando ele está sobre um alvo. */}
            {!isReplay && !isSpectating && <SpellCursor />}
        </div>
    );
}

/**
 * `replay`: a rota /replay/:id, que mostra uma batalha encerrada do começo ao fim em vez de deixar jogar.
 * `spectate`: a rota /watch/:id, que acompanha a batalha de um amigo sem jogar.
 */
export function BattlePage({ replay = false, spectate = false }: { replay?: boolean; spectate?: boolean }) {
    const { t } = useTranslation();
    const { id } = useParams();
    const location = useLocation();
    const opening = (location.state as { opening?: BattleResponse } | null)?.opening;

    return (
        <Layout title={t(replay ? 'replay.title' : spectate ? 'spectate.title' : 'battle.title')} hideMenu>
            {/* key: trocar de batalha (ou da batalha para o replay dela) recria a tela do zero */}
            {id && (
                <BattleScreen
                    key={`${replay ? 'replay' : spectate ? 'watch' : 'battle'}-${id}`}
                    battleId={id}
                    isReplay={replay}
                    isSpectating={spectate}
                    {...(!replay && !spectate && opening && { opening })}
                />
            )}
        </Layout>
    );
}
