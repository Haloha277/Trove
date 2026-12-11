import { createIcon } from '../icons.js';
import { ApiError, fetchJson } from '../api.js';
import { createDropdown } from '../dropdown.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from './shared.js';

const WMO_WEATHER_LABELS = {
  0: 'Cerah',
  1: 'Cerah Berawan',
  2: 'Berawan Sebagian',
  3: 'Mendung',
  45: 'Berkabut',
  48: 'Kabut Tebal',
  51: 'Gerimis Ringan',
  53: 'Gerimis Sedang',
  55: 'Gerimis Lebat',
  56: 'Gerimis Beku',
  57: 'Gerimis Beku Lebat',
  61: 'Hujan Ringan',
  63: 'Hujan Sedang',
  65: 'Hujan Lebat',
  66: 'Hujan Beku',
  67: 'Hujan Beku Lebat',
  71: 'Salju Ringan',
  73: 'Salju Sedang',
  75: 'Salju Lebat',
  77: 'Butiran Salju',
  80: 'Hujan Lokal Ringan',
  81: 'Hujan Lokal Sedang',
  82: 'Hujan Lokal Deras',
  85: 'Hujan Salju Ringan',
  86: 'Hujan Salju Lebat',
  95: 'Badai Petir',
  96: 'Badai Petir & Hujan Es',
  99: 'Badai Petir Ekstrem',
};

function describeWeatherCode(code) {
  if (code === undefined || code === null) return 'Tidak diketahui';
  return WMO_WEATHER_LABELS[Number(code)] || `Kode Cuaca ${code}`;
}

function formatDayName(dateStr) {
  try {
    const d = new Date(`${dateStr}T00:00:00`);
    return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
  } catch {
    return dateStr;
  }
}

/**
 * Handler khusus untuk Tool Info Cuaca (Open-Meteo 2 langkah: Geocoding -> Forecast).
 */
export function renderCuacaTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  // Form Kota inside headerCard
  const form = document.createElement('form');
  form.className = 'flex flex-col gap-3 mt-2';
  form.noValidate = true;

  const label = document.createElement('label');
  label.htmlFor = 'cuaca-city-input';
  label.className = 'text-sm font-bold text-[var(--text-primary)]';
  label.textContent = 'Nama Kota';

  const row = document.createElement('div');
  row.className = 'flex flex-col sm:flex-row gap-2.5';

  const inputBox = document.createElement('div');
  inputBox.className =
    'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

  const input = document.createElement('input');
  input.id = 'cuaca-city-input';
  input.type = 'text';
  input.placeholder = 'Ketik nama kota (misal: Jakarta, Bandung, Tokyo)...';
  input.autocomplete = 'off';
  input.className =
    'flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
  inputBox.appendChild(input);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'trove-btn trove-btn-primary min-h-[48px] px-6';
  submitBtn.appendChild(createIcon('cloudSun', 18));
  const submitTxt = document.createElement('span');
  submitTxt.textContent = 'Cek Cuaca';
  submitBtn.appendChild(submitTxt);

  row.append(inputBox, submitBtn);

  // Dropdown kota populer (smooth downward dropdown)
  const shortcuts = document.createElement('div');
  shortcuts.className = 'flex flex-wrap items-center gap-2';
  const cityDropdown = createDropdown({
    ariaLabel: 'Pilih kota populer',
    placeholder: 'Pilih kota populer...',
    value: '',
    alwaysEmitOnSelect: true,
    className: 'w-full sm:w-64',
    triggerClassName: '!min-h-[40px] !bg-[var(--bg-surface-muted)] !text-xs',
    options: ['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta', 'Medan'].map((city) => ({
      value: city,
      label: city,
      icon: 'cloudSun',
    })),
    onChange: (val) => {
      if (!val) return;
      input.value = val;
      searchWeather(val);
    },
  });

  shortcuts.appendChild(cityDropdown);

  form.append(label, row, shortcuts, createSourceBar('Sumber: Open-Meteo (gratis & tanpa API key)'));
  headerCard.appendChild(form);

  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  const searchWeather = async (rawCity) => {
    const city = (rawCity || '').trim();
    if (!city) {
      resultArea.innerHTML = '';
      resultArea.appendChild(createInfoErrorBox('Silakan masukkan nama kota terlebih dahulu.'));
      input.focus();
      return;
    }

    submitBtn.disabled = true;
    submitTxt.textContent = 'Mencari...';
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading(`Mencari data cuaca untuk "${city}"...`));

    try {
      // Langkah 1: Geocoding
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city
      )}&count=1&language=id`;
      const geoData = await fetchJson(geoUrl);

      const location = Array.isArray(geoData?.results) ? geoData.results[0] : null;
      if (!location || typeof location.latitude !== 'number' || typeof location.longitude !== 'number') {
        throw new ApiError('Kota tidak ditemukan, coba nama lain.', {
          code: 'CITY_NOT_FOUND',
          raw: geoData,
        });
      }

      // Langkah 2: Forecast
      const forecastUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}` +
        `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
        `&timezone=auto`;
      const weatherData = await fetchJson(forecastUrl);

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

      const current = weatherData.current || {};
      const currentUnits = weatherData.current_units || {};
      const daily = weatherData.daily || {};

      // Header lokasi & suhu saat ini
      const locTitle = document.createElement('h2');
      locTitle.className = 'text-xl sm:text-2xl font-extrabold';
      const locParts = [location.name, location.admin1, location.country].filter(Boolean);
      locTitle.textContent = locParts.join(', ');

      const coords = document.createElement('p');
      coords.className = 'text-xs font-mono text-[var(--text-muted)] mt-0.5 tabular-nums';
      coords.textContent = `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)} · Zona waktu: ${weatherData.timezone || 'auto'}`;

      const heroMetrics = document.createElement('div');
      heroMetrics.className =
        'grid grid-cols-2 sm:grid-cols-4 gap-3 my-5 p-4 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

      const addMetric = (lbl, val, accent = false) => {
        const box = document.createElement('div');
        if (accent) {
          box.className =
            'col-span-2 sm:col-span-1 p-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111]';
        }
        const l = document.createElement('p');
        l.className = accent
          ? 'text-xs font-bold opacity-80'
          : 'text-xs font-bold text-[var(--text-muted)]';
        l.textContent = lbl;
        const v = document.createElement('p');
        v.className = accent
          ? 'text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5'
          : 'text-base sm:text-lg font-extrabold tabular-nums mt-0.5';
        v.textContent = val;
        box.append(l, v);
        heroMetrics.appendChild(box);
      };

      addMetric(
        'Suhu Saat Ini',
        `${current.temperature_2m ?? '-'} ${currentUnits.temperature_2m || '°C'}`,
        true
      );
      addMetric('Kondisi', describeWeatherCode(current.weather_code));
      addMetric(
        'Kelembapan',
        `${current.relative_humidity_2m ?? '-'} ${currentUnits.relative_humidity_2m || '%'}`
      );
      addMetric(
        'Kecepatan Angin',
        `${current.wind_speed_10m ?? '-'} ${currentUnits.wind_speed_10m || 'km/h'}`
      );

      card.append(locTitle, coords, heroMetrics);

      // Prakiraan 7 hari
      if (Array.isArray(daily.time) && daily.time.length > 0) {
        const fTitle = document.createElement('h3');
        fTitle.className = 'text-sm font-extrabold mb-3';
        fTitle.textContent = `Prakiraan ${daily.time.length} Hari ke Depan`;

        const fGrid = document.createElement('div');
        fGrid.className = 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5';

        daily.time.forEach((dateStr, idx) => {
          const item = document.createElement('div');
          item.className =
            'p-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] flex flex-col gap-1 text-xs';

          const day = document.createElement('p');
          day.className = 'font-extrabold text-[var(--text-primary)]';
          day.textContent = formatDayName(dateStr);

          const cond = document.createElement('p');
          cond.className = 'text-[var(--text-secondary)] line-clamp-2 min-h-[2rem]';
          cond.textContent = describeWeatherCode(daily.weather_code?.[idx]);

          const temp = document.createElement('p');
          temp.className = 'font-extrabold tabular-nums mt-auto pt-1';
          const tMin = daily.temperature_2m_min?.[idx] ?? '-';
          const tMax = daily.temperature_2m_max?.[idx] ?? '-';
          temp.textContent = `${tMin}° / ${tMax}°`;

          const rain = document.createElement('p');
          rain.className = 'text-[11px] font-semibold text-[var(--text-muted)] tabular-nums';
          rain.textContent = `Hujan: ${daily.precipitation_probability_max?.[idx] ?? 0}%`;

          item.append(day, cond, temp, rain);
          fGrid.appendChild(item);
        });

        card.append(fTitle, fGrid);
      }

      card.append(
        createSourceBar('Sumber: Open-Meteo (geocoding-api.open-meteo.com & api.open-meteo.com)'),
        createInfoDebugAccordion({ geocoding: location, forecast: weatherData }, false, showToast)
      );
      resultArea.appendChild(card);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Gagal mengambil data cuaca, coba lagi nanti.';
      const raw = err instanceof ApiError ? err.raw : null;
      resultArea.innerHTML = '';
      resultArea.appendChild(createInfoErrorBox(msg, '', raw, showToast));
    } finally {
      submitBtn.disabled = false;
      submitTxt.textContent = 'Cek Cuaca';
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    searchWeather(input.value);
  });

  return wrap;
}
