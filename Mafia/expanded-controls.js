(() => {
  const mafiaRoles = new Set(['mafioso', 'godfather', 'consigliere', 'consort', 'framer', 'janitor', 'mobWife', 'recruiter']);
  const labels = {
    protect: 'Protect', investigate: 'Investigate alignment', detect: 'Investigate crimes',
    roleCheck: 'Investigate role', frame: 'Frame', jail: 'Jail', swap: 'Swap',
    guard: 'Guard', shoot: 'Shoot', watch: 'Watch', kill: 'Choose Mafia kill',
    block: 'Block', clean: 'Clean', recruit: 'Recruit for Mafia', ward: 'Protect from conversion',
    murder: 'Kill', douse: 'Douse', convertCult: 'Convert to Cult', convertMason: 'Recruit to Masons',
    hunt: 'Hunt', remember: 'Remember role',
  };

  window.renderExpandedControls = (container, state, send, chatContainer = container) => {
    const game = state.game;
    const roots = chatContainer === container ? [container] : [container, chatContainer];
    const fields = (selector) => roots.flatMap((root) => [...root.querySelectorAll(selector)]);
    const previous = new Map(fields('[data-field]')
      .map((input) => [input.dataset.field, input.value]));
    const active = roots.some((root) => root.contains(document.activeElement)) ? document.activeElement : null;
    const activeField = active?.dataset.field;
    const caret = active?.tagName === 'INPUT' ? active.selectionStart : null;
    container.replaceChildren();
    if (chatContainer !== container) chatContainer.replaceChildren();
    if (!game?.expanded) return;

    function select(field, label, filter, defaultValue = '') {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const input = document.createElement('select');
      input.dataset.field = field;
      input.setAttribute('aria-label', label);
      input.add(new Option('Choose a player', ''));
      for (const player of game.players.filter(filter)) input.add(new Option(player.name, player.id));
      const value = previous.get(field) || defaultValue;
      if ([...input.options].some((option) => option.value === value)) input.value = value;
      wrapper.append(input);
      return { wrapper, input };
    }

    function button(text, event, payload) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'btn';
      control.textContent = text;
      control.addEventListener('click', () => send(event, payload()));
      return control;
    }

    function messageForm(label, event, extra = () => ({})) {
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.dataset.field = event;
      input.maxLength = 300;
      input.value = previous.get(event) || '';
      input.setAttribute('aria-label', label);
      const submit = document.createElement('button');
      submit.className = 'btn';
      submit.textContent = label;
      form.append(input, submit);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (await send(event, { ...extra(), text: input.value })) {
          const current = fields('input[data-field]')
            .find((item) => item.dataset.field === event);
          if (current) current.value = '';
        }
      });
      return form;
    }

    const question = game.mediumQuestion;
    if (game.executionerTarget) {
      const target = game.players.find((player) => player.id === game.executionerTarget);
      const info = document.createElement('p');
      info.textContent = `Your Executioner target: ${target.name}`;
      container.append(info);
    }
    if (game.personalWin) {
      const info = document.createElement('p');
      info.textContent = 'Your individual victory condition was met.';
      container.append(info);
    }
    if (game.canJailChat) {
      const chat = document.createElement('div');
      chat.className = 'private-chat';
      const heading = document.createElement('strong');
      heading.textContent = game.jailed ? 'You are jailed' : 'Jail conversation';
      const messages = document.createElement('ul');
      for (const message of game.jailMessages) {
        const item = document.createElement('li');
        item.textContent = `${message.name}: ${message.text}`;
        messages.append(item);
      }
      chat.append(heading, messages, messageForm('Send jail message', 'jailChat'));
      chatContainer.append(chat);
    }
    if (game.revealedMayorId) {
      const mayor = game.players.find((player) => player.id === game.revealedMayorId);
      const info = document.createElement('p');
      info.textContent = `${mayor.name} revealed as Mayor. Their vote counts as ${game.mayorVoteWeight}.`;
      container.append(info);
    }
    if (game.role === 'mayor' && game.alive && game.phase === 'day' && !game.mayorRevealed) {
      const info = document.createElement('p');
      info.textContent = `Reveal to make your vote count as ${game.mayorVoteWeight}.`;
      container.append(info, button('Reveal as Mayor', 'revealMayor', () => ({})));
    }
    if (question) {
      const chat = document.createElement('div');
      chat.className = 'private-chat';
      const detail = document.createElement('p');
      detail.textContent = `Medium question: ${question.text}${question.answer ? ` / Answer: ${question.answer}` : ' / Awaiting answer'}`;
      chat.append(detail);
      if (game.phase === 'night' && question.targetId === state.you && !question.answer) {
        chat.append(button('Answer yes', 'mediumAnswer', () => ({ answer: 'yes' })),
          button('Answer no', 'mediumAnswer', () => ({ answer: 'no' })));
      }
      chatContainer.append(chat);
    }
    if (game.phase === 'night' && game.alive) {
      const canChoose = (player) => game.nightAction === 'remember' ? !player.alive
        : player.alive && (mafiaRoles.has(game.role) || player.id !== state.you);
      if (game.nightAction) {
        const row = document.createElement('div');
        const first = select('action1', `${labels[game.nightAction]} target`, canChoose, game.nightTargets[0]);
        row.append(first.wrapper);
        let second;
        if (game.nightAction === 'swap' || (game.nightAction === 'kill' && game.mafiaKillCount === 2)) {
          second = select('action2', game.nightAction === 'swap' ? 'Second swap target' : 'Bonus target (optional)',
            canChoose, game.nightTargets[1]);
          row.append(second.wrapper);
        }
        let crime;
        if (game.nightAction === 'frame') {
          crime = document.createElement('select');
          crime.dataset.field = 'crime';
          crime.setAttribute('aria-label', 'False crime');
          for (const value of ['killing', 'kidnapping', 'arson']) crime.add(new Option(value, value));
          crime.value = previous.get('crime') || game.nightCrime || 'killing';
          row.append(crime);
        }
        row.append(button(labels[game.nightAction], 'nightAction', () => ({
          targetId: first.input.value, targetId2: second?.input.value, crime: crime?.value,
        })), button('Clear action', 'nightAction', () => ({ skip: true })));
        if (game.nightAction === 'douse') {
          row.append(button('Ignite doused players', 'nightAction', () => ({ ignite: true })));
        }
        const recorded = document.createElement('p');
        recorded.textContent = game.nightActionMode === 'ignite' ? 'Ignition recorded.'
          : game.nightTargets.length
          ? `Recorded: ${game.nightTargets.map((id) => game.players.find((player) => player.id === id)?.name).join(', ')}`
          : 'No action recorded.';
        row.append(recorded);
        container.append(row);
      }
      if (game.mafiaCanVote) {
        const first = select('mafia1', 'Mafia kill vote', (player) => player.alive, game.mafiaVote[0]);
        const second = game.mafiaKillCount === 2
          ? select('mafia2', 'Bonus kill vote (optional)', (player) => player.alive, game.mafiaVote[1]) : null;
        container.append(first.wrapper);
        if (second) container.append(second.wrapper);
        container.append(button('Submit Mafia vote', 'mafiaVote',
          () => ({ targetId: first.input.value, targetId2: second?.input.value })));
      }
      if (mafiaRoles.has(game.role)) {
        const chat = document.createElement('div');
        chat.className = 'private-chat';
        const heading = document.createElement('strong');
        heading.textContent = 'Anonymous Mafia chat';
        const list = document.createElement('ul');
        for (const text of game.mafiaMessages) {
          const item = document.createElement('li');
          item.textContent = text;
          list.append(item);
        }
        chat.append(heading, list, messageForm('Send Mafia message', 'mafiaChat'));
        chatContainer.append(chat);
      }
      if (game.group) {
        const chat = document.createElement('div');
        chat.className = 'private-chat';
        const heading = document.createElement('strong');
        heading.textContent = `${game.group} members: ${game.groupMembers.map((member) => member.name).join(', ')}`;
        const list = document.createElement('ul');
        for (const message of game.groupMessages) {
          const item = document.createElement('li');
          item.textContent = `${message.name}: ${message.text}`;
          list.append(item);
        }
        const event = game.group === 'masons' ? 'masonChat' : `${game.group}Chat`;
        chat.append(heading, list, messageForm(`Send ${game.group} message`, event));
        chatContainer.append(chat);
      }
      if (game.role === 'crier') {
        const chat = document.createElement('div');
        chat.className = 'private-chat';
        const info = document.createElement('p');
        info.textContent = `Crier messages remaining: ${game.crierRemaining ?? 'Unlimited'}`;
        chat.append(info, messageForm('Publish anonymous message', 'crierChat'));
        chatContainer.append(chat);
      }
      if (game.role === 'vigilante') {
        const info = document.createElement('p');
        info.textContent = `Shots remaining: ${game.vigilanteRemaining ?? 'Unlimited'}`;
        container.append(info);
      }
      if (game.role === 'medium' && !game.mediumUsed) {
        const chat = document.createElement('div');
        chat.className = 'private-chat';
        const target = select('mediumTarget', 'Ask a dead player', (player) => !player.alive);
        chat.append(target.wrapper, messageForm('Ask yes/no question', 'mediumQuestion',
          () => ({ targetId: target.input.value })));
        chatContainer.append(chat);
      }
      const status = document.createElement('p');
      status.textContent = game.nightReady ? 'Ready for night to resolve.' : 'Choose actions or skip, then mark ready.';
      container.append(status, button(game.nightReady ? 'Cancel ready' : 'Ready for day', 'nightReady',
        () => ({ ready: !game.nightReady })));
    }
    if (activeField) {
      const replacement = fields('[data-field]')
        .find((input) => input.dataset.field === activeField);
      if (replacement) {
        replacement.focus();
        if (caret !== null) replacement.setSelectionRange(caret, caret);
      }
    }
  };
})();
