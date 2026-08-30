const PRIZE_AMOUNT = 600;
const MIN_NUMBER = 1;
const MAX_NUMBER = 100;
const STORAGE_KEY = 'loteria100-simulation-state';

const state = {
  history: [],
  totalBet: 0,
  totalPrizes: 0,
  wins: 0,
  losses: 0,
  currentWinStreak: 0,
  currentLossStreak: 0,
  maxWinStreak: 0,
  maxLossStreak: 0,
  winAttempts: [],
  lastResult: null
};

const elements = {
  form: document.querySelector('#play-form'),
  chosenNumber: document.querySelector('#chosen-number'),
  betAmount: document.querySelector('#bet-amount'),
  drawCard: document.querySelector('#draw-card'),
  drawStatus: document.querySelector('#draw-status'),
  winningNumber: document.querySelector('#winning-number'),
  resultMessage: document.querySelector('#result-message'),
  resultDetails: document.querySelector('#result-details'),
  resultChosen: document.querySelector('#result-chosen'),
  resultBet: document.querySelector('#result-bet'),
  resultPrize: document.querySelector('#result-prize'),
  resultBalance: document.querySelector('#result-balance'),
  celebration: document.querySelector('#celebration'),
  historyBody: document.querySelector('#history-body'),
  historyCount: document.querySelector('#history-count'),
  totalBet: document.querySelector('#total-bet'),
  totalAttempts: document.querySelector('#total-attempts'),
  totalWins: document.querySelector('#total-wins'),
  totalLosses: document.querySelector('#total-losses'),
  totalPrizes: document.querySelector('#total-prizes'),
  netBalance: document.querySelector('#net-balance'),
  statDraws: document.querySelector('#stat-draws'),
  statWins: document.querySelector('#stat-wins'),
  statPercentage: document.querySelector('#stat-percentage'),
  statBet: document.querySelector('#stat-bet'),
  statPrizes: document.querySelector('#stat-prizes'),
  statBalance: document.querySelector('#stat-balance'),
  statLossStreak: document.querySelector('#stat-loss-streak'),
  statWinStreak: document.querySelector('#stat-win-streak'),
  statFirstWin: document.querySelector('#stat-first-win'),
  statAverageGap: document.querySelector('#stat-average-gap'),
  resetButton: document.querySelector('#reset-button')
};

function formatMoney(amount, withSign = false) {
  const sign = amount < 0 ? '-' : withSign && amount > 0 ? '+' : '';
  return `${sign}$${Math.abs(amount).toLocaleString('es-MX')}`;
}

function generateWinningNumber() {
  const range = MAX_NUMBER - MIN_NUMBER + 1;
  const maxUnbiasedValue = Math.floor(0x100000000 / range) * range;
  const randomBuffer = new Uint32Array(1);
  let randomValue;
  do {
    crypto.getRandomValues(randomBuffer);
    randomValue = randomBuffer[0];
  } while (randomValue >= maxUnbiasedValue);
  return MIN_NUMBER + (randomValue % range);
}

function getNetBalance() {
  return state.totalPrizes - state.totalBet;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('No se pudo guardar la simulación.', error);
  }
}

function loadState() {
  const savedState = localStorage.getItem(STORAGE_KEY);
  if (!savedState) return;
  try {
    const parsedState = JSON.parse(savedState);
    if (!parsedState || !Array.isArray(parsedState.history) || !Array.isArray(parsedState.winAttempts)) return;
    Object.assign(state, parsedState);
  } catch (error) {
    console.error('No se pudo recuperar la simulación guardada.', error);
  }
}

function updateMetrics() {
  const attempts = state.history.length;
  const percentage = attempts ? (state.wins / attempts) * 100 : 0;
  const netBalance = getNetBalance();
  const values = {
    totalBet: formatMoney(state.totalBet), totalAttempts: attempts, totalWins: state.wins,
    totalLosses: state.losses, totalPrizes: formatMoney(state.totalPrizes), netBalance: formatMoney(netBalance, true),
    statDraws: attempts, statWins: state.wins, statPercentage: `${percentage.toFixed(2)}%`, statBet: formatMoney(state.totalBet),
    statPrizes: formatMoney(state.totalPrizes), statBalance: formatMoney(netBalance, true), statLossStreak: state.maxLossStreak,
    statWinStreak: state.maxWinStreak, statFirstWin: state.winAttempts[0] || '--', statAverageGap: getAverageGap()
  };
  Object.entries(values).forEach(([key, value]) => { elements[key].textContent = value; });
}

function getAverageGap() {
  if (state.winAttempts.length < 2) return '--';
  const gaps = state.winAttempts.slice(1).map((attempt, index) => attempt - state.winAttempts[index]);
  return `${(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length).toFixed(1)} intentos`;
}

function renderHistory() {
  elements.historyCount.textContent = `${state.history.length} ${state.history.length === 1 ? 'jugada' : 'jugadas'}`;
  if (!state.history.length) {
    elements.historyBody.innerHTML = '<tr class="empty-row"><td colspan="7"><span class="empty-icon">&#8722;</span><span>Aún no hay jugadas</span><small>Tu actividad aparecerá aquí</small></td></tr>';
    return;
  }
  elements.historyBody.innerHTML = state.history.map((entry) => `
    <tr class="${entry.won ? 'win-row' : ''}">
      <td>${entry.attempt}</td><td>${entry.chosen}</td><td>${entry.winner}</td><td>${formatMoney(entry.bet)}</td>
      <td class="${entry.won ? 'win-text' : 'loss-text'}">${entry.won ? '&#127942; GANÓ' : '&#10060; PERDIÓ'}</td>
      <td class="${entry.won ? 'positive' : ''}">${formatMoney(entry.prize)}</td>
      <td class="${entry.balance >= 0 ? 'positive' : 'negative'}">${formatMoney(entry.balance, true)}</td>
    </tr>`).join('');
}

function showResult(entry) {
  elements.drawCard.classList.remove('is-win', 'is-loss');
  elements.drawCard.classList.add(entry.won ? 'is-win' : 'is-loss');
  elements.drawStatus.textContent = entry.won ? '¡Resultado favorable!' : 'Resultado registrado';
  elements.winningNumber.textContent = entry.winner.toString().padStart(2, '0');
  elements.resultMessage.textContent = entry.won ? 'El número elegido coincide con el ganador.' : 'Esta vez no hubo coincidencia. La próxima jugada es independiente.';
  elements.resultChosen.textContent = entry.chosen;
  elements.resultBet.textContent = formatMoney(entry.bet);
  elements.resultPrize.textContent = formatMoney(entry.prize);
  elements.resultBalance.textContent = formatMoney(entry.balance, true);
  elements.resultDetails.hidden = false;
  elements.celebration.setAttribute('aria-hidden', entry.won ? 'false' : 'true');
}

function play(event) {
  event.preventDefault();
  const chosen = Number(elements.chosenNumber.value);
  const bet = Number(elements.betAmount.value);
  if (!Number.isInteger(chosen) || chosen < MIN_NUMBER || chosen > MAX_NUMBER) {
    elements.chosenNumber.setCustomValidity('Elige un número entero del 1 al 100.');
    elements.chosenNumber.reportValidity();
    return;
  }
  elements.chosenNumber.setCustomValidity('');
  if (!Number.isFinite(bet) || bet <= 0) {
    elements.betAmount.setCustomValidity('La apuesta debe ser mayor que cero.');
    elements.betAmount.reportValidity();
    return;
  }
  elements.betAmount.setCustomValidity('');
  const winner = generateWinningNumber();
  const won = chosen === winner;
  const prize = won ? PRIZE_AMOUNT : 0;
  state.totalBet += bet;
  state.totalPrizes += prize;
  won ? registerWin() : registerLoss();
  const entry = { attempt: state.history.length + 1, chosen, winner, bet, won, prize, balance: getNetBalance() };
  state.history.push(entry);
  if (won) state.winAttempts.push(entry.attempt);
  state.lastResult = entry;
  showResult(entry);
  renderHistory();
  updateMetrics();
  saveState();
}

function registerWin() {
  state.wins += 1;
  state.currentWinStreak += 1;
  state.currentLossStreak = 0;
  state.maxWinStreak = Math.max(state.maxWinStreak, state.currentWinStreak);
}

function registerLoss() {
  state.losses += 1;
  state.currentLossStreak += 1;
  state.currentWinStreak = 0;
  state.maxLossStreak = Math.max(state.maxLossStreak, state.currentLossStreak);
}

function resetSimulation() {
  if (!window.confirm('¿Seguro que quieres reiniciar la simulación? Se borrará todo el historial.')) return;
  localStorage.removeItem(STORAGE_KEY);
  state.history = [];
  state.totalBet = 0;
  state.totalPrizes = 0;
  state.wins = 0;
  state.losses = 0;
  state.currentWinStreak = 0;
  state.currentLossStreak = 0;
  state.maxWinStreak = 0;
  state.maxLossStreak = 0;
  state.winAttempts = [];
  state.lastResult = null;
  elements.drawCard.classList.remove('is-win', 'is-loss');
  elements.drawStatus.textContent = 'Esperando jugada';
  elements.winningNumber.textContent = '--';
  elements.resultMessage.textContent = 'Tu siguiente resultado aparecerá aquí';
  elements.resultChosen.textContent = '--';
  elements.resultBet.textContent = '$0';
  elements.resultPrize.textContent = '$0';
  elements.resultBalance.textContent = '$0';
  elements.resultDetails.hidden = true;
  elements.celebration.setAttribute('aria-hidden', 'true');
  elements.form.reset();
  renderHistory();
  updateMetrics();
}

elements.form.addEventListener('submit', play);
elements.resetButton.addEventListener('click', resetSimulation);
loadState();
if (state.lastResult) showResult(state.lastResult);
renderHistory();
updateMetrics();
