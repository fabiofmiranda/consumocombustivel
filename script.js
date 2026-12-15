/* ConsumoCombustível — por Fabio Miranda
   Calculadora de consumo (km/L), gasolina ou etanol, custo total de viagem
   (combustível + pedágios), comparação carro x ônibus x avião, planejador
   de paradas, histórico com gráfico, abastecimentos por odômetro, veículos
   salvos e estatísticas. PWA: funciona offline depois da primeira visita.
   Dados em localStorage: "trips" (formato das versões anteriores),
   "refuels" e "vehicles". */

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

/** Custo de viagem: litros, combustível, pedágios (total já somado), total e por pessoa. */
function calcTripCost(distanceKm, kmPerLiter, pricePerLiter, people = 1, tollsTotal = 0) {
  const liters = distanceKm / kmPerLiter;
  const fuelCost = liters * pricePerLiter;
  const tolls = Math.max(0, tollsTotal || 0);
  const cost = fuelCost + tolls;
  return {
    liters, fuelCost, tolls, cost,
    costPerKm: cost / distanceKm,
    fuelCostPerKm: pricePerLiter / kmPerLiter,
    costPerPerson: cost / Math.max(1, people),
  };
}

/**
 * Planejador de paradas com reserva de segurança de 10% do tanque.
 * autonomyKm: quanto roda com o tanque cheio até encostar na reserva.
 * firstLegKm: quanto roda com o nível atual até a reserva.
 * stops: paradas necessárias; legsKm: trechos sugeridos (distribuídos);
 * stopMarksKm: em que km parar; litersPerStop: consumo aproximado de cada
 * trecho seguinte (encha o tanque em cada parada e sobra margem).
 */
function planStops(distanceKm, kmPerLiter, tankLiters, initialLevelPct = 100, pricePerLiter = 0) {
  if (!(distanceKm > 0) || !(kmPerLiter > 0) || !(tankLiters > 0)) return null;
  const reserveLiters = tankLiters * 0.1;
  const usableLiters = tankLiters - reserveLiters;
  const autonomyKm = usableLiters * kmPerLiter;
  const initialLiters = tankLiters * Math.min(100, Math.max(0, initialLevelPct)) / 100;
  const firstLegKm = Math.max(0, initialLiters - reserveLiters) * kmPerLiter;
  const totalLiters = distanceKm / kmPerLiter;

  let stops = 0;
  if (distanceKm > firstLegKm) stops = Math.ceil((distanceKm - firstLegKm) / autonomyKm);

  // Trechos: o primeiro respeita o nível atual; o resto é distribuído por igual.
  const legsKm = [];
  if (stops === 0) {
    legsKm.push(distanceKm);
  } else {
    const evenLeg = distanceKm / (stops + 1);
    const firstLeg = Math.min(firstLegKm, evenLeg);
    legsKm.push(firstLeg);
    const restLeg = (distanceKm - firstLeg) / stops;
    for (let i = 0; i < stops; i++) legsKm.push(restLeg);
  }
  const stopMarksKm = [];
  let acc = 0;
  for (let i = 0; i < stops; i++) { acc += legsKm[i]; stopMarksKm.push(acc); }

  return {
    reserveLiters, usableLiters, autonomyKm, firstLegKm, stops, legsKm, stopMarksKm,
    intervalKm: stops ? Math.max(...legsKm.slice(1), legsKm[0]) : distanceKm,
    litersPerStop: legsKm.slice(1).map((km) => km / kmPerLiter),
    totalLiters,
    totalCost: pricePerLiter > 0 ? totalLiters * pricePerLiter : null,
  };
}

/** Carro (total) x ônibus x avião (passagem por pessoa x pessoas). */
function compareTransport(carTotal, busPerPerson = 0, planePerPerson = 0, people = 1) {
  const n = Math.max(1, people);
  const options = [{ mode: 'carro', label: '🚗 Carro', total: carTotal }];
  if (busPerPerson > 0) options.push({ mode: 'onibus', label: '🚌 Ônibus', total: busPerPerson * n });
  if (planePerPerson > 0) options.push({ mode: 'aviao', label: '✈️ Avião', total: planePerPerson * n });
  const cheapest = options.reduce((a, b) => (b.total < a.total ? b : a));
  return {
    options: options.map((o) => ({ ...o, diffFromCheapest: o.total - cheapest.total, isCheapest: o === cheapest })),
    cheapest,
    people: n,
  };
}

/**
 * Consumo real entre abastecimentos: entre dois registros de tanque cheio,
 * km rodados ÷ litros colocados depois do primeiro tanque cheio até o
 * segundo (incluindo abastecimentos parciais no meio).
 * Retorna Map id do registro -> { km, liters, kmPerLiter, fromId }.
 */
function refuelConsumption(refuels) {
  const sorted = [...refuels].sort((a, b) => a.odometer - b.odometer);
  const result = new Map();
  let lastFull = null, litersSinceFull = 0;
  for (const r of sorted) {
    if (lastFull) litersSinceFull += r.liters;
    if (r.fullTank) {
      if (lastFull && r.odometer > lastFull.odometer && litersSinceFull > 0) {
        const km = r.odometer - lastFull.odometer;
        result.set(r.id, { km, liters: litersSinceFull, kmPerLiter: km / litersSinceFull, fromId: lastFull.id });
      }
      lastFull = r;
      litersSinceFull = 0;
    }
  }
  return result;
}

/* Exporta as funções puras para teste em Node, sem afetar o navegador. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calcConsumption, efficiencyRating, compareFuels, calcTripCost, planStops, compareTransport, refuelConsumption, toKm, toLiters };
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

    /* ----- Compartilhar no WhatsApp ----- */
    function whatsappButton(text) {
      return `<a class="btn whatsapp full" target="_blank" rel="noopener noreferrer"
        href="https://wa.me/?text=${encodeURIComponent(text)}">💬 Compartilhar no WhatsApp</a>`;
    }

    /* ----- Custo de viagem (combustível + pedágios, carro x ônibus x avião) ----- */
    $('tripForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const dist = num('tripDistance'), cons = num('tripConsumption'), price = num('tripPrice');
      const tollsOneWay = num('tripTolls') || 0;
      const bus = num('busPrice') || 0, plane = num('planePrice') || 0;
      const people = Math.max(1, parseInt($('tripPeople').value, 10) || 1);
      if (!(dist > 0)) return showError('tripError', 'Informe a distância da viagem.');
      if (!(cons > 0)) return showError('tripError', 'Informe o consumo médio do carro (km/L).');
      if (!(price > 0)) return showError('tripError', 'Informe o preço do litro.');
      if (tollsOneWay < 0 || bus < 0 || plane < 0) return showError('tripError', 'Pedágios e passagens não podem ser negativos.');
      showError('tripError', '');

      const round = $('roundTrip').checked;
      const totalKm = round ? dist * 2 : dist;
      const tolls = round ? tollsOneWay * 2 : tollsOneWay;
      const r = calcTripCost(totalKm, cons, price, people, tolls);

      let html = `<div class="result-hero">
          <span class="result-label">Custo total ${round ? 'ida e volta' : 'da viagem'} (${fmtNum(totalKm, 0)} km)</span>
          <span class="result-big">${fmtBRL(r.cost)}</span>
        </div>
        <div class="result-grid">
          <div class="result-item"><span>⛽ Combustível (${fmtNum(r.liters, 1)} L)</span><strong>${fmtBRL(r.fuelCost)}</strong></div>
          ${tolls > 0 ? `<div class="result-item"><span>🛣️ Pedágios${round ? ' (ida e volta)' : ''}</span><strong>${fmtBRL(tolls)}</strong></div>` : ''}
          <div class="result-item"><span>Custo por km</span><strong>${fmtBRL(r.costPerKm)}</strong></div>
          ${people > 1 ? `<div class="result-item"><span>Por pessoa (${people})</span><strong>${fmtBRL(r.costPerPerson)}</strong></div>` : ''}
          <div class="result-item"><span>Tanques de 40 L</span><strong>${fmtNum(r.liters / 40, 1)}</strong></div>
        </div>`;

      let compareText = '';
      if (bus > 0 || plane > 0) {
        const cmp = compareTransport(r.cost, bus, plane, people);
        html += `<h3 class="compare-title">Carro, ônibus ou avião? <span class="optional">(total para ${people} ${people > 1 ? 'pessoas' : 'pessoa'})</span></h3>
          <div class="compare-list">` + cmp.options.map((o) => `
            <div class="compare-row${o.isCheapest ? ' winner' : ''}">
              <span>${o.label}${o.isCheapest ? ' 🏆' : ''}</span>
              <strong>${fmtBRL(o.total)}</strong>
              <small>${o.isCheapest ? 'mais barato' : '+' + fmtBRL(o.diffFromCheapest)}</small>
            </div>`).join('') + `</div>
          <p class="hint">Passagens são por pessoa; o carro é o custo total (combustível${tolls > 0 ? ' + pedágios' : ''}) dividido entre todos. Não inclui hospedagem, alimentação nem desgaste do carro.</p>`;
        compareText = '\n' + cmp.options.map((o) => `${o.label}: ${fmtBRL(o.total)}`).join(' · ');
      }

      const share = `🗺️ Custo da viagem (${fmtNum(totalKm, 0)} km${round ? ', ida e volta' : ''})\n` +
        `⛽ Combustível: ${fmtNum(r.liters, 1)} L = ${fmtBRL(r.fuelCost)}` +
        (tolls > 0 ? `\n🛣️ Pedágios: ${fmtBRL(tolls)}` : '') +
        `\n💰 Total: ${fmtBRL(r.cost)}` +
        (people > 1 ? ` (${fmtBRL(r.costPerPerson)} por pessoa, ${people} pessoas)` : '') +
        compareText + `\nCalculado no ConsumoCombustível`;
      html += whatsappButton(share);

      const box = $('tripResult');
      box.innerHTML = html;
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

    /* ----- Planejador de paradas ----- */
    $('stopsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const dist = num('stopsDistance'), cons = num('stopsConsumption');
      const tank = num('tankSize'), level = num('stopsLevel') || 0;
      const price = num('stopsPrice') || 0;
      if (!(dist > 0)) return showError('stopsError', 'Informe a distância total da viagem.');
      if (!(cons > 0)) return showError('stopsError', 'Informe o consumo médio do carro (km/L).');
      if (!(tank > 0)) return showError('stopsError', 'Informe a capacidade do tanque (litros).');
      if (!(level >= 0 && level <= 100)) return showError('stopsError', 'O nível do tanque vai de 0 a 100%.');
      if (price < 0) return showError('stopsError', 'O preço do litro não pode ser negativo.');
      showError('stopsError', '');

      const r = planStops(dist, cons, tank, level, price);
      const stopsText = r.stops === 0 ? 'Nenhuma parada! 🎉'
        : r.stops === 1 ? '1 parada' : `${r.stops} paradas`;
      let html = `<div class="result-hero">
          <span class="result-label">Você vai precisar de</span>
          <span class="result-big">${stopsText}</span>
          <span class="badge good">reserva de segurança de ${fmtNum(r.reserveLiters, 1)} L já contada</span>
        </div>
        <div class="result-grid">
          <div class="result-item"><span>Autonomia útil (tanque cheio)</span><strong>${fmtNum(r.autonomyKm, 0)} km</strong></div>
          <div class="result-item"><span>Com o nível atual você roda</span><strong>${fmtNum(r.firstLegKm, 0)} km</strong></div>
          ${r.stops ? `<div class="result-item"><span>Parar a cada</span><strong>~${fmtNum(r.intervalKm, 0)} km</strong></div>` : ''}
          <div class="result-item"><span>Combustível total da viagem</span><strong>${fmtNum(r.totalLiters, 1)} L</strong></div>
          ${r.totalCost !== null ? `<div class="result-item"><span>Custo estimado</span><strong>${fmtBRL(r.totalCost)}</strong></div>` : ''}
        </div>`;
      if (r.stops) {
        html += `<ol class="stops-list">` + r.stopMarksKm.map((mark, i) => `
          <li><strong>Parada ${i + 1}</strong> por volta do <strong>km ${fmtNum(mark, 0)}</strong>
            <span>— encha o tanque (o trecho seguinte consome ~${fmtNum(r.litersPerStop[i], 1)} L)</span></li>`).join('') +
          `</ol><p class="hint">Marcas aproximadas: ajuste para postos reais da rota, sem deixar passar muito do km indicado.</p>`;
      } else {
        html += `<p class="hint">Seu tanque atual dá conta dos ${fmtNum(dist, 0)} km sem encostar na reserva. Boa viagem! 🚗</p>`;
      }
      const share = `🛑 Plano de paradas (${fmtNum(dist, 0)} km)\n` +
        `Autonomia útil: ${fmtNum(r.autonomyKm, 0)} km · Paradas: ${r.stops}` +
        (r.stops ? ` (por volta dos km ${r.stopMarksKm.map((m) => fmtNum(m, 0)).join(', ')})` : '') +
        `\n⛽ Combustível total: ${fmtNum(r.totalLiters, 1)} L` +
        (r.totalCost !== null ? ` ≈ ${fmtBRL(r.totalCost)}` : '') +
        `\nCalculado no ConsumoCombustível`;
      html += whatsappButton(share);
      const box = $('stopsResult');
      box.innerHTML = html;
      box.classList.remove('hidden');
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    /* ----- Veículos salvos ----- */
    const vehicles = {
      list: [],
      load() { try { this.list = JSON.parse(localStorage.getItem('vehicles') || '[]'); } catch { this.list = []; } },
      save() { localStorage.setItem('vehicles', JSON.stringify(this.list)); renderVehicles(); },
    };
    vehicles.load();

    function renderVehicles() {
      document.querySelectorAll('.vehicle-picker').forEach((picker) =>
        picker.classList.toggle('hidden', !vehicles.list.length));
      document.querySelectorAll('.vehicle-select').forEach((sel) => {
        const current = sel.value;
        sel.innerHTML = '<option value="">— escolher veículo —</option>' + vehicles.list.map((v) =>
          `<option value="${v.id}">${escapeHtml(v.name)} (${fmtNum(v.kmPerLiter, 1)} km/L)</option>`).join('');
        sel.value = current;
      });
      document.querySelectorAll('.vehicle-list').forEach((ul) => {
        ul.innerHTML = vehicles.list.length
          ? vehicles.list.map((v) => `<li><span>🚗 ${escapeHtml(v.name)} — ${fmtNum(v.kmPerLiter, 1)} km/L</span>
              <button type="button" class="icon-btn" data-remove-vehicle="${v.id}" title="Remover veículo" aria-label="Remover ${escapeHtml(v.name)}">🗑️</button></li>`).join('')
          : '<li class="muted-item">Nenhum veículo salvo ainda.</li>';
      });
    }
    document.querySelectorAll('.vehicle-select').forEach((sel) =>
      sel.addEventListener('change', () => {
        const v = vehicles.list.find((x) => x.id === sel.value);
        if (v) $(sel.dataset.target).value = String(v.kmPerLiter).replace('.', ',');
      }));
    document.querySelectorAll('.vehicle-form').forEach((form) =>
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.querySelector('.vehicle-name').value.trim();
        const cons = parseFloat(form.querySelector('.vehicle-consumption').value.replace(',', '.'));
        const err = form.querySelector('.vehicle-error');
        const fail = (msg) => { err.textContent = msg; err.classList.remove('hidden'); };
        if (!name) return fail('Dê um nome ao veículo (ex.: Onix 1.0).');
        if (!(cons > 0)) return fail('Informe o consumo médio em km/L.');
        err.classList.add('hidden');
        vehicles.list.push({ id: Date.now().toString(), name, kmPerLiter: cons });
        vehicles.save();
        form.reset();
      }));
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-vehicle]');
      if (btn && confirm('Remover este veículo salvo?')) {
        vehicles.list = vehicles.list.filter((v) => v.id !== btn.dataset.removeVehicle);
        vehicles.save();
      }
    });
    renderVehicles();

    /* ----- Abastecimentos por odômetro ----- */
    const refuels = {
      list: [],
      load() {
        try {
          this.list = JSON.parse(localStorage.getItem('refuels') || '[]')
            .map((r) => ({ ...r, date: new Date(r.date) }));
        } catch { this.list = []; }
      },
      save() { localStorage.setItem('refuels', JSON.stringify(this.list)); renderRefuels(); },
    };
    refuels.load();

    function renderRefuels() {
      const box = $('refuelsList');
      if (!refuels.list.length) {
        box.innerHTML = `<div class="empty"><p>⛽ Nenhum abastecimento registrado.</p>
          <p>Registre o primeiro tanque cheio e, no próximo, o consumo real aparece aqui.</p></div>`;
        return;
      }
      const consumption = refuelConsumption(refuels.list);
      const sorted = [...refuels.list].sort((a, b) => b.odometer - a.odometer);
      box.innerHTML = sorted.map((r) => {
        const c = consumption.get(r.id);
        return `<article class="trip-card">
          <header>
            <span class="trip-date">${fmtDate(r.date)}</span>
            ${r.fullTank ? '<span class="badge good">tanque cheio</span>' : '<span class="badge">parcial</span>'}
            <button class="icon-btn" data-delete-refuel="${r.id}" title="Excluir abastecimento" aria-label="Excluir abastecimento">🗑️</button>
          </header>
          ${r.vehicleName ? `<p class="trip-vehicle">🚗 ${escapeHtml(r.vehicleName)}</p>` : ''}
          <div class="trip-numbers">
            <div><span>Odômetro</span><strong>${fmtNum(r.odometer, 0)} km</strong></div>
            <div><span>Abasteceu</span><strong>${fmtNum(r.liters, 1)} L</strong></div>
            ${r.price ? `<div><span>Pagou</span><strong>${fmtBRL(r.liters * r.price)}</strong></div>` : ''}
            ${c ? `<div><span>Consumo real</span><strong>${fmtNum(c.kmPerLiter, 1)} km/L</strong></div>` : ''}
          </div>
          ${c ? `<p class="trip-notes">${fmtNum(c.km, 0)} km rodados com ${fmtNum(c.liters, 1)} L desde o último tanque cheio.</p>
            <button class="btn small" data-save-refuel="${r.id}" ${r.savedTripId ? 'disabled' : ''}>
              ${r.savedTripId ? '✓ Salvo no histórico' : 'Salvar consumo no histórico'}</button>` : ''}
        </article>`;
      }).join('');
      box.querySelectorAll('[data-delete-refuel]').forEach((btn) =>
        btn.addEventListener('click', () => {
          if (confirm('Excluir este abastecimento?')) {
            refuels.list = refuels.list.filter((r) => r.id !== btn.dataset.deleteRefuel);
            refuels.save();
          }
        }));
      box.querySelectorAll('[data-save-refuel]').forEach((btn) =>
        btn.addEventListener('click', () => {
          const r = refuels.list.find((x) => x.id === btn.dataset.saveRefuel);
          const c = refuelConsumption(refuels.list).get(r.id);
          if (!r || !c || r.savedTripId) return;
          const tripId = Date.now().toString();
          store.add({
            id: tripId, date: r.date, distance: c.km, fuel: c.liters,
            distanceUnit: 'km', fuelUnit: 'liters',
            fuelPrice: r.price || undefined,
            vehicleName: r.vehicleName || undefined,
            notes: 'Consumo medido por odômetro (tanque a tanque).',
          });
          r.savedTripId = tripId;
          refuels.save();
        }));
    }

    $('refuelForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const odometer = num('refuelOdometer'), liters = num('refuelLiters');
      const price = num('refuelPrice') || 0;
      if (!(odometer > 0)) return showError('refuelError', 'Informe o odômetro atual (km).');
      if (!(liters > 0)) return showError('refuelError', 'Informe quantos litros abasteceu.');
      if (price < 0) return showError('refuelError', 'O preço do litro não pode ser negativo.');
      const maxOdo = Math.max(0, ...refuels.list.map((r) => r.odometer));
      if (odometer < maxOdo) return showError('refuelError',
        `Esse odômetro (${fmtNum(odometer, 0)} km) é menor que o último registrado (${fmtNum(maxOdo, 0)} km). Confira o número.`);
      showError('refuelError', '');
      refuels.list.push({
        id: Date.now().toString(), date: new Date(), odometer, liters,
        price: price || undefined,
        fullTank: $('refuelFull').checked,
        vehicleName: $('refuelVehicle').value.trim() || undefined,
      });
      refuels.save();
      $('refuelLiters').value = '';
      $('refuelOdometer').value = '';
      $('refuelsList').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    renderRefuels();

    /* ----- PWA: service worker + botão instalar ----- */
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () =>
        navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
    let installPrompt = null;
    const installBtn = $('installBtn');
    const alreadyInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      installPrompt = e;
      if (!alreadyInstalled) installBtn.classList.remove('hidden');
    });
    installBtn.addEventListener('click', async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => {});
      installPrompt = null;
      installBtn.classList.add('hidden');
    });
    window.addEventListener('appinstalled', () => installBtn.classList.add('hidden'));

    renderHistory();
    renderStats();
    $('year').textContent = new Date().getFullYear();
  });
}
