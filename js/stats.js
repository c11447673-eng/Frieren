// Stats Page
class StatsPage {
  constructor() {
    this.apiUrl = window.API_URL || 'http://localhost:3080';
    this.stats = null;
  }

  async init() {
    await this.loadStats();
  }

  async loadStats() {
    const loadingEl = document.getElementById('stats-loading');
    const errorEl = document.getElementById('stats-error');
    const contentEl = document.getElementById('stats-content');

    try {
      loadingEl.style.display = 'block';
      errorEl.style.display = 'none';
      contentEl.style.display = 'none';

      const response = await fetch(`${this.apiUrl}/api/stats`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success && data.stats) {
        this.stats = data.stats;
        loadingEl.style.display = 'none';
        contentEl.style.display = 'block';
        this.renderStats();
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Error loading stats:', error);
      loadingEl.style.display = 'none';
      errorEl.style.display = 'block';
    }
  }

  renderStats() {
    // Render total cards
    document.getElementById('total-records').textContent = this.formatNumber(this.stats.totalRecords);
    document.getElementById('total-countries').textContent = this.stats.totalByCountry.length;

    // Render charts
    this.renderChart('chart-departamentos', this.stats.departamentos, 'name', 'count');
    this.renderChart('chart-distritos', this.stats.distritos, 'name', 'count');
    this.renderChart('chart-ocupaciones', this.stats.ocupaciones, 'name', 'count');
    this.renderChart('chart-edades', this.stats.edades, 'age', 'count', true);
    this.renderCountryChart('chart-paises', this.stats.totalByCountry);
  }

  renderChart(containerId, data, labelKey, valueKey, isAge = false) {
    const container = document.getElementById(containerId);
    if (!container || !data || data.length === 0) {
      container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">No hay datos disponibles</p>';
      return;
    }

    // Ordenar por valor descendente y tomar top 10
    const sortedData = [...data]
      .sort((a, b) => b[valueKey] - a[valueKey])
      .slice(0, 10);

    const maxValue = Math.max(...sortedData.map(d => d[valueKey]));

    let html = '<div class="chart-list">';
    
    sortedData.forEach(item => {
      const label = isAge ? `${item[labelKey]} años` : item[labelKey];
      const value = item[valueKey];
      const percentage = ((value / maxValue) * 100).toFixed(0);
      
      html += `
        <div class="chart-bar">
          <span class="chart-label">${this.escapeHtml(label)}</span>
          <div class="chart-bar-container">
            <div class="chart-bar-fill" style="width: ${percentage}%">
              ${value}
            </div>
          </div>
          <span class="chart-value">${this.formatNumber(value)}</span>
        </div>
      `;
    });
    
    html += '</div>';
    container.innerHTML = html;

    // Animate bars
    setTimeout(() => {
      const bars = container.querySelectorAll('.chart-bar-fill');
      bars.forEach(bar => {
        const width = bar.style.width;
        bar.style.width = '0%';
        setTimeout(() => {
          bar.style.width = width;
        }, 100);
      });
    }, 100);
  }

  renderCountryChart(containerId, data) {
    const container = document.getElementById(containerId);
    if (!container || !data || data.length === 0) {
      container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">No hay datos disponibles</p>';
      return;
    }

    const sortedData = [...data]
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    const maxValue = Math.max(...sortedData.map(d => d.count));

    let html = '<div class="chart-list">';
    
    sortedData.forEach(item => {
      const countryName = this.getCountryName(item.code);
      const value = item.count;
      const percentage = ((value / maxValue) * 100).toFixed(0);
      
      html += `
        <div class="chart-bar">
          <span class="chart-label">${this.escapeHtml(countryName)} (${item.code})</span>
          <div class="chart-bar-container">
            <div class="chart-bar-fill" style="width: ${percentage}%">
              ${value}
            </div>
          </div>
          <span class="chart-value">${this.formatNumber(value)}</span>
        </div>
      `;
    });
    
    html += '</div>';
    container.innerHTML = html;

    // Animate bars
    setTimeout(() => {
      const bars = container.querySelectorAll('.chart-bar-fill');
      bars.forEach(bar => {
        const width = bar.style.width;
        bar.style.width = '0%';
        setTimeout(() => {
          bar.style.width = width;
        }, 100);
      });
    }, 100);
  }

  getCountryName(code) {
    const countries = {
      'PE': 'Perú',
      'AR': 'Argentina',
      'MX': 'México',
      'CO': 'Colombia',
      'CL': 'Chile',
      'ES': 'España',
      'US': 'Estados Unidos',
      'BR': 'Brasil',
      'EC': 'Ecuador',
      'BO': 'Bolivia',
      'PY': 'Paraguay',
      'UY': 'Uruguay',
      'VE': 'Venezuela',
      'PA': 'Panamá',
      'CR': 'Costa Rica',
      'GT': 'Guatemala',
      'HN': 'Honduras',
      'NI': 'Nicaragua',
      'SV': 'El Salvador',
      'DO': 'República Dominicana',
      'CU': 'Cuba',
      'PR': 'Puerto Rico'
    };
    return countries[code] || code;
  }

  formatNumber(num) {
    return new Intl.NumberFormat('es-ES').format(num);
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize stats page when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const statsPage = new StatsPage();
  statsPage.init();
});

