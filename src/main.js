import { PHYSICS } from "./config.js";
import { Ball, rack } from "./entities/Ball.js";
import { PhysicsEngine } from "./physics/PhysicsEngine.js";
import { Renderer } from "./render/Renderer.js";
import { InputController } from "./input/InputController.js";
import { evaluate } from "./modes/rules.js";
import { ShotPlanner } from "./ai/ShotPlanner.js";
import { StatsStore } from "./services/StatsStore.js";
import { OnlineClient } from "./services/OnlineClient.js";
import { RockRadio } from "./services/RockRadio.js";
const $ = id => document.getElementById(id), canvas = $("game"), renderer = new Renderer(canvas), physics = new PhysicsEngine(), stats = new StatsStore(), rockRadio = new RockRadio();
let balls = [], mode = "practice", opponent = "none", tournamentState = null, onlineSession = null, onlineSnapshot = null, onlineRecorded = false, onlineLastCollisionAt = 0, angle = 0, power = 0, charging = false, paused = false, spin = { x: 0, y: 0 }, aimAssist = true, sound = true, shots = 0, firstContact = null, railContact = false, potted = [], pottedHistory = [], group = null, groupOwner = null, turn = 0, over = false, last = performance.now(), acc = 0, shotActive = false, currentShooter = "player", aiTimer = 0, aiWait = 0;
const audio = (() => { let ctx = null, lastSound = 0; return type => { if (!sound) return; try { ctx ??= new AudioContext(); if (ctx.state === "suspended") ctx.resume(); const now = performance.now(); if (type === "ball" && now - lastSound < 28) return; lastSound = now; const o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.frequency.value = type === "pocket" ? 145 : type === "wall" ? 110 : type === "cue" ? 260 : 520; g.gain.value = type === "cue" ? .055 : .025; o.start(); o.stop(ctx.currentTime + .055); } catch { } } })();
function stopped() { return physics.allStopped(balls) }
async function renderLeaderboard() {
    const host = $("leaderboardList");
    if (!host) return;
    host.replaceChildren();
    try {
        const data = await onlineClient.fetchLeaderboard();
        if (!data.entries?.length) {
            const empty = document.createElement("li");
            empty.className = "history-empty";
            empty.textContent = "O placar ainda não tem partidas concluídas.";
            host.append(empty);
            return;
        }
        data.entries.slice(0, 10).forEach((entry, index) => {
            const item = document.createElement("li");
            const identity = document.createElement("span");
            const name = document.createElement("strong");
            name.textContent = `${index + 1}. ${entry.name}`;
            const played = document.createElement("small");
            played.textContent = `${entry.games} partidas`;
            identity.append(name, played);
            const wins = document.createElement("span");
            wins.textContent = `${entry.wins} vitórias`;
            item.append(identity, wins);
            host.append(item);
        });
    } catch (error) {
        const item = document.createElement("li");
        item.className = "history-empty";
        item.textContent = error.message || "Placar indisponível.";
        host.append(item);
    }
}
function handleOnlineState(state) {
    const previous = onlineSnapshot;
    if (previous?.shotActive && state.shotActive) {
        const strongImpact = state.balls.some(ball => {
            const old = previous.balls.find(item => item.number === ball.number);
            return old && old.active && ball.active &&
                Math.hypot(old.vx - ball.vx, old.vy - ball.vy) > 150;
        });
        const now = performance.now();
        if (strongImpact && now - onlineLastCollisionAt > 90) {
            onlineLastCollisionAt = now;
            audio("ball");
        }
    }
    const previousPockets = previous?.pottedHistory?.length ?? 0;
    if ((state.pottedHistory?.length ?? 0) > previousPockets) {
        const latest = state.pottedHistory.slice(previousPockets);
        for (const item of latest) {
            audio("pocket");
            const pottedBall = state.balls.find(ball => ball.number === item.number);
            if (pottedBall) renderer.emit(pottedBall.x, pottedBall.y, item.color, 14, 1.5);
        }
    }
    onlineSnapshot = state;
    mode = state.mode;
    balls = state.balls.map(data => Object.assign(new Ball(data.number, data.x, data.y), data));
    shots = state.shots;
    pottedHistory = (state.pottedHistory ?? []).map(item => ({ ...item, number: item.number }));
    renderPocketed();
    group = state.group ?? null;
    groupOwner = state.groupOwner ?? null;
    shotActive = Boolean(state.shotActive);
    over = state.status === "finished";
    currentShooter = state.status === "waiting" ? "waiting" : state.myTurn ? "player" : "remote";
    $("modeTitle").textContent = state.mode === "9ball" ? "9-Ball · Online" : "8-Ball · Online";
    $("sessionShots").textContent = String(shots);
    $("playerName").textContent = state.status === "waiting"
        ? "Aguardando adversário"
        : state.myTurn ? "Sua vez" : `Vez de ${state.turnName}`;
    $("ballsLeft").textContent = balls.filter(ball => ball.active && !ball.cue).length;
    $("gameMessage").textContent = state.status === "waiting"
        ? "Compartilhe o convite para iniciar a partida."
        : state.status === "finished"
            ? (state.youWon ? "Vitória! Você venceu a partida online." : `${state.winnerName ?? "O adversário"} venceu a partida.`)
            : state.message;
    $("groupStatus").textContent = state.mode !== "8ball"
        ? "Divisão de bolas disponível no 8-Ball"
        : `${state.players[0]?.name ?? "Jogador 1"}: ${groupOwner === 0 ? group : groupOwner === 1 ? (group === "solids" ? "stripes" : "solids") : "Em aberto"} • ${state.players[1]?.name ?? "Aguardando"}: ${groupOwner === 1 ? group : groupOwner === 0 ? (group === "solids" ? "stripes" : "solids") : "Em aberto"}`;
    if (state.status === "waiting") $("onlineStatus").textContent = "Sala criada. Aguardando o segundo jogador.";
    else if (state.status === "finished") $("onlineStatus").textContent = state.youWon ? "Partida encerrada: vitória!" : "Partida encerrada.";
    else $("onlineStatus").textContent = state.myTurn ? "Conectado · sua vez de jogar." : `Conectado · vez de ${state.turnName}.`;
    if (state.status === "finished" && !onlineRecorded) {
        onlineRecorded = true;
        stats.finish(state.youWon, shots, { mode, opponent: "online" });
        renderStats();
        showResult(
            state.draw ? "Empate!" : state.youWon ? "Você venceu!" : `${state.winnerName ?? "O adversário"} venceu!`,
            state.message || (state.draw ? "A partida terminou empatada." : "A partida online foi encerrada."),
            { canRematch: false }
        );
    }
}
const onlineClient = new OnlineClient({
    onState: handleOnlineState,
    onStatus: message => {
        if ($("onlineStatus") && (!onlineSnapshot || message.includes("instável"))) $("onlineStatus").textContent = message;
    }
});
function isAiOpponent() { return opponent.startsWith("ai-") || opponent === "tournament"; }
function renderTournamentStatus() {
    const panel = $("tournamentPanel");
    if (!tournamentState || opponent !== "tournament") { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    const status = tournamentState.wins >= 2 ? "Campeão do torneio!" :
        tournamentState.losses >= 2 ? "Torneio encerrado · IA campeã" :
        `Rodada ${tournamentState.matches + 1}/3 · Você ${tournamentState.wins} × ${tournamentState.losses} IA`;
    $("tournamentStatus").textContent = status;
    $("resetBtn").textContent = tournamentState.finished ? "↻ Novo torneio" : tournamentState.matches ? "↻ Próxima rodada" : "↻ Nova partida";
}
function showResult(title, message, { canRematch = true, rematchLabel = "Jogar novamente ↗" } = {}) {
    $("pauseOverlay").classList.add("hidden");
    $("resultTitle").textContent = title;
    $("resultMessage").textContent = message;
    $("resultRematch").textContent = rematchLabel;
    $("resultRematch").classList.toggle("hidden", !canRematch);
    $("resultOverlay").classList.remove("hidden");
}
function showGame() { $("homeScreen").classList.add("hidden"); $("gameScreen").classList.remove("hidden"); $("gameScreen").setAttribute("aria-hidden", "false"); }
function showHome() {
    paused = true;
    onlineClient.disconnect();
    onlineSession = null;
    onlineSnapshot = null;
    $("onlinePanel").classList.add("hidden");
    $("resultOverlay").classList.add("hidden");
    $("gameScreen").classList.add("hidden");
    $("homeScreen").classList.remove("hidden");
}
function renderPocketed() { const host = $("pocketedBalls"); if (!host) return; host.replaceChildren(); if (!pottedHistory.length) { host.textContent = "Nenhuma bola encaçapada"; return; } for (const item of pottedHistory) { const chip = document.createElement("span"); chip.className = "pocketed-ball" + (item.number === 0 ? " cue-pocketed" : ""); chip.style.setProperty("--ball-color", item.color); chip.textContent = item.number === 0 ? "B" : String(item.number); chip.title = item.number === 0 ? "Bola branca encaçapada" : `Bola ${item.number} ${item.stripe ? "listrada" : "lisa"}`; host.append(chip); } }
function renderGroups() { const other = group === "solids" ? "stripes" : "solids"; const label = g => g === "solids" ? "Lisas (1–7)" : g === "stripes" ? "Riscas (9–15)" : "Em aberto"; const p1 = groupOwner === 0 ? group : groupOwner === 1 ? other : null; const p2 = groupOwner === 1 ? group : groupOwner === 0 ? other : null; const name1 = opponent === "local" ? "Jogador 1" : "Você"; const name2 = opponent === "local" ? "Jogador 2" : isAiOpponent() ? "IA" : "Adversário"; $("groupStatus").textContent = mode !== "8ball" ? "Divisão de bolas disponível no 8-Ball" : `${name1}: ${label(p1)}  •  ${name2}: ${label(p2)}`; }

function renderStats(){
    const s = stats.read();
    $("totalGames").textContent = s.games;
    $("bestShots").textContent = s.best ?? "—";
    $("winRate").textContent = s.games ? Math.round(s.wins / s.games * 100) + "%" : "0%";
    const host = $("historyList");
    if (!host) return;
    host.replaceChildren();
    if (!s.history.length) {
        const empty = document.createElement("li");
        empty.className = "history-empty";
        empty.textContent = "Nenhuma partida registrada.";
        host.append(empty);
        return;
    }
    const modeName = value => value === "8ball" ? "8-Ball" : value === "9ball" ? "9-Ball" : "Treino";
    const opponentName = value => value === "local" ? "2 jogadores" : value === "ai-easy" ? "IA iniciante" : value === "ai-hard" ? "IA avançada" : value === "ai-medium" ? "IA intermediária" : value === "online" ? "Multiplayer online" : "Solo";
    for (const item of s.history) {
        const li = document.createElement("li");
        const details = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = `${modeName(item.mode)} · ${opponentName(item.opponent)}`;
        const date = document.createElement("small");
        const parsedDate = new Date(item.date);
        date.textContent = Number.isNaN(parsedDate.getTime()) ? "Data indisponível" : parsedDate.toLocaleDateString("pt-BR");
        details.append(title, date);
        const outcome = document.createElement("span");
        outcome.className = "history-outcome" + (item.outcome === "win" ? "" : " loss");
        outcome.textContent = `${item.outcome === "win" ? "Vitória" : "Derrota"} · ${item.shots} tacadas`;
        li.append(details, outcome);
        host.append(li);
    }
}
async function start() {
    $("resultOverlay").classList.add("hidden");
    mode = $("homeMode").value;
    opponent = $("homeOpponent").value;
    if (opponent === "online") {
        if (mode === "practice") { mode = "8ball"; $("homeMode").value = "8ball"; }
        onlineClient.disconnect();
        onlineSnapshot = null;
        onlineRecorded = false;
        const name = $("playerAlias").value.trim() || "Jogador";
        const roomCode = $("roomCode").value.trim();
        try {
            onlineSession = roomCode
                ? await onlineClient.join(roomCode, name)
                : await onlineClient.create(mode, name);
            mode = onlineSession.mode;
            $("roomCode").value = "";
            const invite = new URL(window.location.href);
            invite.searchParams.set("room", onlineSession.code);
            $("onlineCode").textContent = onlineSession.code;
            $("onlineInviteLink").href = invite.toString();
            $("onlineInviteLink").textContent = invite.toString();
            $("onlinePanel").classList.remove("hidden");
            void renderLeaderboard();
            onlineClient.connect(onlineSession);
        } catch (error) {
            $("onlineStatus").textContent = error.message || "Não foi possível entrar na sala.";
            $("onlinePanel").classList.remove("hidden");
            return;
        }
    } else {
        onlineClient.disconnect();
        onlineSession = null;
        onlineSnapshot = null;
        $("onlinePanel").classList.add("hidden");
    }
    if (opponent === "tournament") {
        if (!tournamentState || tournamentState.finished) tournamentState = { matches: 0, wins: 0, losses: 0, finished: false };
        if (mode === "practice") { mode = "8ball"; $("homeMode").value = "8ball"; }
    } else {
        tournamentState = null;
        $("resetBtn").textContent = "↻ Nova partida";
    }
    balls = rack(mode); shots = 0; power = 0; charging = false; spin = { x: 0, y: 0 }; firstContact = null; railContact = false; potted = []; pottedHistory = []; group = null; groupOwner = null; turn = 0; over = false; paused = false; shotActive = false; aiTimer = 0; aiWait = 0; currentShooter = "player"; acc = 0;
    $("modeTitle").textContent = mode === "practice" ? "Treino livre" : mode === "8ball" ? "8-Ball" : "9-Ball"; $("gameMessage").textContent = "Mesa aberta"; $("sessionShots").textContent = "0"; $("playerName").textContent = opponent === "local" ? "Jogador 1" : "Você"; $("ballsLeft").textContent = balls.filter(b => b.active && !b.cue).length; $("powerFill").style.width = "0%"; $("pauseOverlay").classList.add("hidden"); showGame(); renderStats(); renderPocketed(); renderGroups(); renderTournamentStatus();
}
function setAim(p) { const cue = balls.find(b => b.cue && b.active); if (!cue || !p || charging || !stopped() || over || currentShooter !== "player" || aiTimer) return; angle = Math.atan2(p.y - cue.y, p.x - cue.x); }
async function shoot() {
    if (over || paused || !stopped() || !charging) return;
    if (opponent === "online") {
        const submittedPower = power;
        charging = false;
        power = 0;
        $("powerFill").style.width = "0%";
        try {
            await onlineClient.shoot({ angle, power: submittedPower, spinX: spin.x, spinY: spin.y });
            stats.saveShot();
            audio("cue");
        } catch (error) {
            $("gameMessage").textContent = error.message || "A tacada não foi aceita.";
            $("onlineStatus").textContent = error.message || "Falha ao enviar a tacada.";
        }
        return;
    }
    const cue = balls.find(b => b.cue && b.active); if (!cue) { charging = false; return; } charging = false; shotActive = true; const speed = PHYSICS.minSpeed + power * (PHYSICS.maxSpeed - PHYSICS.minSpeed); cue.vx = Math.cos(angle) * speed; cue.vy = Math.sin(angle) * speed; cue.spinX = spin.x; cue.spinY = spin.y; shots++; stats.saveShot(); $("sessionShots").textContent = shots; power = 0; firstContact = null; railContact = false; potted = []; audio("cue"); }
function endShot() {
    if (!shotActive) return;
    shotActive = false;
    const shooter = currentShooter;
    const shooterIndex = shooter === "ai" ? 1 : opponent === "local" ? turn : 0;
    const shooterGroup = group && groupOwner !== null && shooterIndex !== groupOwner
        ? (group === "solids" ? "stripes" : "solids")
        : group;
    const result = evaluate(mode, balls, { potted, firstContact, railContact, group: shooterGroup });

    if (result.group && !group) {
        group = result.group;
        groupOwner = shooterIndex;
    }

    renderGroups();
    $("gameMessage").textContent = result.message;
    $("ballsLeft").textContent = balls.filter(ball => ball.active && !ball.cue).length;

    if (result.over) {
        over = true;
        const winnerIndex = result.winner === "shooter"
            ? shooterIndex
            : result.winner === "opponent"
                ? 1 - shooterIndex
                : null;
        const playerWon = winnerIndex === 0;
        stats.finish(playerWon, shots, { mode, opponent });
        renderStats();

        let resultTitle = winnerIndex === null
            ? "Empate!"
            : opponent === "local"
                ? `Jogador ${winnerIndex + 1} venceu!`
                : isAiOpponent()
                    ? (winnerIndex === 1 ? "A IA venceu!" : "Você venceu!")
                    : opponent === "none" && winnerIndex === 1
                        ? "Você perdeu!"
                        : "Você venceu!";
        let resultMessage = result.message;
        let rematchLabel = "Jogar novamente ↗";

        if (opponent === "tournament" && tournamentState) {
            tournamentState.matches++;
            if (playerWon) tournamentState.wins++;
            else tournamentState.losses++;
            tournamentState.finished = tournamentState.wins >= 2 || tournamentState.losses >= 2;
            $("gameMessage").textContent = tournamentState.finished
                ? (tournamentState.wins >= 2 ? "Torneio concluído: você é o campeão!" : "Torneio concluído: a IA venceu a série.")
                : `${playerWon ? "Rodada vencida!" : "Rodada perdida."} Placar: ${tournamentState.wins} × ${tournamentState.losses}. Inicie a próxima rodada.`;
            renderTournamentStatus();
            resultTitle = tournamentState.finished
                ? (tournamentState.wins >= 2 ? "Você venceu o torneio!" : "A IA venceu o torneio!")
                : (playerWon ? "Rodada vencida!" : "Rodada perdida!");
            resultMessage = $("gameMessage").textContent;
            rematchLabel = tournamentState.finished ? "Novo torneio ↗" : "Próxima rodada ↗";
        }

        showResult(resultTitle, resultMessage, { rematchLabel });
        charging = false;
        power = 0;
    } else if (opponent === "local" && mode !== "practice") {
        if (!result.keepTurn) turn = 1 - turn;
        $("playerName").textContent = turn ? "Jogador 2" : "Jogador 1";
    } else if (isAiOpponent() && mode !== "practice") {
        if (shooter === "ai") {
            currentShooter = result.keepTurn ? "ai" : "player";
        } else {
            currentShooter = result.keepTurn ? "player" : "ai";
        }
        if (currentShooter === "ai") aiWait = performance.now() + 700;
    } else {
        currentShooter = "player";
    }

    potted = [];
    firstContact = null;
    railContact = false;
}
function respotCue() { const cue = balls.find(b => b.cue); if (!cue) return; cue.active = true; cue.x = 220; cue.y = 235; cue.vx = cue.vy = 0; cue.spinX = cue.spinY = 0; for (let i = 0; i < balls.length; i++) { const other = balls[i]; if (other !== cue && other.active && Math.hypot(other.x - cue.x, other.y - cue.y) < cue.r + other.r + 2) { cue.x = 190; cue.y = 235; break; } } }
function update(dt) {
    if (charging) power = Math.min(1, power + dt / 1.05); $("powerFill").style.width = (power * 100) + "%";
    if (opponent === "online") return;
    const max = balls.reduce((m, b) => Math.max(m, b.active ? b.speed : 0), 0), steps = Math.max(1, Math.min(16, Math.ceil(max * dt / 3.2)));
    for (let i = 0; i < steps; i++)physics.step(
        balls,
        dt / steps,
        b => { potted.push(b.number); pottedHistory.push({ number: b.number, stripe: b.stripe, color: b.color }); renderer.emit(b.x,b.y,b.color,18,1.8); renderPocketed(); audio("pocket"); if (b.cue) respotCue(); },
        (a, b, impact) => { if ((a.cue || b.cue) && firstContact === null) firstContact = a.cue ? b.number : a.number; if (impact > 70) renderer.emit((a.x+b.x)/2,(a.y+b.y)/2,"#f0d39a",4,Math.min(1.5,impact/500)); audio("ball"); },
        (b) => { if (firstContact !== null) railContact = true; renderer.emit(b.x,b.y,"#d8b875",3,.5); audio("wall"); }
    );
    if (shotActive && !charging && stopped()) endShot();
    if (aiWait && performance.now() >= aiWait && !shotActive && !over && !paused && stopped()) { aiWait = 0; const plan = new ShotPlanner(opponent === "tournament" ? "ai-hard" : opponent).choose(balls, { mode, group: currentShooter === "ai" && group ? (group === "solids" ? "stripes" : "solids") : group }); if (plan) { const cue = balls.find(b => b.cue && b.active); if (cue) { currentShooter = "ai"; angle = plan.angle; power = plan.power; charging = true; shoot(); } else { currentShooter = "player"; } } else currentShooter = "player"; }
}
function frame(now) { const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (!paused && !$("gameScreen").classList.contains("hidden")) { acc += dt; let count = 0; while (acc >= PHYSICS.fixed && count < 20) { update(PHYSICS.fixed); acc -= PHYSICS.fixed; count++; } if (count === 20) acc = 0; } if (!$("gameScreen").classList.contains("hidden")) { renderer.effectsEnabled = !document.documentElement.classList.contains("reduced"); renderer.tickEffects(dt); renderer.draw(balls, angle, power, aimAssist, shotActive); } requestAnimationFrame(frame); }
new InputController(canvas, { move: setAim, down: p => { if (paused || over || currentShooter !== "player" || aiWait || !stopped()) return; if (p) setAim(p); charging = true; power = 0; }, up: p => { if (p) setAim(p); shoot(); }, cancel: () => { charging = false; power = 0; }, rotate: d => { if (currentShooter === "player" && !charging && !over) angle += d; } });
$("refreshLeaderboard").onclick = () => { void renderLeaderboard(); };
$("copyInvite").onclick = async () => {
    const link = $("onlineInviteLink").href;
    try {
        await navigator.clipboard.writeText(link);
        $("onlineStatus").textContent = "Convite copiado para a área de transferência.";
    } catch {
        $("onlineStatus").textContent = "Copie o link exibido no painel da sala.";
    }
};
const invitedRoom = new URLSearchParams(window.location.search).get("room");
if (invitedRoom) {
    $("homeOpponent").value = "online";
    $("roomCode").value = invitedRoom.toUpperCase().slice(0, 8);
    $("onlineControls").classList.remove("hidden");
}
function syncMusicButton(playing) {
    const button = $("musicToggle");
    button.classList.toggle("is-playing", playing);
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", playing ? "Desligar rádio rock" : "Ligar rádio rock");
    $("musicLabel").textContent = playing ? "ROCK RADIO · ON AIR" : "ROCK RADIO · OFF";
}
let musicPreference = true;
async function startRockRadio() {
    if (!musicPreference || rockRadio.isPlaying) return;
    const playing = await rockRadio.start();
    syncMusicButton(playing);
}
$("musicToggle").onclick = async () => {
    musicPreference = !rockRadio.isPlaying;
    const playing = await rockRadio.toggle();
    musicPreference = playing;
    syncMusicButton(playing);
};
window.addEventListener("pagehide", () => rockRadio.stop(), { once: true });
$("resultHome").onclick = showHome; $("resultRematch").onclick = () => { void start(); };
$("playBtn").onclick = () => { void startRockRadio(); void start(); }; $("homeBrand").onclick = showHome; $("homeBtn").onclick = showHome; $("resetBtn").onclick = start; $("pauseBtn").onclick = () => { paused = !paused; $("pauseOverlay").classList.toggle("hidden", !paused); }; $("resumeBtn").onclick = () => { paused = false; $("pauseOverlay").classList.add("hidden"); last = performance.now(); };
$("sound").onchange = e => sound = e.target.checked; $("soundToggle").onclick = () => { $("sound").checked = !$("sound").checked; sound = $("sound").checked; }; $("aimAssist").onchange = e => aimAssist = e.target.checked; $("reducedMotion").onchange = e => document.documentElement.classList.toggle("reduced", e.target.checked); $("clearStats").onclick = () => { stats.clear(); renderStats(); }; $("homeMode").onchange = () => { $("homeMode").setAttribute("aria-label", "Modalidade: " + $("homeMode").selectedOptions[0].textContent); }; $("homeOpponent").onchange = () => {
    $("homeOpponent").setAttribute("aria-label", "Adversário: " + $("homeOpponent").selectedOptions[0].textContent);
    $("onlineControls").classList.toggle("hidden", $("homeOpponent").value !== "online");
};
const spinCanvas = $("spin"), sc = spinCanvas.getContext("2d"); let spinDrag = false; function drawSpin() { sc.clearRect(0, 0, 150, 150); sc.beginPath(); sc.arc(75, 75, 62, 0, Math.PI * 2); sc.fillStyle = "#f3eee0"; sc.fill(); sc.strokeStyle = "#bba16d"; sc.lineWidth = 2; sc.stroke(); sc.beginPath(); sc.arc(75, 75, 38, 0, Math.PI * 2); sc.strokeStyle = "#c8c1b0"; sc.stroke(); sc.beginPath(); sc.moveTo(75, 15); sc.lineTo(75, 135); sc.moveTo(15, 75); sc.lineTo(135, 75); sc.stroke(); sc.beginPath(); sc.arc(75 + spin.y * 48, 75 - spin.x * 48, 8, 0, Math.PI * 2); sc.fillStyle = "#b48b43"; sc.fill(); }
function spinPoint(e) { const r = spinCanvas.getBoundingClientRect(), x = (e.clientX - r.left) * 150 / r.width - 75, y = (e.clientY - r.top) * 150 / r.height - 75, d = Math.hypot(x, y), k = Math.min(1, d / 48) / (d || 1); spin.x = -y * k; spin.y = x * k; drawSpin(); $("spinValue").textContent = Math.hypot(spin.x, spin.y) < .08 ? "NEUTRO" : spin.x > .35 ? "TOP SPIN" : spin.x < -.35 ? "BACK SPIN" : spin.y > 0 ? "SIDE RIGHT" : "SIDE LEFT"; }
spinCanvas.onpointerdown = e => { spinDrag = true; spinCanvas.setPointerCapture(e.pointerId); spinPoint(e); }; spinCanvas.onpointermove = e => { if (spinDrag) spinPoint(e); }; spinCanvas.onpointerup = () => spinDrag = false; drawSpin(); renderStats(); requestAnimationFrame(frame);
