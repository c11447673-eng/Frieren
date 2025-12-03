// Sistema de filtros completo
class FiltersManager {
  constructor(app) {
    this.app = app;
    this.activeFilters = {};
  }

  init() {
    this.setupEventListeners();
    this.setupToggle();
  }

  setupToggle() {
    const toggleBtn = document.getElementById('btn-toggle-filters');
    const container = document.querySelector('.search-filter-container');
    const icon = document.getElementById('filter-toggle-icon');

    if (!toggleBtn || !container) return;

    toggleBtn.addEventListener('click', () => {
      const isCollapsed = container.classList.contains('collapsed');
      
      if (isCollapsed) {
        container.classList.remove('collapsed');
        if (icon) icon.textContent = '🔽';
        toggleBtn.classList.add('active-filter-btn');
      } else {
        container.classList.add('collapsed');
        if (icon) icon.textContent = '🔼';
        toggleBtn.classList.remove('active-filter-btn');
      }
    });
  }

  setupEventListeners() {
    // Cambiar modo de filtros
    const btnSimple = document.getElementById('btn-simple-filters');
    const btnAdvanced = document.getElementById('btn-advanced-filters');
    
    if (btnSimple) {
      btnSimple.addEventListener('click', () => this.switchFilterMode('simple'));
    }
    if (btnAdvanced) {
      btnAdvanced.addEventListener('click', () => this.switchFilterMode('advanced'));
    }

    // Limpiar filtros
    const btnClear = document.getElementById('btn-clear-filters');
    if (btnClear) {
      btnClear.addEventListener('click', () => this.clearAllFilters());
    }

    // Filtros simples
    const filterStatus = document.getElementById('filter-status');
    const filterAge = document.getElementById('filter-age');
    const filterInstagram = document.getElementById('filter-instagram');
    const filterExtra = document.getElementById('filter-extra');

    if (filterStatus) filterStatus.addEventListener('change', () => this.applyFilters());
    if (filterAge) filterAge.addEventListener('change', () => this.applyFilters());
    if (filterInstagram) filterInstagram.addEventListener('change', () => this.applyFilters());
    if (filterExtra) filterExtra.addEventListener('change', () => this.applyFilters());

    // Filtros avanzados
    const filterDept = document.getElementById('filter-departamento');
    const filterDist = document.getElementById('filter-distrito');
    const filterOcup = document.getElementById('filter-ocupacion');
    const filterEts = document.getElementById('filter-ets');
    const filterAgeMin = document.getElementById('filter-age-min');
    const filterAgeMax = document.getElementById('filter-age-max');
    const filterSort = document.getElementById('filter-sort');
    const filterPhoto = document.getElementById('filter-photo');

    if (filterDept) filterDept.addEventListener('input', () => this.applyFilters());
    if (filterDist) filterDist.addEventListener('input', () => this.applyFilters());
    if (filterOcup) filterOcup.addEventListener('input', () => this.applyFilters());
    if (filterEts) filterEts.addEventListener('change', () => this.applyFilters());
    if (filterAgeMin) filterAgeMin.addEventListener('input', () => this.applyFilters());
    if (filterAgeMax) filterAgeMax.addEventListener('input', () => this.applyFilters());
    if (filterSort) filterSort.addEventListener('change', () => this.applyFilters());
    if (filterPhoto) filterPhoto.addEventListener('change', () => this.applyFilters());
  }

  switchFilterMode(mode) {
    const simpleBtn = document.getElementById('btn-simple-filters');
    const advancedBtn = document.getElementById('btn-advanced-filters');
    const simplePanel = document.getElementById('simple-filters');
    const advancedPanel = document.getElementById('advanced-filters');

    if (mode === 'simple') {
      if (simpleBtn) simpleBtn.classList.add('active');
      if (advancedBtn) advancedBtn.classList.remove('active');
      if (simplePanel) simplePanel.classList.add('active');
      if (advancedPanel) advancedPanel.classList.remove('active');
    } else {
      if (simpleBtn) simpleBtn.classList.remove('active');
      if (advancedBtn) advancedBtn.classList.add('active');
      if (simplePanel) simplePanel.classList.remove('active');
      if (advancedPanel) advancedPanel.classList.add('active');
    }
  }

  clearAllFilters() {
    // Limpiar búsqueda
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.value = '';
      this.app.handleSearch('');
    }

    // Limpiar filtros simples
    const filterStatus = document.getElementById('filter-status');
    const filterAge = document.getElementById('filter-age');
    const filterInstagram = document.getElementById('filter-instagram');
    const filterExtra = document.getElementById('filter-extra');
    
    if (filterStatus) filterStatus.value = '';
    if (filterAge) filterAge.value = '';
    if (filterInstagram) filterInstagram.value = '';
    if (filterExtra) filterExtra.value = '';

    // Limpiar filtros avanzados
    const filterDept = document.getElementById('filter-departamento');
    const filterDist = document.getElementById('filter-distrito');
    const filterOcup = document.getElementById('filter-ocupacion');
    const filterEts = document.getElementById('filter-ets');
    const filterAgeMin = document.getElementById('filter-age-min');
    const filterAgeMax = document.getElementById('filter-age-max');
    const filterSort = document.getElementById('filter-sort');
    const filterPhoto = document.getElementById('filter-photo');

    if (filterDept) filterDept.value = '';
    if (filterDist) filterDist.value = '';
    if (filterOcup) filterOcup.value = '';
    if (filterEts) filterEts.value = '';
    if (filterAgeMin) filterAgeMin.value = '';
    if (filterAgeMax) filterAgeMax.value = '';
    if (filterSort) filterSort.value = 'recent';
    if (filterPhoto) filterPhoto.value = '';

    this.applyFilters();
  }

  applyFilters() {
    if (!this.app) return;
    
    let filtered = [...this.app.records];

    // Aplicar búsqueda usando el método optimizado
    const searchInput = document.getElementById('search-input');
    if (searchInput && searchInput.value.trim()) {
      filtered = this.app.performFastSearch(searchInput.value);
    }

    // Filtros simples
    const filterStatus = document.getElementById('filter-status');
    if (filterStatus && filterStatus.value) {
      // Implementar lógica de status si es necesario
    }

    const filterAge = document.getElementById('filter-age');
    if (filterAge && filterAge.value) {
      const ageRange = filterAge.value;
      filtered = filtered.filter(record => {
        const age = record.edad || 0;
        if (ageRange === '18-25') return age >= 18 && age <= 25;
        if (ageRange === '26-35') return age >= 26 && age <= 35;
        if (ageRange === '36-45') return age >= 36 && age <= 45;
        if (ageRange === '46+') return age >= 46;
        return true;
      });
    }

    const filterInstagram = document.getElementById('filter-instagram');
    if (filterInstagram && filterInstagram.value) {
      filtered = filtered.filter(record => {
        const has = record.instagram && record.instagram.trim().length > 0;
        return filterInstagram.value === 'yes' ? has : !has;
      });
    }

    const filterExtra = document.getElementById('filter-extra');
    if (filterExtra && filterExtra.value) {
      filtered = filtered.filter(record => {
        const has = record.datosAdicionales && record.datosAdicionales.trim().length > 0;
        return filterExtra.value === 'yes' ? has : !has;
      });
    }

    // Filtros avanzados
    const filterDept = document.getElementById('filter-departamento');
    if (filterDept && filterDept.value.trim()) {
      filtered = filtered.filter(record => 
        record.departamento?.toLowerCase().includes(filterDept.value.toLowerCase())
      );
    }

    const filterDist = document.getElementById('filter-distrito');
    if (filterDist && filterDist.value.trim()) {
      filtered = filtered.filter(record => 
        record.distrito?.toLowerCase().includes(filterDist.value.toLowerCase())
      );
    }

    const filterOcup = document.getElementById('filter-ocupacion');
    if (filterOcup && filterOcup.value.trim()) {
      filtered = filtered.filter(record => 
        (record.ocupacion || '').toLowerCase().includes(filterOcup.value.toLowerCase())
      );
    }

    const filterEts = document.getElementById('filter-ets');
    if (filterEts && filterEts.value) {
      filtered = filtered.filter(record => record.ets === filterEts.value);
    }

    const filterAgeMin = document.getElementById('filter-age-min');
    const filterAgeMax = document.getElementById('filter-age-max');
    if (filterAgeMin && filterAgeMin.value) {
      const min = parseInt(filterAgeMin.value);
      filtered = filtered.filter(record => (record.edad || 0) >= min);
    }
    if (filterAgeMax && filterAgeMax.value) {
      const max = parseInt(filterAgeMax.value);
      filtered = filtered.filter(record => (record.edad || 0) <= max);
    }

    const filterPhoto = document.getElementById('filter-photo');
    if (filterPhoto && filterPhoto.value) {
      filtered = filtered.filter(record => {
        const has = record.foto && record.foto.trim().length > 0;
        return filterPhoto.value === 'yes' ? has : !has;
      });
    }

    // Ordenar
    const filterSort = document.getElementById('filter-sort');
    if (filterSort && filterSort.value) {
      const sort = filterSort.value;
      filtered.sort((a, b) => {
        if (sort === 'recent') return (b.createdAt || 0) - (a.createdAt || 0);
        if (sort === 'oldest') return (a.createdAt || 0) - (b.createdAt || 0);
        if (sort === 'age-asc') return (a.edad || 0) - (b.edad || 0);
        if (sort === 'age-desc') return (b.edad || 0) - (a.edad || 0);
        if (sort === 'name-asc') {
          const nameA = `${a.nombres || ''} ${a.apellidos || ''}`.trim();
          const nameB = `${b.nombres || ''} ${b.apellidos || ''}`.trim();
          return nameA.localeCompare(nameB);
        }
        if (sort === 'name-desc') {
          const nameA = `${a.nombres || ''} ${a.apellidos || ''}`.trim();
          const nameB = `${b.nombres || ''} ${b.apellidos || ''}`.trim();
          return nameB.localeCompare(nameA);
        }
        return 0;
      });
    }

    this.app.filteredRecords = filtered;
    this.app.currentPage = 1;
    this.app.hasRenderedInitial = false; // Reset para lazy loading
    this.app.renderTable();
    this.app.updateResultsCount();
  }
}

