/* ConsumoCombustível — por Fabio Miranda
   Calculadora de consumo (km/L), gasolina ou etanol, custo de viagem,
   histórico com gráfico e estatísticas. Dados em localStorage (chave "trips",
   mesmo formato das versões anteriores). */

'use strict';

/* ---------- Formatação pt-BR ---------- */
const fmtNum = (v, casas = 2) =>
  Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const fmtBRL = (v) =>
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtDate = (d) =>
  new Intl.DateTimeFormat('pt-BR', { year: 'numeric', month: 'short', day: 'numeric' }).format(d);

/* ---------- Conversões e cálculos (funções puras) ---------- */
const MILE_KM = 1.60934;
const GALLON_L = 3.78541;

function toKm(distance, unit) { return unit === 'miles' ? distance * MILE_KM : distance; }
function toLiters(fuel, unit) { return unit === 'gallons' ? fuel * GALLON_L : fuel; }

/** Consumo em km/L e L/100km a partir de distância/combustível nas unidades informadas. */
function calcConsumption(distance, fuel, distanceUnit = 'km', fuelUnit = 'liters') {
  const km = toKm(distance, distanceUnit);
  const liters = toLiters(fuel, fuelUnit);
  if (!(km > 0) || !(liters > 0)) return null;
  return { km, liters, kmPerLiter: km / liters, litersPer100km: (liters / km) * 100 };
}

/** Classificação de eficiência a partir de km/L. */
function efficiencyRating(kmPerLiter) {
  if (kmPerLiter >= 16) return { text: 'Excelente 🌟', cls: 'excellent' };
  if (kmPerLiter >= 12) return { text: 'Bom 👍', cls: 'good' };
  if (kmPerLiter >= 9) return { text: 'Médio 😐', cls: 'average' };
  return { text: 'Alto consumo ⚠️', cls: 'poor' };
}

/**
 * Gasolina ou etanol.
 * Sem consumos reais: regra dos 70% (etanol compensa até 70% do preço da gasolina).
 * Com consumos reais: compara o custo por km de cada um (preço ÷ km/L).
 */
function compareFuels(gasPrice, ethanolPrice, gasKmPerLiter, ethanolKmPerLiter) {
  const ratio = ethanolPrice / gasPrice;
  const precise = gasKmPerLiter > 0 && ethanolKmPerLiter > 0;
  let winner, gasCostKm, ethanolCostKm;
  if (precise) {
    gasCostKm = gasPrice / gasKmPerLiter;
    ethanolCostKm = ethanolPrice / ethanolKmPerLiter;
    winner = ethanolCostKm < gasCostKm ? 'etanol' : 'gasolina';
  } else {
    winner = ratio <= 0.7 ? 'etanol' : 'gasolina';
  }
  return {
    ratio, precise, winner, gasCostKm, ethanolCostKm,
    breakEvenEthanolPrice: gasPrice * 0.7,
    // Economia estimada a cada 1.000 km (só no cálculo preciso)
    savingPer1000Km: precise ? Math.abs(gasCostKm - ethanolCostKm) * 1000 : null,
  };
}

/** Custo de viagem: litros necessários, custo total e por pessoa. */
function calcTripCost(distanceKm, kmPerLiter, pricePerLiter, people = 1) {
  const liters = distanceKm / kmPerLiter;
  const cost = liters * pricePerLiter;
  return { liters, cost, costPerKm: pricePerLiter / kmPerLiter, costPerPerson: cost / Math.max(1, people) };
}

/* Exporta as funções puras para teste em Node, sem afetar o navegador. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calcConsumption, efficiencyRating, compareFuels, calcTripCost, toKm, toLiters };
}

/* ---------- Aplicação (só no navegador) ---------- */
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const $ = (id) => document.getElementById(id);
    const num = (id) => parseFloat(String($(id).value).replace(',', '.'));

    /* Histórico — mesma chave e formato das versões anteriores */
    const store = {
      trips: [],
      load() {
        try {
          this.trips = JSON.parse(localStorage.getItem('trips') || '[]')
            .map((t) => ({ ...t, date: new Date(t.date) }));
        } catch { this.trips = []; }
      },
      save() {
        localStorage.setItem('trips', JSON.stringify(this.trips));
        renderHistory(); renderStats();
      },
      add(trip) { this.trips.push(trip); this.save(); },
      remove(id) { this.trips = this.trips.filter((t) => t.id !== id); this.save(); },
      clear() { this.trips = []; this.save(); },
    };
    store.load();

    /* Abas */
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.tab-content').forEach((c) =>
          c.classList.toggle('active', c.id === tab.dataset.tab));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    function showError(id, msg) {
      const el = $(id);
      el.textContent = msg || '';
      el.classList.toggle('hidden', !msg);
    }

    /* ----- Calculadora de consumo ----- */
    let lastCalc = null;
    $('calculatorForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const distance = num('distance'), fuel = num('fuel');
      const price = num('fuelPrice') || 0;
      if (!(distance > 0)) return showError('calcError', 'Informe a distância percorrida (maior que zero).');
      if (!(fuel > 0)) return showError('calcError', 'Informe quanto combustível foi gasto (maior que zero).');
      if (price < 0) return showError('calcError', 'O preço do litro não pode ser negativo.');
      showError('calcError', '');

      const r = calcConsumption(distance, fuel, $('distanceUnit').value, $('fuelUnit').value);
      lastCalc = { distance, fuel, price, ...r };
      const rating = efficiencyRating(r.kmPerLiter);

      $('kmPerLiter').textContent = fmtNum(r.kmPerLiter, 1);
      $('consumptionResult').textContent = fmtNum(r.litersPer100km) + ' L/100 km';
      $('rangeResult').textContent = fmtNum(r.kmPerLiter * 40, 0) + ' km';
      const badge = $('efficiencyResult');
      badge.textContent = rating.text;
      badge.className = 'badge ' + rating.cls;

      const hasPrice = price > 0;
      $('costPerKmItem').classList.toggle('hidden', !hasPrice);
      $('costResult').classList.toggle('hidden', !hasPrice);
      if (hasPrice) {
        $('costPerKm').textContent = fmtBRL(price / r.kmPerLiter);
        $('tripCost').textContent = fmtBRL(r.liters * price);
      }
      $('savedNote').classList.add('hidden');
      $('result').classList.remove('hidden');
      $('result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    $('calculatorForm').addEventListener('reset', () => {
      $('result').classList.add('hidden');
      showError('calcError', '');
      lastCalc = null;
    });

    $('saveTrip').addEventListener('click', () => {
      if (!lastCalc) return;
      store.add({
        id: Date.now().toString(),
        date: new Date(),
        distance: lastCalc.distance,
        fuel: lastCalc.fuel,
        distanceUnit: $('distanceUnit').value,
        fuelUnit: $('fuelUnit').value,
        fuelPrice: lastCalc.price || undefined,
        vehicleName: $('vehicleName').value.trim() || undefined,
        notes: $('notes').value.trim() || undefined,
      });
      $('savedNote').classList.remove('hidden');
    });

    /* ----- Gasolina ou etanol ----- */
    $('compareForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const gas = num('gasPrice'), eth = num('ethanolPrice');
      const gasCons = num('gasConsumption') || 0, ethCons = num('ethanolConsumption') || 0;
      if (!(gas > 0)) return showError('compareError', 'Informe o preço da gasolina.');
      if (!(eth > 0)) return showError('compareError', 'Informe o preço do etanol.');
      if ((gasCons > 0) !== (ethCons > 0))
        return showError('compareError', 'Para o cálculo preciso, informe o consumo nos dois combustíveis (ou deixe os dois em branco para usar a regra dos 70%).');
      showError('compareError', '');

      const r = compareFuels(gas, eth, gasCons, ethCons);
      const winnerName = r.winner === 'etanol' ? 'Etanol 🌽' : 'Gasolina ⛽';
      let html = `<div class="result-hero">
          <span class="result-label">Compensa abastecer com</span>
          <span class="result-big">${winnerName}</span>
          <span class="badge ${r.winner === 'etanol' ? 'good' : 'average'}">${r.precise ? 'cálculo com seu consumo real' : 'regra dos 70%'}</span>
        </div>
        <div class="result-grid">
          <div class="result-item"><span>Etanol ÷ gasolina</span><strong>${fmtNum(r.ratio * 100, 1)}%</strong></div>
          <div class="result-item"><span>Etanol compensa até</span><strong>${fmtBRL(r.breakEvenEthanolPrice)}/L</strong></div>`;
      if (r.precise) {
        html += `<div class="result-item"><span>Custo/km na gasolina</span><strong>${fmtBRL(r.gasCostKm)}</strong></div>
          <div class="result-item"><span>Custo/km no etanol</span><strong>${fmtBRL(r.ethanolCostKm)}</strong></div>
          <div class="result-item"><span>Economia a cada 1.000 km</span><strong>${fmtBRL(r.savingPer1000Km)}</strong></div>
          <div class="result-item"><span>Economia num tanque de 40 L*</span><strong>${fmtBRL(r.savingPer1000Km * (40 * (r.winner === 'etanol' ? ethCons : gasCons)) / 1000)}</strong></div>`;
      }
      html += `</div>
        <p class="hint">${r.precise
          ? '*Estimativa usando a autonomia do tanque com o combustível vencedor.'
          : 'Quer mais precisão? Informe o consumo do seu carro em cada combustível (dá pra medir na aba Consumo).'}</p>`;
      const box = $('compareResult');
      box.innerHTML = html;
      box.classList.remove('hidden');
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    /* ----- Custo de viagem ----- */
    $('tripForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const dist = num('tripDistance'), cons = num('tripConsumption'), price = num('tripPrice');
      const people = Math.max(1, parseInt($('tripPeople').value, 10) || 1);
      if (!(dist > 0)) return showError('tripError', 'Informe a distância da viagem.');
      if (!(cons > 0)) return showError('tripError', 'Informe o consumo médio do carro (km/L).');
      if (!(price > 0)) return showError('tripError', 'Informe o preço do litro.');
      showError('tripError', '');

      const totalKm = $('roundTrip').checked ? dist * 2 : dist;
      const r = calcTripCost(totalKm, cons, price, people);
      const box = $('tripResult');
      box.innerHTML = `<div class="result-hero">
          <span class="result-label">Custo ${$('roundTrip').checked ? 'ida e volta' : 'da viagem'} (${fmtNum(totalKm, 0)} km)</span>
          <span class="result-big">${fmtBRL(r.cost)}</span>
        </div>
        <div class="result-grid">
          <div class="result-item"><span>Combustível necessário</span><strong>${fmtNum(r.liters, 1)} L</strong></div>
          <div class="result-item"><span>Custo por km</span><strong>${fmtBRL(r.costPerKm)}</strong></div>
          ${people > 1 ? `<div class="result-item"><span>Por pessoa (${people})</span><strong>${fmtBRL(r.costPerPerson)}</strong></div>` : ''}
          <div class="result-item"><span>Tanques de 40 L</span><strong>${fmtNum(r.liters / 40, 1)}</strong></div>
        </div>`;
      box.classList.remove('hidden');
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    /* ----- Histórico ----- */
    const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function tripCalc(t) { return calcConsumption(t.distance, t.fuel, t.distanceUnit, t.fuelUnit); }

    function renderChart() {
      const wrap = $('chartWrap');
      const points = store.trips.map((t) => ({ date: t.date, v: tripCalc(t)?.kmPerLiter })).filter((p) => p.v);
      if (points.length < 2) { wrap.classList.add('hidden'); return; }
      wrap.classList.remove('hidden');
      const W = 640, H = 180, PAD = 28;
      const vals = points.map((p) => p.v);
      const min = Math.min(...vals), max = Math.max(...vals);
      const span = (max - min) || 1;
      const x = (i) => PAD + (i * (W - PAD * 2)) / (points.length - 1);
      const y = (v) => H - PAD - ((v - min) / span) * (H - PAD * 2);
      const line = points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ');
      const dots = points.map((p, i) =>
        `<circle cx="${x(i)}" cy="${y(p.v)}" r="4"><title>${fmtDate(p.date)}: ${fmtNum(p.v, 1)} km/L</title></circle>`).join('');
      $('chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução do consumo">
        <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${dots}
        <text x="${PAD}" y="16" class="chart-label">máx ${fmtNum(max, 1)} km/L</text>
        <text x="${PAD}" y="${H - 6}" class="chart-label">mín ${fmtNum(min, 1)} km/L</text>
      </svg>`;
    }

    function renderHistory() {
      renderChart();
      const list = $('tripsList');
      if (!store.trips.length) {
        list.innerHTML = `<div class="empty"><p>🕘 Nenhuma viagem salva ainda.</p>
          <p>Calcule um consumo na primeira aba e toque em “Salvar no histórico”.</p></div>`;
        return;
      }
      list.innerHTML = [...store.trips].reverse().map((t) => {
        const r = tripCalc(t);
        const rating = r ? efficiencyRating(r.kmPerLiter) : null;
        return `<article class="trip-card">
          <header>
            <span class="trip-date">${fmtDate(t.date)}</span>
            ${rating ? `<span class="badge ${rating.cls}">${rating.text}</span>` : ''}
            <button class="icon-btn" data-delete="${t.id}" title="Excluir viagem" aria-label="Excluir viagem">🗑️</button>
          </header>
          ${t.vehicleName ? `<p class="trip-vehicle">🚗 ${escapeHtml(t.vehicleName)}</p>` : ''}
          <div class="trip-numbers">
            <div><span>Consumo</span><strong>${r ? fmtNum(r.kmPerLiter, 1) + ' km/L' : '–'}</strong></div>
            <div><span>Distância</span><strong>${fmtNum(t.distance, 1)} ${t.distanceUnit === 'miles' ? 'mi' : 'km'}</strong></div>
            <div><span>Combustível</span><strong>${fmtNum(t.fuel, 1)} ${t.fuelUnit === 'gallons' ? 'gal' : 'L'}</strong></div>
            ${t.fuelPrice ? `<div><span>Custo</span><strong>${fmtBRL(toLiters(t.fuel, t.fuelUnit) * t.fuelPrice)}</strong></div>` : ''}
          </div>
          ${t.notes ? `<p class="trip-notes">${escapeHtml(t.notes)}</p>` : ''}
        </article>`;
      }).join('');
      list.querySelectorAll('[data-delete]').forEach((btn) =>
        btn.addEventListener('click', () => {
          if (confirm('Excluir esta viagem do histórico?')) store.remove(btn.dataset.delete);
        }));
    }

    $('clearHistory').addEventListener('click', () => {
      if (store.trips.length && confirm('Limpar todo o histórico de viagens? Isso não tem volta.')) store.clear();
    });

    $('exportCsv').addEventListener('click', () => {
      if (!store.trips.length) { alert('Nenhuma viagem salva para exportar ainda.'); return; }
      const head = 'data;veiculo;distancia_km;combustivel_litros;consumo_km_por_litro;consumo_l_por_100km;preco_litro;custo_total;observacoes';
      const rows = store.trips.map((t) => {
        const r = tripCalc(t);
        const cells = [
          t.date.toISOString().slice(0, 10),
          t.vehicleName || '',
          r ? r.km.toFixed(1).replace('.', ',') : '',
          r ? r.liters.toFixed(2).replace('.', ',') : '',
          r ? r.kmPerLiter.toFixed(2).replace('.', ',') : '',
          r ? r.litersPer100km.toFixed(2).replace('.', ',') : '',
          t.fuelPrice ? t.fuelPrice.toFixed(2).replace('.', ',') : '',
          t.fuelPrice && r ? (r.liters * t.fuelPrice).toFixed(2).replace('.', ',') : '',
          (t.notes || '').replace(/;/g, ','),
        ];
        return cells.join(';');
      });
      const blob = new Blob(['\ufeff' + head + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'consumocombustivel-historico.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });

    /* ----- Estatísticas ----- */
    function renderStats() {
      const has = store.trips.length > 0;
      $('statsEmpty').classList.toggle('hidden', has);
      $('statsGrid').classList.toggle('hidden', !has);
      if (!has) return;

      let totalKm = 0, totalLiters = 0, totalCost = 0, costKm = 0;
      const kmPerLiters = [];
      for (const t of store.trips) {
        const r = tripCalc(t);
        if (!r) continue;
        totalKm += r.km; totalLiters += r.liters; kmPerLiters.push(r.kmPerLiter);
        if (t.fuelPrice) { totalCost += r.liters * t.fuelPrice; costKm += r.km; }
      }
      const avgKmL = totalKm / totalLiters; // média ponderada (total ÷ total)
      $('avgKmPerLiter').textContent = fmtNum(avgKmL, 1) + ' km/L';
      $('avgConsumption').textContent = fmtNum(100 / avgKmL) + ' L/100 km';
      $('bestConsumption').textContent = fmtNum(Math.max(...kmPerLiters), 1) + ' km/L';
      $('worstConsumption').textContent = fmtNum(Math.min(...kmPerLiters), 1) + ' km/L';
      $('totalDistance').textContent = fmtNum(totalKm, 0) + ' km';
      $('totalFuel').textContent = fmtNum(totalLiters, 1) + ' L';
      $('totalTrips').textContent = String(store.trips.length);
      $('totalCost').textContent = totalCost > 0 ? fmtBRL(totalCost) : '—';
      $('avgCostPerKm').textContent = costKm > 0 ? fmtBRL(totalCost / costKm) : '—';
    }

    renderHistory();
    renderStats();
    $('year').textContent = new Date().getFullYear();
  });
}
