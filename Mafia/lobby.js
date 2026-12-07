function buildVoteBoard(game, you, anonymous) {
  const playerName = (id) => id === null ? 'No lynch'
    : game.players.find((player) => player.id === id)?.name || 'Unknown player';
  return game.voteCounts.map(({ targetId, count }) => ({
    targetId, count, name: playerName(targetId),
    yours: game.hasVoted && game.myVote === targetId,
    voters: anonymous ? [] : game.votes.filter((vote) => vote.targetId === targetId)
      .map((vote) => `${playerName(vote.voterId)}${vote.voterId === you ? ' (you)' : ''}`),
  })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function gameViewChanges(previous, game) {
  if (!previous) return { phase: true, notice: false, privateNotice: false, privateChat: false, votes: false };
  const phase = previous.phase !== game.phase;
  const changed = (key) => JSON.stringify(previous[key]) !== JSON.stringify(game[key]);
  return {
    phase,
    notice: !phase && previous.notice !== game.notice,
    privateNotice: !phase && previous.privateNotice !== game.privateNotice && Boolean(game.privateNotice),
    privateChat: !phase && ['mafiaMessages', 'groupMessages', 'jailMessages', 'mediumQuestion']
      .some(changed),
    votes: !phase && (changed('voteCounts') || changed('votes')),
  };
}

if (typeof module !== 'undefined') module.exports = { buildVoteBoard, gameViewChanges };

if (typeof window !== 'undefined') (() => {
  const SESSION_KEY = 'mafia.session';
  const $ = (id) => document.getElementById(id);
  const ALIGNMENTS = [
    { id: 'town', name: 'Town', min: 3, max: 8 },
    { id: 'mafia', name: 'Mafia', min: 1, max: 3 },
    { id: 'neutral', name: 'Neutral', min: 0, max: 1 },
    { id: 'cult', name: 'Cult', min: 0, max: 0 },
    { id: 'masons', name: 'Masons', min: 0, max: 0 },
    { id: 'werewolf', name: 'Werewolf', min: 0, max: 0 },
  ];
  const ROLES = [
    { id: 'godfather', name: 'Godfather', alignment: 'mafia', description: 'Mafia leader; appears innocent to investigators.', enabled: true, min: 1, max: 1 },
    { id: 'mafioso', name: 'Mafioso', alignment: 'mafia', description: 'Carries out the Mafia kill.', enabled: true, min: 0, max: 1 },
    { id: 'consigliere', name: 'Consigliere', alignment: 'mafia', description: 'Learns a target’s exact role.', enabled: true, min: 0, max: 1 },
    { id: 'consort', name: 'Consort', alignment: 'mafia', description: 'Blocks a target’s night ability.', enabled: true, min: 0, max: 1 },
    { id: 'framer', name: 'Framer', alignment: 'mafia', description: 'Makes a target appear suspicious to investigators.', enabled: true, min: 0, max: 1 },
    { id: 'janitor', name: 'Janitor', alignment: 'mafia', description: 'Conceals a victim’s role when they die.', enabled: true, min: 0, max: 1 },
    { id: 'mobWife', name: 'Mob Wife', alignment: 'mafia', description: 'Her death grants the Mafia an extra kill the next night.', enabled: true, min: 0, max: 1 },
    { id: 'recruiter', name: 'Recruiter', alignment: 'mafia', description: 'Can convert a player to the Mafia alignment.', enabled: false, min: 0, max: 1 },
    { id: 'detective', name: 'Detective', alignment: 'town', description: 'Investigates one player each night.', enabled: true, min: 1, max: 1 },
    { id: 'sheriff', name: 'Sheriff', alignment: 'town', description: 'Checks a player for Mafia alignment.', enabled: true, min: 0, max: 1 },
    { id: 'doctor', name: 'Doctor', alignment: 'town', description: 'Protects one player from a night kill.', enabled: true, min: 0, max: 1 },
    { id: 'jailor', name: 'Jailor', alignment: 'town', description: 'Jails and blocks a player at night.', enabled: true, min: 0, max: 1 },
    { id: 'crier', name: 'Crier', alignment: 'town', description: 'Can publish a message to the town.', enabled: true, min: 0, max: 1 },
    { id: 'busDriver', name: 'Bus Driver', alignment: 'town', description: 'Redirects actions between two players.', enabled: true, min: 0, max: 1 },
    { id: 'witchDoctor', name: 'Witch Doctor', alignment: 'town', description: 'A Town support role with a special night ability.', enabled: true, min: 0, max: 1 },
    { id: 'medium', name: 'Medium', alignment: 'town', description: 'Can communicate with the dead; yes or no only.', enabled: false, min: 0, max: 0, toggleOnly: true },
    { id: 'bodyguard', name: 'Bodyguard', alignment: 'town', description: 'Guards a player and may die protecting them.', enabled: true, min: 0, max: 1 },
    { id: 'vigilante', name: 'Vigilante', alignment: 'town', description: 'Can kill a player at night.', enabled: true, min: 0, max: 1 },
    { id: 'mayor', name: 'Mayor', alignment: 'town', description: 'May reveal to increase their day vote.', enabled: true, min: 0, max: 1 },
    { id: 'escort', name: 'Escort', alignment: 'town', description: 'Blocks a target’s night ability.', enabled: true, min: 0, max: 1 },
    { id: 'lookout', name: 'Lookout', alignment: 'town', description: 'Watches a player to see who visits them.', enabled: true, min: 0, max: 1 },
    { id: 'grandma', name: 'Grandma with a Gun', alignment: 'town', description: 'Kills anyone who visits her at night.', enabled: false, min: 0, max: 1 },
    { id: 'jester', name: 'Jester', alignment: 'neutral', description: 'Wins by being eliminated by the town.', enabled: true, min: 0, max: 1 },
    { id: 'serialKiller', name: 'Serial Killer', alignment: 'neutral', description: 'Independent killer who acts at night.', enabled: true, min: 0, max: 1 },
    { id: 'lovers', name: 'Lovers', alignment: 'neutral', description: 'A linked pair; configure their count in pairs.', enabled: false, min: 0, max: 2, pairSize: 2 },
    { id: 'executioner', name: 'Executioner', alignment: 'neutral', description: 'Has a target they must get eliminated.', enabled: false, min: 0, max: 1 },
    { id: 'amnesiac', name: 'Amnesiac', alignment: 'neutral', description: 'Chooses a dead player’s role to remember.', enabled: false, min: 0, max: 1 },
    { id: 'arsonist', name: 'Arsonist', alignment: 'neutral', description: 'Douses targets and can ignite them.', enabled: false, min: 0, max: 1 },
    { id: 'cultLeader', name: 'Cult Leader', alignment: 'cult', description: 'Leads the Cult and recruits new members.', enabled: false, min: 0, max: 1 },
    { id: 'cultist', name: 'Cultist', alignment: 'cult', description: 'Member of the Cult.', enabled: false, min: 0, max: 5 },
    { id: 'mason', name: 'Mason', alignment: 'masons', description: 'Knows who the other Masons are.', enabled: false, min: 0, max: 5 },
    { id: 'masonLeader', name: 'Mason Leader', alignment: 'masons', description: 'Leads the Mason group.', enabled: false, min: 0, max: 1 },
    { id: 'werewolf', name: 'Werewolf', alignment: 'werewolf', description: 'Predator who hunts during the full moon.', enabled: false, min: 0, max: 1 },
    { id: 'alphaWerewolf', name: 'Alpha Werewolf', alignment: 'werewolf', description: 'Powerful leader of the Werewolf pack.', enabled: false, min: 0, max: 1 },
  ];
  const socket = io(window.MAFIA_SERVER_URL, { autoConnect: true });
  let state = null;
  let settingsSignature = '';
  let gameActionType = null;
  let feedbackTimer;

  function replayEffect(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  function gameFeedback(message) {
    const feedback = $('game-feedback');
    clearTimeout(feedbackTimer);
    feedback.textContent = message;
    feedback.hidden = false;
    replayEffect(feedback, 'is-visible');
    feedbackTimer = setTimeout(() => { feedback.hidden = true; }, 3000);
  }

  function numberInput(id, label, min, max, value, step = 1) {
    const input = document.createElement('input');
    input.type = 'number';
    input.id = id;
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.setAttribute('aria-label', label);
    return input;
  }

  function numberField(input, text) {
    const label = document.createElement('label');
    label.className = 'range-number';
    label.append(input, document.createTextNode(text));
    return label;
  }

  function buildAlignmentControls() {
    for (const alignment of ALIGNMENTS) {
      const row = document.createElement('div');
      row.className = 'alignment-row';
      const name = document.createElement('strong');
      name.textContent = alignment.name;
      const min = numberInput(`alignment-${alignment.id}-min`, `${alignment.name} minimum`, 0, 15, alignment.min);
      const max = numberInput(`alignment-${alignment.id}-max`, `${alignment.name} maximum`, 0, 15, alignment.max);
      row.append(name, numberField(min, 'min'), numberField(max, 'max'));
      $('alignment-list').append(row);
      min.addEventListener('input', updateRoleBudget);
      max.addEventListener('input', updateRoleBudget);
    }
  }

  function buildRoleControls() {
    for (const role of ROLES) {
      const row = document.createElement('div');
      row.className = `role-row faction-${role.alignment}${role.toggleOnly ? ' role-toggle-only' : ''}`;

      const info = document.createElement('div');
      info.className = 'role-info';
      const name = document.createElement('strong');
      name.textContent = role.name;
      const detail = document.createElement('span');
      detail.textContent = `${ALIGNMENTS.find((item) => item.id === role.alignment).name} / ${role.description}`;
      info.append(name, detail);

      const enabled = document.createElement('input');
      enabled.type = 'checkbox';
      enabled.id = `role-${role.id}-enabled`;
      enabled.checked = role.enabled;
      enabled.setAttribute('aria-label', `Enable ${role.name}`);
      const enabledLabel = document.createElement('label');
      enabledLabel.className = 'role-toggle';
      const enabledText = document.createElement('span');
      enabledText.id = `role-${role.id}-state`;
      enabledLabel.append(enabled, enabledText);

      row.append(info, enabledLabel);
      if (role.toggleOnly) {
        const toggleOnlyValue = document.createElement('span');
        toggleOnlyValue.className = 'role-toggle-only-value';
        toggleOnlyValue.textContent = 'Yes / No';
        row.append(toggleOnlyValue);
      } else {
        const min = numberInput(`role-${role.id}-min`, `${role.name} minimum`, 0, 15, role.min, role.pairSize || 1);
        const max = numberInput(`role-${role.id}-max`, `${role.name} maximum`, 0, 15, role.max, role.pairSize || 1);
        const chance = numberInput(`role-${role.id}-chance`, `${role.name} extra chance percent`, 0, 100, 100);
        row.append(numberField(min, ''), numberField(max, ''), numberField(chance, '%'));
        for (const input of [min, max, chance]) input.addEventListener('input', updateRoleBudget);
      }
      $('role-list').append(row);
      enabled.addEventListener('change', updateRoleBudget);
    }
  }

  function updateRoleBudget() {
    if (!state) return;
    const minimum = ALIGNMENTS.reduce((sum, alignment) =>
      sum + (Number($(`alignment-${alignment.id}-min`).value) || 0), 0);
    const maximum = ALIGNMENTS.reduce((sum, alignment) =>
      sum + (Number($(`alignment-${alignment.id}-max`).value) || 0), 0);
    const budget = $('role-budget');
    budget.textContent = `Alignment total: ${minimum}–${maximum}; room capacity: ${state.maxPlayers}; players joined: ${state.players.length}.`;
    budget.classList.toggle('over-budget', minimum > state.maxPlayers ||
      maximum < state.minPlayers || state.players.length < minimum || state.players.length > maximum);
    for (const alignment of ALIGNMENTS) {
      $(`alignment-${alignment.id}-min`).max = String(state.maxPlayers);
      $(`alignment-${alignment.id}-max`).max = String(state.maxPlayers);
    }
    for (const role of ROLES) {
      const enabled = $(`role-${role.id}-enabled`).checked;
      const row = $(`role-${role.id}-enabled`).closest('.role-row');
      row.classList.toggle('role-disabled', !enabled);
      $(`role-${role.id}-state`).textContent = enabled ? 'On' : 'Off';
      if (!role.toggleOnly) {
        const roleLimit = role.pairSize || (['mason', 'cultist'].includes(role.id) ? state.maxPlayers : 1);
        $(`role-${role.id}-min`).max = String(Math.min(state.maxPlayers, roleLimit));
        $(`role-${role.id}-max`).max = String(Math.min(state.maxPlayers, roleLimit));
      }
    }
  }

  function syncSettingsControls(settings) {
    const signature = JSON.stringify({ roles: settings.roles, alignments: settings.alignments });
    if (signature === settingsSignature) return;
    settingsSignature = signature;
    for (const alignment of ALIGNMENTS) {
      const range = settings.alignments?.[alignment.id] || alignment;
      $(`alignment-${alignment.id}-min`).value = String(range.min);
      $(`alignment-${alignment.id}-max`).value = String(range.max);
    }
    for (const role of ROLES) {
      const value = settings.roles?.[role.id] || { ...role, chance: 100 };
      $(`role-${role.id}-enabled`).checked = value.enabled;
      if (role.toggleOnly) continue;
      $(`role-${role.id}-min`).value = String(value.min);
      $(`role-${role.id}-max`).value = String(value.max);
      $(`role-${role.id}-chance`).value = String(value.chance);
    }
    updateRoleBudget();
  }

  const loadSession = () => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  };
  const saveSession = (code, token) => localStorage.setItem(SESSION_KEY, JSON.stringify({ code, token }));
  const clearSession = () => localStorage.removeItem(SESSION_KEY);

  function showStatus(message, kind = 'error') {
    const el = $('status');
    el.textContent = message;
    el.className = `status ${kind}`;
    el.hidden = !message;
  }

  function show(view) {
    for (const id of ['view-join', 'view-lobby', 'view-started']) $(id).hidden = id !== view;
  }

  function request(event, payload = {}) {
    return new Promise((resolve) => {
      socket.timeout(8000).emit(event, payload, (err, res) => {
        if (err) return resolve({ ok: false, message: 'Server did not respond.' });
        resolve(res);
      });
    });
  }

  function enterRoom(res) {
    saveSession(res.code, res.token);
    history.replaceState(null, '', `?room=${res.code}`);
    showStatus('');
  }

  function leaveToJoin(message) {
    state = null;
    clearSession();
    history.replaceState(null, '', location.pathname);
    show('view-join');
    showStatus(message, 'info');
  }

  async function submitEntry(event, payload) {
    const name = $('name').value.trim();
    if (!name) return showStatus('Enter a display name first.');
    const res = await request(event, { ...payload, name });
    if (!res.ok) return showStatus(res.message);
    enterRoom(res);
  }

  function render(previousGame) {
    if (!state) return;
    const me = state.players.find((p) => p.id === state.you);
    const isHost = state.hostId === state.you;

    if (state.phase === 'started') {
      if ($('view-started').hidden) showStatus('');
      show('view-started');
      $('back-btn').hidden = !isHost;
      renderGame(previousGame);
      return;
    }
    gameActionType = null;
    show('view-lobby');

    $('copy-code').textContent = state.code;
    $('count').textContent = `(${state.players.length}/${state.maxPlayers})`;

    const list = $('players');
    list.replaceChildren();
    for (const p of state.players) {
      const li = document.createElement('li');
      if (!p.connected) li.classList.add('offline');

      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = p.name;
      if (p.id === state.you) {
        const you = document.createElement('span');
        you.className = 'you';
        you.textContent = ' (you)';
        name.append(you);
      }
      li.append(name);

      const tags = [];
      if (p.isHost) tags.push(['host', 'Host']);
      else if (!p.connected) tags.push(['', 'Offline']);
      else if (p.ready) tags.push(['ready', 'Ready']);
      for (const [cls, text] of tags) {
        const b = document.createElement('span');
        b.className = `badge ${cls}`.trim();
        b.textContent = text;
        li.append(b);
      }

      if (isHost && p.id !== state.you) {
        const kick = document.createElement('button');
        kick.className = 'kick';
        kick.title = `Kick ${p.name}`;
        kick.textContent = 'X';
        kick.addEventListener('click', async () => {
          const res = await request('host:kick', { playerId: p.id });
          if (!res.ok) showStatus(res.message);
        });
        li.append(kick);
      }
      list.append(li);
    }

    $('host-controls').hidden = !isHost;
    const suggestedButton = $('suggested-setup-btn');
    suggestedButton.disabled = !isHost || state.players.length < state.minPlayers;
    suggestedButton.textContent = `Use Suggested Setup (${state.players.length} Joined)`;
    suggestedButton.title = state.players.length < state.minPlayers
      ? `Available when at least ${state.minPlayers} players have joined.`
      : 'Set alignment and role ranges for the joined players.';
    const select = $('max-players');
    if (isHost) {
      const settings = state.settings || {};
      syncSettingsControls(settings);
      select.replaceChildren();
      const alignmentMinimum = ALIGNMENTS.reduce((sum, alignment) =>
        sum + (Number(settings.alignments?.[alignment.id]?.min) || 0), 0);
      for (let n = state.minPlayers; n <= state.maxPlayersLimit; n++) {
        const opt = new Option(String(n), String(n), false, n === state.maxPlayers);
        opt.disabled = n < state.players.length || n < alignmentMinimum;
        select.append(opt);
      }
      for (const [id, key] of [
        ['day-length', 'dayLength'],
        ['night-length', 'nightLength'],
        ['discussion-length', 'discussionLength'],
        ['lynch-mode', 'lynchMode'],
        ['role-reveal', 'roleReveal'],
      ]) $(id).value = String(settings[key] ?? $(id).value);
      $('no-lynch').checked = settings.noLynch ?? true;
      $('anonymous-votes').checked = settings.anonymousVotes ?? false;
      $('last-words').checked = settings.lastWords ?? true;
      $('crier-limit').value = settings.crierMessageLimit === null ? '' : String(settings.crierMessageLimit);
      $('vigilante-ammo').value = settings.vigilanteAmmo === null ? '' : String(settings.vigilanteAmmo);
      updateRoleBudget();
    }

    const ready = $('ready-btn');
    ready.hidden = isHost;
    ready.textContent = me?.ready ? 'Ready' : 'Ready';
    ready.classList.toggle('is-ready', Boolean(me?.ready));

    const start = $('start-btn');
    start.hidden = !isHost;
    start.disabled = !state.canStart;

    let hint = '';
    if (state.players.length < state.minPlayers) {
      hint = `Need at least ${state.minPlayers} players to start.`;
    } else {
      if (isHost && !state.canStart) {
        hint = 'Waiting for everyone to be connected and ready.';
      } else if (!isHost) {
        hint = 'Waiting for the host to start.';
      }
    }
    $('start-hint').textContent = hint;
  }

  function updateGameTimer() {
    const game = state?.game;
    if (!game || game.deadline === null) {
      $('game-timer').textContent = '';
      return;
    }
    const seconds = Math.max(0, Math.ceil((game.deadline - Date.now()) / 1000));
    $('game-timer').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} remaining`;
    $('game-timer').classList.toggle('is-urgent', seconds <= 30);
  }

  function renderGame(previousGame) {
    const game = state.game;
    if (!game) return;
    const labels = { opening: 'Opening discussion', night: 'Night', day: 'Day vote', finished: 'Game over' };
    const headlines = { opening: 'The city gathers', night: 'Night falls', day: 'The city wakes', finished: 'The verdict' };
    const changes = gameViewChanges(previousGame, game);
    $('view-started').dataset.phase = game.phase;
    $('game-phase').textContent = labels[game.phase];
    $('game-event-kicker').textContent = game.phase === 'finished' ? 'FINAL REPORT' : 'CITY BULLETIN';
    $('game-event-title').textContent = headlines[game.phase];
    const roleName = ROLES.find((role) => role.id === game.role)?.name || 'Citizen';
    $('game-role').textContent = `Your role: ${roleName}${game.alive ? '' : ' / Eliminated'}`;
    $('game-notice').textContent = game.notice;
    $('game-private-notice').textContent = game.privateNotice || '';
    $('game-private-notice').hidden = !game.privateNotice;
    if (changes.phase || changes.notice) {
      replayEffect($('game-announcements'), 'is-breaking');
      replayEffect($('view-started'), 'phase-impact');
    }
    if (changes.privateNotice) replayEffect($('game-private-notice'), 'is-breaking');
    updateGameTimer();

    const players = $('game-players');
    $('game-player-count').textContent = `${game.players.filter((player) => player.alive).length} alive`;
    players.replaceChildren();
    for (const player of game.players) {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = `${player.name}${player.id === state.you ? ' (you)' : ''}`;
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = `${player.alive ? 'Alive' : 'Eliminated'}${player.role ? ` / ${player.role}` : player.roleHidden ? ' / Role concealed' : ''}`;
      item.append(name, badge);
      players.append(item);
    }

    const canKill = !game.expanded && game.phase === 'night' && game.alive && game.role === 'mafioso';
    const canProtect = !game.expanded && game.phase === 'night' && game.alive && game.role === 'doctor';
    const canInvestigate = !game.expanded && game.phase === 'night' && game.alive && game.role === 'sheriff';
    const canVote = game.phase === 'day' && game.alive;
    $('game-action').hidden = !canKill && !canProtect && !canInvestigate && !canVote;
    $('game-action-hint').textContent = !game.alive ? 'You are eliminated and cannot act or discuss.'
      : game.expanded && game.phase === 'night' ? ''
        : game.phase === 'night' && !canKill && !canProtect && !canInvestigate ? 'Wait for night to end.'
        : game.phase === 'night' && game.nightTarget ? 'Action recorded. You can change it until night resolves.'
        : game.phase === 'opening' ? 'Discuss before the first night.'
          : canVote && game.hasVoted ? 'Vote recorded. You can change it until voting resolves.' : '';
    if (canKill || canProtect || canInvestigate || canVote) {
      const select = $('game-target');
      const actionType = canKill ? 'kill' : canProtect ? 'protect' : canInvestigate ? 'investigate' : 'vote';
      const selected = gameActionType === actionType ? select.value : '';
      gameActionType = actionType;
      select.replaceChildren(new Option('Choose a player', ''));
      for (const player of game.players) {
        if (!player.alive || ((canKill || canProtect || canInvestigate) && player.id === state.you)) continue;
        select.add(new Option(player.name, player.id));
      }
      if (canVote && state.settings.noLynch) select.add(new Option('No lynch', '__no_lynch__'));
      const current = selected || (game.phase === 'night' ? game.nightTarget
        : game.hasVoted ? game.myVote ?? '__no_lynch__' : '');
      if ([...select.options].some((option) => option.value === current)) select.value = current;
      $('game-target-label').textContent = canKill ? 'Choose a player to kill'
        : canProtect ? 'Choose a player to protect' : canInvestigate ? 'Choose a player to investigate' : 'Choose your vote';
      $('game-action-btn').textContent = canKill ? 'Confirm kill' : canProtect ? 'Protect player'
        : canInvestigate ? 'Investigate player' : 'Cast vote';
    } else {
      gameActionType = null;
    }

    $('game-votes').hidden = game.phase !== 'day';
    const votes = $('game-vote-list');
    votes.replaceChildren();
    const board = buildVoteBoard(game, state.you, state.settings.anonymousVotes);
    const highest = board[0]?.count || 1;
    $('game-vote-status').textContent = state.settings.anonymousVotes ? 'Anonymous ballots'
      : `${game.votes.length} / ${game.players.filter((player) => player.alive).length} players voted`;
    if (!board.length) {
      const item = document.createElement('li');
      item.className = 'vote-empty';
      item.textContent = 'No votes cast yet.';
      votes.append(item);
    }
    for (const entry of board) {
      const item = document.createElement('li');
      item.className = 'vote-entry';
      const row = document.createElement('div');
      row.className = 'vote-entry-heading';
      const name = document.createElement('strong');
      name.textContent = `${entry.name}${entry.yours ? ' / your vote' : ''}`;
      const count = document.createElement('span');
      count.textContent = `${entry.count} vote ${entry.count === 1 ? 'point' : 'points'}`;
      const bar = document.createElement('div');
      bar.className = 'vote-meter';
      bar.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.style.width = `${entry.count / highest * 100}%`;
      bar.append(fill);
      row.append(name, count);
      item.append(row, bar);
      if (!state.settings.anonymousVotes && entry.voters.length) {
        const voters = document.createElement('p');
        voters.className = 'vote-voters';
        voters.textContent = `From: ${entry.voters.join(', ')}`;
        item.append(voters);
      }
      votes.append(item);
    }
    if (changes.votes) replayEffect($('game-votes'), 'is-updated');
    const messages = $('game-messages');
    const nearBottom = messages.scrollHeight - messages.clientHeight - messages.scrollTop < 32;
    const oldScrollTop = messages.scrollTop;
    const publicMessages = game.phase === 'night'
      ? game.messages.filter((message) => message.night === game.nightNumber && game.expanded) : game.messages;
    const previousMessages = previousGame?.phase === game.phase
      ? game.phase === 'night'
        ? previousGame.messages.filter((message) => message.night === previousGame.nightNumber && previousGame.expanded)
        : previousGame.messages : null;
    const samePrefix = previousMessages && previousMessages.length <= publicMessages.length &&
      previousMessages.every((message, index) => JSON.stringify(message) === JSON.stringify(publicMessages[index]));
    if (!samePrefix) messages.replaceChildren();
    const start = samePrefix ? previousMessages.length : 0;
    for (const message of publicMessages.slice(start)) {
      const item = document.createElement('li');
      item.textContent = `${message.name}: ${message.text}`;
      if (samePrefix) item.className = 'is-new';
      messages.append(item);
    }
    if (!samePrefix || start < publicMessages.length) {
      messages.scrollTop = nearBottom ? messages.scrollHeight : oldScrollTop;
    }
    $('game-discussion').hidden = game.phase === 'night' && publicMessages.length === 0;
    $('game-chat-form').hidden = !game.alive || !['opening', 'day'].includes(game.phase);
    $('game-private-chats').classList.remove('is-updated');
    window.renderExpandedControls($('expanded-controls'), state, async (event, payload) => {
      const res = await request(`game:${event}`, payload);
      showStatus(res.ok ? '' : res.message);
      if (res.ok) gameFeedback(event.endsWith('Chat') || event === 'mediumQuestion'
        ? 'Message sent.' : event === 'nightReady'
          ? payload.ready ? 'Ready for day.' : 'Readiness canceled.' : 'Action recorded.');
      return res.ok;
    }, $('game-private-chats'));
    if (changes.privateChat) replayEffect($('game-private-chats'), 'is-updated');
  }

  setInterval(updateGameTimer, 1000);

  socket.on('room:state', (s) => {
    const previousGame = state?.code === s.code && state.phase === 'started' && s.phase === 'started'
      ? state.game : null;
    state = s;
    render(previousGame);
  });

  socket.on('room:kicked', () => leaveToJoin('You were removed from the room by the host.'));

  socket.on('connect', async () => {
    const session = loadSession();
    if (!session) return;
    const res = await request('room:rejoin', session);
    if (res.ok) {
      enterRoom(res);
    } else if (['NO_ROOM', 'BAD_TOKEN'].includes(res.error)) {
      leaveToJoin('Your previous room has ended.');
    }
  });

  socket.on('disconnect', () => {
    if (state) showStatus('Connection lost. Reconnecting...', 'info');
  });

  socket.on('connect_error', () => showStatus('Cannot reach the game server.'));

  $('create-btn').addEventListener('click', () => submitEntry('room:create', {}));
  $('join-btn').addEventListener('click', () => submitEntry('room:join', { code: $('code').value }));
  $('code').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase();
  });
  $('name').addEventListener('keydown', (e) => e.key === 'Enter' && $('create-btn').click());
  $('code').addEventListener('keydown', (e) => e.key === 'Enter' && $('join-btn').click());

  $('leave-btn').addEventListener('click', async () => {
    await request('room:leave');
    leaveToJoin('');
  });
  $('game-leave-btn').addEventListener('click', async () => {
    const res = await request('room:leave');
    if (!res.ok) return showStatus(res.message);
    leaveToJoin('');
  });
  $('game-action-btn').addEventListener('click', async () => {
    const target = $('game-target').value;
    if (!target) return showStatus('Choose a target first.');
    const event = state.game.phase === 'night'
      ? state.game.role === 'doctor' ? 'game:protect'
        : state.game.role === 'sheriff' ? 'game:investigate' : 'game:kill'
      : 'game:vote';
    const res = await request(event, { targetId: target === '__no_lynch__' ? null : target });
    showStatus(res.ok ? '' : res.message);
    if (res.ok) gameFeedback(event === 'game:vote' ? 'Vote recorded.' : 'Action recorded.');
  });
  $('game-chat-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('game-chat-input');
    const res = await request('game:chat', { text: input.value });
    if (!res.ok) return showStatus(res.message);
    input.value = '';
    showStatus('');
    gameFeedback('Message sent.');
  });
  $('ready-btn').addEventListener('click', async () => {
    const me = state.players.find((p) => p.id === state.you);
    const res = await request('player:ready', { ready: !me.ready });
    if (!res.ok) showStatus(res.message);
  });
  $('start-btn').addEventListener('click', async () => {
    const res = await request('host:start');
    if (!res.ok) showStatus(res.message);
  });
  $('back-btn').addEventListener('click', async () => {
    const res = await request('host:returnToLobby');
    if (!res.ok) showStatus(res.message);
  });
  $('max-players').addEventListener('change', async (e) => {
    const res = await request('host:settings', { maxPlayers: Number(e.target.value) });
    if (!res.ok) {
      e.target.value = String(state.maxPlayers);
      showStatus(res.message);
    }
  });
  async function saveSettings(successMessage = 'Match rules saved.') {
    const roles = {};
    for (const role of ROLES) {
      const enabled = $(`role-${role.id}-enabled`);
      if (role.toggleOnly) {
        roles[role.id] = { enabled: enabled.checked };
        continue;
      }
      const min = $(`role-${role.id}-min`);
      const max = $(`role-${role.id}-max`);
      const chance = $(`role-${role.id}-chance`);
      if (!min.value || !min.validity.valid || !max.value || !max.validity.valid ||
        !chance.value || !chance.validity.valid || Number(min.value) > Number(max.value)) {
        showStatus(`Enter valid minimum, maximum, and chance values for ${role.name}.`);
        return;
      }
      roles[role.id] = {
        enabled: enabled.checked,
        min: Number(min.value),
        max: Number(max.value),
        chance: Number(chance.value),
      };
    }
    const alignments = {};
    for (const alignment of ALIGNMENTS) {
      const min = $(`alignment-${alignment.id}-min`);
      const max = $(`alignment-${alignment.id}-max`);
      if (!min.value || !min.validity.valid || !max.value || !max.validity.valid ||
        Number(min.value) > Number(max.value)) {
        showStatus(`Enter valid minimum and maximum values for ${alignment.name}.`);
        return;
      }
      alignments[alignment.id] = { min: Number(min.value), max: Number(max.value) };
    }
    const limits = {};
    for (const [id, key] of [['crier-limit', 'crierMessageLimit'], ['vigilante-ammo', 'vigilanteAmmo']]) {
      const input = $(id);
      if (input.value && (!input.validity.valid || !Number.isSafeInteger(Number(input.value)))) {
        showStatus(`Enter a non-negative whole number or leave ${input.previousElementSibling.textContent} unlimited.`);
        return;
      }
      limits[key] = input.value === '' ? null : Number(input.value);
    }
    const res = await request('host:gameSettings', {
      roles,
      alignments,
      ...limits,
      dayLength: Number($('day-length').value),
      nightLength: Number($('night-length').value),
      discussionLength: Number($('discussion-length').value),
      lynchMode: $('lynch-mode').value,
      roleReveal: $('role-reveal').value,
      noLynch: $('no-lynch').checked,
      anonymousVotes: $('anonymous-votes').checked,
      lastWords: $('last-words').checked,
    });
    showStatus(res.ok ? successMessage : res.message, res.ok ? 'info' : 'error');
  }

  async function useSuggestedSetup() {
    const playerCount = state.players.length;
    if (playerCount < state.minPlayers) {
      showStatus(`At least ${state.minPlayers} players must join first.`);
      return;
    }

    const mafiaCount = Math.min(8, Math.max(2, Math.round(playerCount / 4)));
    const townCount = playerCount - mafiaCount;
    const roleSettings = Object.fromEntries(ROLES.map((role) => [role.id, {
      enabled: false,
      min: 0,
      max: 0,
      chance: 100,
    }]));
    for (const role of ROLES) {
      if (!['town', 'mafia'].includes(role.alignment) || role.toggleOnly) continue;
      const guaranteed = ['godfather', 'mafioso', 'detective', 'doctor'].includes(role.id);
      roleSettings[role.id] = { enabled: true, min: guaranteed ? 1 : 0, max: 1, chance: 50 };
    }

    const alignmentSettings = Object.fromEntries(ALIGNMENTS.map(({ id }) =>
      [id, { min: 0, max: 0 }]));
    alignmentSettings.town = { min: townCount, max: townCount };
    alignmentSettings.mafia = { min: mafiaCount, max: mafiaCount };

    for (const alignment of ALIGNMENTS) {
      $(`alignment-${alignment.id}-min`).value = String(alignmentSettings[alignment.id].min);
      $(`alignment-${alignment.id}-max`).value = String(alignmentSettings[alignment.id].max);
    }
    for (const role of ROLES) {
      const settings = roleSettings[role.id];
      $(`role-${role.id}-enabled`).checked = settings.enabled;
      if (role.toggleOnly) continue;
      $(`role-${role.id}-min`).value = String(settings.min);
      $(`role-${role.id}-max`).value = String(settings.max);
      $(`role-${role.id}-chance`).value = String(settings.chance);
    }
    updateRoleBudget();
    await saveSettings(`Suggested setup saved for ${playerCount} players.`);
  }

  $('save-settings-btn').addEventListener('click', () => saveSettings());
  $('suggested-setup-btn').addEventListener('click', useSuggestedSetup);
  $('copy-code').addEventListener('click', async () => {
    const link = `${location.origin}${location.pathname}?room=${state.code}`;
    try {
      await navigator.clipboard.writeText(link);
      showStatus('Invite link copied.', 'info');
    } catch {
      showStatus(link, 'info');
    }
  });

  const params = new URLSearchParams(location.search);
  if (params.get('room')) $('code').value = params.get('room').toUpperCase().slice(0, 4);
  buildAlignmentControls();
  buildRoleControls();
})();
