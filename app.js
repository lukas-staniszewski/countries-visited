// State
let map;
let selectedCountries = new Set();
let markers = {};
let geoJsonLayer;
let countryLayers = {};

// LocalStorage key
const STORAGE_KEY = 'selectedCountries';

// Load saved selections from localStorage
function loadSavedSelections() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const codes = JSON.parse(saved);
            codes.forEach(code => selectedCountries.add(code));
            console.log('Loaded saved selections:', codes.length);
        }
    } catch (err) {
        console.error('Failed to load saved selections:', err);
    }
}

// Save selections to localStorage
function saveSelections() {
    try {
        const codes = Array.from(selectedCountries);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(codes));
    } catch (err) {
        console.error('Failed to save selections:', err);
    }
}

// DOM Elements
const searchInput = document.getElementById('search-input');
const countryListEl = document.getElementById('country-list');
const selectedCountEl = document.getElementById('selected-count');
const percentageEl = document.getElementById('percentage');
const selectAllBtn = document.getElementById('select-all');
const clearAllBtn = document.getElementById('clear-all');
const resetViewBtn = document.getElementById('reset-view');
const zoomSelectedBtn = document.getElementById('zoom-selected');

// Map styles
const defaultStyle = {
    fillColor: '#243352',
    fillOpacity: 0.3,
    color: '#3d5a8a',
    weight: 1
};

const selectedStyle = {
    fillColor: '#3b82f6',  // Blue color
    fillOpacity: 0.7,
    color: '#60a5fa',
    weight: 2
};

// Initialize
function init() {
    loadSavedSelections();  // Load saved data first
    initMap();
    renderTable(COUNTRIES);
    loadGeoJson();
    setupEventListeners();
    updateSelectedCount();
    
    // Apply saved selections to map after GeoJSON loads
    setTimeout(() => {
        selectedCountries.forEach(code => {
            updateMapStyle(code);
        });
    }, 2000);
}

// Initialize map
function initMap() {
    map = L.map('map', {
        center: [20, 0],
        zoom: 2,
        minZoom: 2,
        maxZoom: 18
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap © CARTO',
        subdomains: 'abcd'
    }).addTo(map);
}

// Load GeoJSON for country borders
async function loadGeoJson() {
    try {
        // Use Natural Earth data via GitHub - clean boundaries without dateline issues
        const response = await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson');
        
        if (!response.ok) {
            throw new Error('Failed to fetch GeoJSON');
        }
        
        const geoData = await response.json();
        console.log('GeoJSON loaded, features:', geoData.features.length);
        
        geoJsonLayer = L.geoJSON(geoData, {
            style: (feature) => {
                const code = feature.properties.ISO_A3 || feature.properties.ADM0_A3;
                return selectedCountries.has(code) ? selectedStyle : defaultStyle;
            },
            onEachFeature: (feature, layer) => {
                const code = feature.properties.ISO_A3 || feature.properties.ADM0_A3;
                
                if (code && code !== '-99') {
                    countryLayers[code] = layer;
                }
                
                layer.on('click', () => {
                    if (code && code !== '-99') {
                        const country = COUNTRIES.find(c => c.code === code);
                        if (country) {
                            toggleCountry(code);
                        }
                    }
                });
                
                layer.on('mouseover', () => {
                    if (code && code !== '-99' && !selectedCountries.has(code)) {
                        layer.setStyle({ fillOpacity: 0.5, color: '#60a5fa', weight: 2 });
                    }
                });
                
                layer.on('mouseout', () => {
                    if (code && code !== '-99' && !selectedCountries.has(code)) {
                        layer.setStyle(defaultStyle);
                    }
                });
            }
        }).addTo(map);
        
        console.log('Country layers mapped:', Object.keys(countryLayers).length);
        
    } catch (err) {
        console.error('Failed to load GeoJSON:', err);
    }
}

// Render table
function renderTable(countries) {
    countryListEl.innerHTML = countries.map(country => `
        <tr class="${selectedCountries.has(country.code) ? 'selected' : ''}" data-code="${country.code}">
            <td class="col-check">
                <div class="checkbox ${selectedCountries.has(country.code) ? 'checked' : ''}"></div>
            </td>
            <td class="col-flag"><span class="flag">${country.flag}</span></td>
            <td class="col-name">${country.name}</td>
            <td class="col-region">${country.region}</td>
        </tr>
    `).join('');
    
    // Add click handlers
    countryListEl.querySelectorAll('tr').forEach(row => {
        row.addEventListener('click', () => {
            toggleCountry(row.dataset.code);
        });
    });
}

// Toggle country selection
function toggleCountry(code) {
    if (selectedCountries.has(code)) {
        selectedCountries.delete(code);
    } else {
        selectedCountries.add(code);
    }
    
    updateUI(code);
    updateMapStyle(code);
    updateSelectedCount();
    saveSelections();  // Save to localStorage
}

// Update UI for a country
function updateUI(code) {
    const row = countryListEl.querySelector(`tr[data-code="${code}"]`);
    if (row) {
        const checkbox = row.querySelector('.checkbox');
        if (selectedCountries.has(code)) {
            row.classList.add('selected');
            checkbox.classList.add('checked');
        } else {
            row.classList.remove('selected');
            checkbox.classList.remove('checked');
        }
    }
}

// Update map style for a country
function updateMapStyle(code) {
    const layer = countryLayers[code];
    const country = COUNTRIES.find(c => c.code === code);
    
    // Update GeoJSON layer style - this fills the entire country
    if (layer) {
        if (selectedCountries.has(code)) {
            layer.setStyle(selectedStyle);
            layer.bringToFront();
        } else {
            layer.setStyle(defaultStyle);
        }
    }
    
    // Add/remove flag marker only (no circle)
    if (country) {
        if (selectedCountries.has(code)) {
            if (!markers[code]) {
                markers[code] = L.marker([country.lat, country.lng], {
                    icon: L.divIcon({
                        className: 'country-marker',
                        html: `<div style="font-size: 24px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));">${country.flag}</div>`,
                        iconSize: [30, 30],
                        iconAnchor: [15, 15]
                    })
                }).addTo(map);
            }
        } else {
            if (markers[code]) {
                map.removeLayer(markers[code]);
                delete markers[code];
            }
        }
    }
}

// Update selected count and percentage
function updateSelectedCount() {
    const count = selectedCountries.size;
    const total = COUNTRIES.length;
    const percent = Math.round((count / total) * 100);
    
    selectedCountEl.textContent = count;
    percentageEl.textContent = percent + '%';
}

// Select all visible countries
function selectAll() {
    const visibleRows = countryListEl.querySelectorAll('tr');
    visibleRows.forEach(row => {
        const code = row.dataset.code;
        if (!selectedCountries.has(code)) {
            selectedCountries.add(code);
            updateUI(code);
            updateMapStyle(code);
        }
    });
    updateSelectedCount();
    saveSelections();  // Save to localStorage
}

// Clear all selections
function clearAll() {
    const codes = [...selectedCountries];
    selectedCountries.clear();
    codes.forEach(code => {
        updateUI(code);
        updateMapStyle(code);
    });
    updateSelectedCount();
    saveSelections();  // Save to localStorage
}

// Filter countries by search
function filterCountries(query) {
    const q = query.toLowerCase();
    const filtered = COUNTRIES.filter(c => 
        c.name.toLowerCase().includes(q) || 
        c.region.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
    renderTable(filtered);
}

// Reset map view
function resetView() {
    map.setView([20, 0], 2);
}

// Zoom to selected countries
function zoomToSelected() {
    if (selectedCountries.size === 0) return;
    
    const bounds = [];
    selectedCountries.forEach(code => {
        const country = COUNTRIES.find(c => c.code === code);
        if (country) {
            bounds.push([country.lat, country.lng]);
        }
    });
    
    if (bounds.length > 0) {
        if (bounds.length === 1) {
            map.setView(bounds[0], 5);
        } else {
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }
}

// Event listeners
function setupEventListeners() {
    searchInput.addEventListener('input', (e) => filterCountries(e.target.value));
    selectAllBtn.addEventListener('click', selectAll);
    clearAllBtn.addEventListener('click', clearAll);
    resetViewBtn.addEventListener('click', resetView);
    zoomSelectedBtn.addEventListener('click', zoomToSelected);
}

// Start app
document.addEventListener('DOMContentLoaded', init);
