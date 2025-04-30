// Tipos e interfaces
const EfficiencyRatings = {
    EXCELLENT: 'excellent',
    GOOD: 'good',
    AVERAGE: 'average',
    POOR: 'poor',
    UNKNOWN: 'unknown'
  };
  
  // Utilitários
  function formatDate(date) {
    return new Intl.DateTimeFormat('pt-BR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(date);
  }
  
  function getEfficiencyText(efficiency) {
    const texts = {
      [EfficiencyRatings.EXCELLENT]: 'Excelente',
      [EfficiencyRatings.GOOD]: 'Bom',
      [EfficiencyRatings.AVERAGE]: 'Médio',
      [EfficiencyRatings.POOR]: 'Ruim',
      [EfficiencyRatings.UNKNOWN]: 'Desconhecido'
    };
    return texts[efficiency] || texts[EfficiencyRatings.UNKNOWN];
  }
  
  function getEfficiencyClass(efficiency) {
    const classes = {
      [EfficiencyRatings.EXCELLENT]: 'text-emerald',
      [EfficiencyRatings.GOOD]: 'text-green',
      [EfficiencyRatings.AVERAGE]: 'text-amber',
      [EfficiencyRatings.POOR]: 'text-red',
      [EfficiencyRatings.UNKNOWN]: 'text-gray'
    };
    return classes[efficiency] || classes[EfficiencyRatings.UNKNOWN];
  }
  
  function convertDistance(value, from, to) {
    if (from === to) return value;
    return from === 'miles' ? value * 1.60934 : value * 0.621371;
  }
  
  function convertFuel(value, from, to) {
    if (from === to) return value;
    return from === 'gallons' ? value * 3.78541 : value * 0.264172;
  }
  
  function calculateConsumption(distance, fuel, distanceUnit, fuelUnit) {
    const distanceInKm = distanceUnit === 'km' ? distance : convertDistance(distance, 'miles', 'km');
    const fuelInLiters = fuelUnit === 'liters' ? fuel : convertFuel(fuel, 'gallons', 'liters');
    return (fuelInLiters / distanceInKm) * 100;
  }
  
  function getEfficiencyRating(consumption, distanceUnit, fuelUnit) {
    if (distanceUnit === 'km' && fuelUnit === 'liters') {
      if (consumption < 5) return EfficiencyRatings.EXCELLENT;
      if (consumption < 7) return EfficiencyRatings.GOOD;
      if (consumption < 10) return EfficiencyRatings.AVERAGE;
      return EfficiencyRatings.POOR;
    }
    
    if (distanceUnit === 'miles' && fuelUnit === 'gallons') {
      if (consumption > 35) return EfficiencyRatings.EXCELLENT;
      if (consumption > 25) return EfficiencyRatings.GOOD;
      if (consumption > 18) return EfficiencyRatings.AVERAGE;
      return EfficiencyRatings.POOR;
    }
    
    return EfficiencyRatings.UNKNOWN;
  }
  
  // Gerenciamento de Estado
  class TripStore {
    constructor() {
      this.trips = JSON.parse(localStorage.getItem('trips') || '[]').map(trip => ({
        ...trip,
        date: new Date(trip.date)
      }));
    }
  
    addTrip(trip) {
      this.trips.push(trip);
      this.save();
    }
  
    deleteTrip(id) {
      this.trips = this.trips.filter(trip => trip.id !== id);
      this.save();
    }
  
    clearAll() {
      this.trips = [];
      this.save();
    }
  
    save() {
      localStorage.setItem('trips', JSON.stringify(this.trips));
      document.dispatchEvent(new CustomEvent('tripsUpdated'));
    }
  }
  
  // Inicialização da aplicação
  document.addEventListener('DOMContentLoaded', () => {
    const store = new TripStore();
    
    // Tabs
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        
        tabs.forEach(t => t.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));
        
        tab.classList.add('active');
        document.getElementById(target).classList.add('active');
      });
    });
    
    // Formulário
    const form = document.getElementById('calculatorForm');
    const result = document.getElementById('result');
    
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const distance = parseFloat(document.getElementById('distance').value);
      const fuel = parseFloat(document.getElementById('fuel').value);
      const distanceUnit = document.getElementById('distanceUnit').value;
      const fuelUnit = document.getElementById('fuelUnit').value;
      const fuelPrice = parseFloat(document.getElementById('fuelPrice').value) || 0;
      
      const consumption = calculateConsumption(distance, fuel, distanceUnit, fuelUnit);
      const efficiency = getEfficiencyRating(consumption, distanceUnit, fuelUnit);
      
      document.getElementById('consumptionResult').textContent = `${consumption.toFixed(2)} L/100km`;
      document.getElementById('efficiencyResult').textContent = getEfficiencyText(efficiency);
      document.getElementById('efficiencyResult').className = getEfficiencyClass(efficiency);
      
      if (fuelPrice > 0) {
        const cost = fuel * fuelPrice;
        document.getElementById('costResult').style.display = 'flex';
        document.getElementById('costResult').querySelector('span:last-child').textContent = 
          `R$ ${cost.toFixed(2)}`;
      } else {
        document.getElementById('costResult').style.display = 'none';
      }
      
      result.classList.remove('hidden');
    });
    
    // Salvar viagem
    document.getElementById('saveTrip').addEventListener('click', () => {
      const trip = {
        id: Date.now().toString(),
        date: new Date(),
        distance: parseFloat(document.getElementById('distance').value),
        fuel: parseFloat(document.getElementById('fuel').value),
        distanceUnit: document.getElementById('distanceUnit').value,
        fuelUnit: document.getElementById('fuelUnit').value,
        fuelPrice: parseFloat(document.getElementById('fuelPrice').value) || undefined,
        vehicleName: document.getElementById('vehicleName').value || undefined,
        notes: document.getElementById('notes').value || undefined
      };
      
      store.addTrip(trip);
      form.reset();
      result.classList.add('hidden');
    });
    
    // Limpar histórico
    document.getElementById('clearHistory').addEventListener('click', () => {
      if (confirm('Tem certeza que deseja limpar todo o histórico?')) {
        store.clearAll();
      }
    });
    
    // Atualizar histórico e estatísticas
    function updateTripsDisplay() {
      const tripsList = document.getElementById('tripsList');
      tripsList.innerHTML = '';
      
      if (store.trips.length === 0) {
        tripsList.innerHTML = `
          <div class="text-center py-10">
            <p class="text-gray-500">Nenhuma viagem salva ainda.</p>
            <p class="text-gray-500 mt-2">Calcule e salve uma viagem para ver seu histórico.</p>
          </div>
        `;
        return;
      }
      
      store.trips.forEach(trip => {
        const consumption = calculateConsumption(trip.distance, trip.fuel, trip.distanceUnit, trip.fuelUnit);
        const efficiency = getEfficiencyRating(consumption, trip.distanceUnit, trip.fuelUnit);
        
        const tripCard = document.createElement('div');
        tripCard.className = 'trip-card';
        tripCard.innerHTML = `
          <div class="flex justify-between items-start mb-2">
            <div class="flex items-center">
              <span class="text-sm text-gray-500">${formatDate(trip.date)}</span>
            </div>
            <button class="delete-trip text-gray-400 hover:text-red-500" data-id="${trip.id}">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </button>
          </div>
          ${trip.vehicleName ? `
            <div class="flex items-center mb-2">
              <span class="text-gray-700">${trip.vehicleName}</span>
            </div>
          ` : ''}
          <div class="grid grid-cols-2 gap-4 mb-2">
            <div>
              <p class="text-xs text-gray-500">Distância</p>
              <p class="font-medium">${trip.distance} ${trip.distanceUnit}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500">Combustível</p>
              <p class="font-medium">${trip.fuel} ${trip.fuelUnit === 'liters' ? 'litros' : 'galões'}</p>
            </div>
          </div>
          <div class="flex items-center mt-3">
            <span class="text-sm text-gray-700">Consumo:</span>
            <span class="ml-auto text-sm font-medium">
              ${consumption.toFixed(2)} L/100km
            </span>
          </div>
          ${trip.fuelPrice ? `
            <div class="flex items-center mt-1">
              <span class="text-sm text-gray-700">Custo:</span>
              <span class="ml-auto text-sm font-medium">
                R$ ${(trip.fuel * trip.fuelPrice).toFixed(2)}
              </span>
            </div>
          ` : ''}
          <div class="mt-3 flex justify-end">
            <span class="text-xs px-2 py-1 rounded-full ${getEfficiencyClass(efficiency)}">
              ${getEfficiencyText(efficiency)}
            </span>
          </div>
          ${trip.notes ? `
            <div class="mt-2 pt-2 border-t border-gray-100">
              <p class="text-xs text-gray-500">Observações:</p>
              <p class="text-sm text-gray-700">${trip.notes}</p>
            </div>
          ` : ''}
        `;
        
        tripsList.appendChild(tripCard);
        
        tripCard.querySelector('.delete-trip').addEventListener('click', (e) => {
          const id = e.currentTarget.dataset.id;
          if (confirm('Tem certeza que deseja excluir esta viagem?')) {
            store.deleteTrip(id);
          }
        });
      });
    }
    
    function updateStatistics() {
      if (store.trips.length === 0) {
        document.getElementById('stats').style.display = 'none';
        return;
      }
      
      document.getElementById('stats').style.display = 'block';
      
      const stats = store.trips.reduce((acc, trip) => {
        const distanceInKm = trip.distanceUnit === 'km' ? 
          trip.distance : 
          
          convertDistance(trip.distance, 'miles', 'km');
        
        const fuelInLiters = trip.fuelUnit === 'liters' ?
          trip.fuel :
          convertFuel(trip.fuel, 'gallons', 'liters');
        
        const consumption = calculateConsumption(trip.distance, trip.fuel, trip.distanceUnit, trip.fuelUnit);
        
        return {
          totalDistance: acc.totalDistance + distanceInKm,
          totalFuel: acc.totalFuel + fuelInLiters,
          consumptions: [...acc.consumptions, consumption],
          totalCost: acc.totalCost + (trip.fuelPrice ? trip.fuel * trip.fuelPrice : 0)
        };
      }, {
        totalDistance: 0,
        totalFuel: 0,
        consumptions: [],
        totalCost: 0
      });
      
      const avgConsumption = stats.consumptions.reduce((a, b) => a + b, 0) / stats.consumptions.length;
      
      document.getElementById('totalDistance').textContent = `${stats.totalDistance.toFixed(1)} km`;
      document.getElementById('totalFuel').textContent = `${stats.totalFuel.toFixed(1)} L`;
      document.getElementById('avgConsumption').textContent = `${avgConsumption.toFixed(2)} L/100km`;
      document.getElementById('bestConsumption').textContent = 
        `${Math.min(...stats.consumptions).toFixed(2)} L/100km`;
      document.getElementById('worstConsumption').textContent = 
        `${Math.max(...stats.consumptions).toFixed(2)} L/100km`;
      
      const totalCostCard = document.getElementById('totalCostCard');
      if (stats.totalCost > 0) {
        totalCostCard.style.display = 'block';
        document.getElementById('totalCost').textContent = `R$ ${stats.totalCost.toFixed(2)}`;
      } else {
        totalCostCard.style.display = 'none';
      }
    }
    
    document.addEventListener('tripsUpdated', () => {
      updateTripsDisplay();
      updateStatistics();
    });
    
    // Inicialização
    updateTripsDisplay();
    updateStatistics();
    document.getElementById('year').textContent = new Date().getFullYear();
  });