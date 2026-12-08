// AvtoBaza V4 — 1000 modellə optimallaşdırılmış kataloq, marka filtri, səhifələmə, müqayisə və kalkulyator

document.addEventListener("DOMContentLoaded", () => {
  const PAGE_SIZE = 24;
  const catalogGroups = new Map();
  for (const car of CARS_DATA) {
    if (!catalogGroups.has(car.name)) catalogGroups.set(car.name, []);
    catalogGroups.get(car.name).push(car);
  }

  const carsGrid = document.getElementById("carsGrid");
  const filterPills = document.getElementById("filterPills");
  const brandFilter = document.getElementById("brandFilter");
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const resultsCounter = document.getElementById("resultsCounter");
  const emptyState = document.getElementById("emptyState");
  const resetFiltersBtn = document.getElementById("resetFiltersBtn");
  const totalCarsCount = document.getElementById("totalCarsCount");
  const totalVariantsCount = document.getElementById("totalVariantsCount");
  const loadMoreWrap = document.getElementById("loadMoreWrap");
  const loadMoreBtn = document.getElementById("loadMoreBtn");
  const loadMoreInfo = document.getElementById("loadMoreInfo");
  const sortFilter = document.getElementById("sortFilter");
  const favoritesFilter = document.getElementById("favoritesFilter");
  const favoritesCount = document.getElementById("favoritesCount");

  const FAVORITES_STORAGE_KEY = "avtobaza-favorites-v1";
  let favoriteModels = new Set();
  let favoritesOnly = false;
  try {
    favoriteModels = new Set(JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]"));
  } catch {
    favoriteModels = new Set();
  }
  favoriteModels = new Set([...favoriteModels].filter((modelName) => catalogGroups.has(modelName)));

  const modalBackdrop = document.getElementById("carModal");
  const modalBody = document.getElementById("modalBody");
  const closeModalBtn = document.getElementById("closeModalBtn");

  const featuredGrid = document.getElementById("featuredGrid");
  const navCatalogCount = document.getElementById("navCatalogCount");
  const navTabs = document.querySelectorAll(".nav-tab[data-tab]");
  const tabPanels = document.querySelectorAll("[data-tab-panel]");
  const VALID_TABS = ["home", "catalog", "compare", "tools"];

  let activeCategory = "all";
  let activeBrand = "all";
  let searchQuery = "";
  let visibleCount = PAGE_SIZE;

  if (totalCarsCount) {
    totalCarsCount.textContent = String(catalogGroups.size);
  }
  if (totalVariantsCount) totalVariantsCount.textContent = String(CARS_DATA.length);
  if (navCatalogCount) {
    navCatalogCount.textContent = `(${catalogGroups.size})`;
  }

  function switchTab(tabName, updateHash = true) {
    const target = VALID_TABS.includes(tabName) ? tabName : "home";

    navTabs.forEach((tab) => {
      const isMatch = tab.dataset.tab === target;
      tab.classList.toggle("is-active", isMatch);
      tab.setAttribute("aria-selected", String(isMatch));
    });

    tabPanels.forEach((panel) => {
      const isMatch = panel.dataset.tabPanel === target;
      panel.hidden = !isMatch;
      panel.classList.toggle("is-active", isMatch);
    });

    if (updateHash && window.location.hash !== `#${target}`) {
      history.replaceState(null, "", `#${target}`);
    }

    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function initTabs() {
    document.addEventListener("click", (event) => {
      const tabTrigger = event.target.closest("[data-tab], [data-tab-link]");
      if (!tabTrigger) return;
      const targetTab = tabTrigger.dataset.tab || tabTrigger.dataset.tabLink;
      if (!VALID_TABS.includes(targetTab)) return;
      event.preventDefault();
      switchTab(targetTab, true);
    });

    window.addEventListener("hashchange", () => {
      const hashTab = window.location.hash.replace("#", "");
      switchTab(hashTab || "home", false);
    });

    const initialHash = window.location.hash.replace("#", "");
    switchTab(VALID_TABS.includes(initialHash) ? initialHash : "home", false);
  }

  function renderFeaturedCars() {
    if (!featuredGrid) return;
    const featuredKeywords = [
      "VAZ-2107",
      "Prius",
      "Land Cruiser (300",
      "G 63 AMG",
      "F-150 Qara Raptor",
      "Destroyer 05"
    ];

    const picked = [];
    featuredKeywords.forEach((kw) => {
      const found = CARS_DATA.find(
        (c) => c.name.includes(kw) && !picked.some((p) => p.name === c.name)
      );
      if (found) picked.push(found);
    });

    for (let i = 0; i < CARS_DATA.length && picked.length < 6; i++) {
      if (!picked.some((p) => p.name === CARS_DATA[i].name)) {
        picked.push(CARS_DATA[i]);
      }
    }

    featuredGrid.innerHTML = "";
    const fragment = document.createDocumentFragment();
    picked.forEach((car) => fragment.appendChild(createCarCard(car)));
    featuredGrid.appendChild(fragment);
  }

  function populateBrandFilter() {
    if (!brandFilter) return;
    const brands = Array.from(new Set(CARS_DATA.map((c) => c.brand).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, "az")
    );
    const options = brands
      .map((brand) => `<option value="${brand}">${brand}</option>`)
      .join("");
    brandFilter.innerHTML = `<option value="all">Bütün markalar (${brands.length})</option>${options}`;
  }

  // Avtomobil ikonu SVG (şəkil olmadıqda placeholder üçün)
  const carPlaceholderSVG = `
    <svg width="56" height="56" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 14L5.6 8.4C6 7.3 7.1 6.5 8.3 6.5H15.7C16.9 6.5 18 7.3 18.4 8.4L20.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M2.5 14H21.5V17.2C21.5 17.8 21 18.3 20.4 18.3H18.9C18.3 18.3 17.8 17.8 17.8 17.2V16.7H6.2V17.2C6.2 17.8 5.7 18.3 5.1 18.3H3.6C3 18.3 2.5 17.8 2.5 17.2V14Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="6.5" cy="14" r="1.1" fill="currentColor"/>
      <circle cx="17.5" cy="14" r="1.1" fill="currentColor"/>
    </svg>
  `;

  function commonsFallbackUrl(source) {
    const filePrefix = "https://commons.wikimedia.org/wiki/File:";
    if (!source?.startsWith(filePrefix)) return "";
    try {
      const title = decodeURIComponent(source.slice(filePrefix.length).split(/[?#]/)[0]).replaceAll("_", " ");
      return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(title)}?width=1200`;
    } catch {
      return "";
    }
  }

  function buildMediaMarkup(car, image, hasCatalogPhoto, photoSource = "") {
    if (image && image.trim() !== "") {
      const fallbackUrl = commonsFallbackUrl(photoSource);
      return `
        <img
          src="${image}"
          alt="${car.name}"
          class="car-card__img"
          ${fallbackUrl ? `data-fallback="${fallbackUrl}"` : ""}
          ${hasCatalogPhoto ? "data-catalog-photo" : ""}
          loading="lazy"
          onerror="if(this.dataset.fallback && !this.dataset.fallbackUsed){this.dataset.fallbackUsed='1';this.src=this.dataset.fallback;}else{this.replaceWith(document.getElementById('placeholder-${car.id}').content.cloneNode(true))}"
        />
        <template id="placeholder-${car.id}">
          <div class="car-card__placeholder">
            ${carPlaceholderSVG}
            <span class="car-card__placeholder-label">${car.categoryLabel} • Şəkil tezliklə</span>
          </div>
        </template>
      `;
    }

    return `
      <div class="car-card__placeholder">
        ${carPlaceholderSVG}
        <span class="car-card__placeholder-label">${car.categoryLabel} • Şəkil tezliklə</span>
      </div>
    `;
  }

  function getCarPhoto(car) {
    const model = car.name.split(" • ")[0].replace(/\)$/, "");
    // Use only curated exact model/generation matches to avoid wrong-family photos.
    return Object.hasOwn(MODEL_PHOTOS, model) ? MODEL_PHOTOS[model] : null;
  }

  function photoYearLabel(photo) {
    return photo?.year ? `Foto ili: ${photo.year}` : "Foto ili məlum deyil";
  }

  const VERIFIED_MODEL_FACTS = {
    "Toyota Camry (XV80)": {
      scope: "2025 · ABŞ bazarı",
      facts: ["2.5 L dörd silindrli hibrid sistem", "FWD: 225 a.g.; AWD: 232 a.g.", "LE FWD: istehsalçı təxmini 51 mpg (təxminən 4.6 L/100 km)"],
      source: "https://pressroom.toyota.com/toyota-camry-goes-exclusively-hybrid-plus-a-new-look-and-more-technology/"
    },
    "Toyota Prius (60 Kuzov)": {
      scope: "2024 · ABŞ bazarı",
      facts: ["2.0 L hibrid sistem", "FWD: 194 a.g.; e-AWD: 196 a.g.", "LE FWD: istehsalçı təxmini 57 mpg (təxminən 4.1 L/100 km)"],
      source: "https://pressroom.toyota.com/stunning-style-and-elevated-efficiency-the-2024-toyota-prius/"
    },
    "Ford F-150 Qara Raptor": {
      scope: "2024 Raptor · ABŞ bazarı",
      facts: ["3.5 L iki turbolu EcoBoost V6", "450 a.g. və 510 lb-ft fırlanma anı", "10 pilləli avtomat və 4×4 ötürmə"],
      source: "https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2024/f150/2024%20Ford%20Raptor%20and%20Raptor%20R%20Tech%20Specs.pdf"
    },
    "Toyota Land Cruiser (300 Seriya)": {
      scope: "2021 təqdimatı · Yaponiya bazarı, dizel variantı",
      facts: ["3.3 L iki turbolu V6 dizel", "309 PS və 700 Nm", "10 pilləli Direct Shift avtomat"],
      source: "https://global.toyota/en/newsroom/toyota/35758437.html"
    }
  };

  function calculatedSpecs(car) {
    const hp = Number.parseFloat(car.horsepower);
    const kg = Number.parseFloat(car.weightKg);
    const ratio = hp > 0 && kg > 0 ? `${(hp / kg * 1000).toFixed(0)} a.g./ton` : "Məlum deyil";
    const tire = String(car.stockTire).match(/^(\d+)\/(\d+)\s*R(\d+)$/i);
    const diameter = tire ? `${(Number(tire[3]) * 25.4 + 2 * Number(tire[1]) * Number(tire[2]) / 100).toFixed(0)} mm` : "Məlum deyil";
    return { ratio, diameter };
  }

  function createCarCard(car) {
    const card = document.createElement("article");
    card.className = "car-card";

    const variants = catalogGroups.get(car.name);
    const spec = (key) => {
      const values = new Set(variants.map((variant) => variant[key]));
      return values.size === 1 ? car[key] : "Varianta görə dəyişir";
    };
    const photo = getCarPhoto(car);
    const isFavorite = favoriteModels.has(car.name);
    const photoCredit = photo ? `
      <p class="car-card__photo-credit">
        <a href="${photo.source}" target="_blank" rel="noopener noreferrer">${photo.caption || "Model fotosu"} · ${photo.author}</a>
        · <a href="${photo.license}" target="_blank" rel="noopener noreferrer">${photo.licenseLabel}</a>
      </p>
    ` : "";

    card.innerHTML = `
      <div class="car-card__media">
        ${buildMediaMarkup(car, photo?.image || car.image, Boolean(photo), photo?.source)}
        <div class="car-card__badges">
          <span class="badge badge--category">${car.categoryLabel}</span>
          <span class="badge badge--year font-mono">${photoYearLabel(photo)}</span>
        </div>
        <button type="button" class="car-card__favorite${isFavorite ? " is-active" : ""}" data-favorite-id="${car.id}" aria-pressed="${isFavorite}" aria-label="${isFavorite ? "Seçilmişlərdən çıxar" : "Seçilmişlərə əlavə et"}" title="${isFavorite ? "Seçilmişlərdən çıxar" : "Seçilmişlərə əlavə et"}">${isFavorite ? "♥" : "♡"}</button>
      </div>

      <div class="car-card__body">
        <h3 class="car-card__title">${car.name}</h3>
        <p class="car-card__subtitle">${car.categoryLabel} • ${variants.length > 1 ? `${variants.length} variant` : car.stockTire}</p>
        ${photoCredit}

        <div class="specs-grid">
          <div class="spec-item">
            <span class="spec-item__label">Mühərrik</span>
            <span class="spec-item__value font-mono" title="${spec("engine")}">${spec("engine")}</span>
          </div>
          <div class="spec-item">
            <span class="spec-item__label">At gücü</span>
            <span class="spec-item__value font-mono">${spec("horsepower") === "0 a.g." ? "Məlum deyil" : spec("horsepower")}</span>
          </div>
          <div class="spec-item">
            <span class="spec-item__label">Ötürmə tipi</span>
            <span class="spec-item__value font-mono">${spec("drivetrain")}</span>
          </div>
          <div class="spec-item">
            <span class="spec-item__label">0–100 km/s</span>
            <span class="spec-item__value font-mono">${spec("zeroToHundred")}</span>
          </div>
        </div>

        <div class="car-card__footer">
          <button type="button" class="btn btn--outline" data-car-id="${car.id}">
            Ətraflı
          </button>
          <button type="button" class="btn btn--compare" data-compare-id="${car.id}">
            Müqayisə et
          </button>
        </div>
      </div>
    `;

    const detailsBtn = card.querySelector("[data-car-id]");
    detailsBtn.addEventListener("click", () => openModal(car));

    const compareBtn = card.querySelector("[data-compare-id]");
    compareBtn.addEventListener("click", () => sendCarToCompare(car.id));

    const favoriteBtn = card.querySelector("[data-favorite-id]");
    favoriteBtn.addEventListener("click", () => {
      if (favoriteModels.has(car.name)) favoriteModels.delete(car.name);
      else favoriteModels.add(car.name);
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favoriteModels]));
      } catch {
        // Favorites still work for this page session if storage is unavailable.
      }
      updateFavoritesControl();
      renderCars();
      renderFeaturedCars();
    });

    return card;
  }

  function getFilteredCars() {
    const q = searchQuery.trim().toLocaleLowerCase("az");

    return CARS_DATA.filter((car) => {
      const matchesCategory =
        activeCategory === "all" || car.category === activeCategory;
      if (!matchesCategory) return false;

      const matchesBrand =
        activeBrand === "all" || car.brand === activeBrand;
      if (!matchesBrand) return false;

      if (favoritesOnly && !favoriteModels.has(car.name)) return false;

      if (!q) return true;

      const searchable = `${car.name} ${car.brand || ""} ${car.categoryLabel} ${getCarPhoto(car)?.year ?? ""} ${car.engine} ${car.drivetrain} ${car.stockTire}`.toLocaleLowerCase("az");
      return searchable.includes(q);
    });
  }

  function renderCars() {
    const filtered = [...new Map(getFilteredCars().map((car) => [car.name, catalogGroups.get(car.name)[0]])).values()];
    const sortMode = sortFilter?.value || "recommended";
    const numericValue = (value) => {
      const parsed = Number.parseFloat(String(value || "").replace(",", "."));
      return Number.isFinite(parsed) ? parsed : null;
    };
    if (sortMode === "power-desc") {
      filtered.sort((a, b) => (numericValue(b.horsepower) ?? -Infinity) - (numericValue(a.horsepower) ?? -Infinity));
    } else if (sortMode === "accel-asc") {
      filtered.sort((a, b) => (numericValue(a.zeroToHundred) ?? Infinity) - (numericValue(b.zeroToHundred) ?? Infinity));
    } else if (sortMode === "weight-asc") {
      filtered.sort((a, b) => (numericValue(a.weightKg) ?? Infinity) - (numericValue(b.weightKg) ?? Infinity));
    } else if (sortMode === "name-asc") {
      filtered.sort((a, b) => a.name.localeCompare(b.name, "az"));
    }
    const total = filtered.length;
    const toShow = filtered.slice(0, visibleCount);

    carsGrid.innerHTML = "";
    catalogPhotoBackground.observe(carsGrid);

    if (total === 0) {
      resultsCounter.textContent = "0 model göstərilir";
      emptyState.hidden = false;
      if (loadMoreWrap) loadMoreWrap.hidden = true;
      return;
    }

    emptyState.hidden = true;
    resultsCounter.textContent = `${toShow.length} / ${total} model göstərilir`;

    const fragment = document.createDocumentFragment();
    toShow.forEach((car) => fragment.appendChild(createCarCard(car)));
    carsGrid.appendChild(fragment);
    catalogPhotoBackground.observe(carsGrid);

    if (loadMoreWrap && loadMoreBtn && loadMoreInfo) {
      const remaining = total - toShow.length;
      if (remaining > 0) {
        const nextBatch = Math.min(PAGE_SIZE, remaining);
        loadMoreWrap.hidden = false;
        loadMoreBtn.textContent = `Daha çox yüklə (+${nextBatch})`;
        loadMoreInfo.textContent = `Göstərilir: ${toShow.length} / ${total} (qalan: ${remaining})`;
      } else {
        loadMoreWrap.hidden = true;
      }
    }
  }

  function updateFavoritesControl() {
    if (favoritesFilter) {
      favoritesFilter.setAttribute("aria-pressed", String(favoritesOnly));
      favoritesFilter.classList.toggle("is-active", favoritesOnly);
      if (favoritesFilter.firstChild) {
        favoritesFilter.firstChild.textContent = `${favoritesOnly ? "♥" : "♡"} Seçilmişlər `;
      }
      if (favoritesCount) favoritesCount.textContent = String(favoriteModels.size);
    }
  }

  function openModal(car, focusVariant = false) {
    const photo = getCarPhoto(car);
    const calculated = calculatedSpecs(car);
    const research = VERIFIED_MODEL_FACTS[car.name.split(" • ")[0]];
    const variants = catalogGroups.get(car.name);
    const variantPicker = variants.length > 1 ? `
      <label class="modal__variant">
        <span>Variant seçin</span>
        <select class="select-input" id="modalVariant">
          ${variants.map((variant, index) => `<option value="${variant.id}" ${variant.id === car.id ? "selected" : ""}>Variant ${index + 1}${/^\d+$/.test(variant.engine) ? "" : ` · ${variant.engine}`}</option>`).join("")}
        </select>
      </label>
    ` : "";
    modalBody.innerHTML = `
      <div class="modal__header">
        <div class="modal__badges">
          <span class="badge badge--category">${car.categoryLabel}</span>
          <span class="badge badge--year font-mono">${photoYearLabel(photo)}</span>
          <span class="badge badge--category font-mono">${car.stockTire}</span>
        </div>
        <h3 class="modal__title" id="modalTitle">${car.name}</h3>
        <p class="modal__summary">${car.summary.replace(/^\d{4}-cü il |^\d{4}-ci il /u, "")}</p>
      </div>

      ${variantPicker}
      <div class="modal__specs">
        <div class="spec-item">
          <span class="spec-item__label">Mühərrik</span>
          <span class="spec-item__value font-mono">${car.engine}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">Güc</span>
          <span class="spec-item__value font-mono">${car.horsepower}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">Ötürmə tipi</span>
          <span class="spec-item__value font-mono">${car.drivetrain}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">Çəki</span>
          <span class="spec-item__value font-mono">${car.weightKg}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">0–100 km/s</span>
          <span class="spec-item__value font-mono">${car.zeroToHundred}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">Zavod təkər ölçüsü</span>
          <span class="spec-item__value font-mono">${car.stockTire}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">Güc / çəki</span>
          <span class="spec-item__value font-mono">${calculated.ratio}</span>
        </div>
        <div class="spec-item">
          <span class="spec-item__label">Təkərin xarici diametri</span>
          <span class="spec-item__value font-mono">${calculated.diameter}</span>
        </div>
      </div>

      <p class="modal__calculated-note">Güc/çəki və təkər diametri kataloqdakı variant rəqəmlərindən hesablanıb.</p>

      ${research ? `<section class="modal__research">
        <h4>Mənbə ilə təsdiqlənən əlavə xüsusiyyətlər</h4>
        <p>${research.scope}</p>
        <ul>${research.facts.map((fact) => `<li>${fact}</li>`).join("")}</ul>
        <a href="${research.source}" target="_blank" rel="noopener noreferrer">İstehsalçı mənbəsinə bax ↗</a>
      </section>` : ""}

      <div class="modal__highlights">
        <h4>Texniki Qeyd</h4>
        <p style="margin: 0; color: var(--text-secondary); font-size: 0.92rem;">${car.specsNote}</p>
        ${car.source ? `<p class="modal__source"><a href="${car.source}" target="_blank" rel="noopener noreferrer">Texniki məlumat mənbəsi ↗</a></p>` : ""}
      </div>

    `;

    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const variantSelect = modalBody.querySelector("#modalVariant");
    variantSelect?.addEventListener("change", () => {
      const selected = variants.find((variant) => variant.id === variantSelect.value);
      if (selected) openModal(selected, true);
    });
    (focusVariant && variantSelect ? variantSelect : closeModalBtn).focus();
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  // Category filter clicks
  filterPills.addEventListener("click", (event) => {
    const button = event.target.closest(".filter-pill");
    if (!button) return;

    activeCategory = button.dataset.category;
    visibleCount = PAGE_SIZE;
    filterPills.querySelectorAll(".filter-pill").forEach((pill) => {
      const isSelected = pill === button;
      pill.classList.toggle("is-active", isSelected);
      pill.setAttribute("aria-selected", String(isSelected));
    });

    renderCars();
  });

  // Brand filter
  if (brandFilter) {
    brandFilter.addEventListener("change", () => {
      activeBrand = brandFilter.value;
      visibleCount = PAGE_SIZE;
      renderCars();
    });
  }

  sortFilter?.addEventListener("change", () => {
    visibleCount = PAGE_SIZE;
    renderCars();
  });

  favoritesFilter?.addEventListener("click", () => {
    favoritesOnly = !favoritesOnly;
    visibleCount = PAGE_SIZE;
    updateFavoritesControl();
    renderCars();
  });

  // Real-time search
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    visibleCount = PAGE_SIZE;
    clearSearchBtn.hidden = searchQuery.length === 0;
    renderCars();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    searchQuery = "";
    visibleCount = PAGE_SIZE;
    clearSearchBtn.hidden = true;
    searchInput.focus();
    renderCars();
  });

  resetFiltersBtn.addEventListener("click", () => {
    activeCategory = "all";
    activeBrand = "all";
    searchInput.value = "";
    searchQuery = "";
    visibleCount = PAGE_SIZE;
    clearSearchBtn.hidden = true;
    if (brandFilter) brandFilter.value = "all";

    filterPills.querySelectorAll(".filter-pill").forEach((pill) => {
      const isAll = pill.dataset.category === "all";
      pill.classList.toggle("is-active", isAll);
      pill.setAttribute("aria-selected", String(isAll));
    });

    renderCars();
  });

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", () => {
      visibleCount += PAGE_SIZE;
      renderCars();
    });
  }

  // Modal close handlers
  closeModalBtn.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (event) => {
    if (event.target === modalBackdrop) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modalBackdrop.hidden) {
      closeModal();
    }
  });

  // Initial render
  populateBrandFilter();
  updateFavoritesControl();
  renderFeaturedCars();
  renderCars();
  initTabs();

  // =========================================================================
  // V4: İki Avtomobilin Yan-Yana Müqayisəsi (#compare) + Sürətli Axtarış
  // =========================================================================
  const compareSearch1 = document.getElementById("compareSearch1");
  const compareSearch2 = document.getElementById("compareSearch2");
  const compareSelect1 = document.getElementById("compareSelect1");
  const compareSelect2 = document.getElementById("compareSelect2");
  const compareHead1 = document.getElementById("compareHead1");
  const compareHead2 = document.getElementById("compareHead2");
  const compareTableBody = document.getElementById("compareTableBody");
  const compareSwap = document.getElementById("compareSwap");
  const compareDifferences = document.getElementById("compareDifferences");
  const comparePreviews = document.getElementById("comparePreviews");
  const compareResults = document.getElementById("compareResults");
  const compareEmpty = document.getElementById("compareEmpty");
  const compareStatus = document.getElementById("compareStatus");
  const compareTableWrap = document.getElementById("compareTableWrap");
  const compareSummary = document.getElementById("compareSummary");
  const compareHighlights = document.getElementById("compareHighlights");
  const compareNumber = new Intl.NumberFormat("az", { maximumFractionDigits: 2 });

  let nextCompareSlot = 1;

  function fillCompareOptions(selectEl, query, preferredId) {
    if (!selectEl) return;
    const q = (query || "").trim().toLocaleLowerCase("az");
    const matches = q
      ? CARS_DATA.filter((car) =>
          `${car.name} ${car.brand || ""} ${car.year ?? ""} ${car.engine}`
            .toLocaleLowerCase("az")
            .includes(q)
        )
      : CARS_DATA;

    if (matches.length === 0) {
      selectEl.innerHTML = `<option value="">Uyğun model tapılmadı</option>`;
      return;
    }

    selectEl.innerHTML = matches
      .map((car) => `<option value="${car.id}">${car.name} (${car.year} · ${car.engine} · ${car.horsepower})</option>`)
      .join("");

    if (preferredId && matches.some((c) => c.id === preferredId)) {
      selectEl.value = preferredId;
    }
  }

  function populateCompareSelects() {
    if (!compareSelect1 || !compareSelect2) return;
    const default1 = CARS_DATA[0] ? CARS_DATA[0].id : "";
    const default2 = CARS_DATA[Math.min(250, CARS_DATA.length - 1)]?.id || default1;

    fillCompareOptions(compareSelect1, "", default1);
    fillCompareOptions(compareSelect2, "", default2);
  }

  function renderComparisonTable() {
    if (!compareSelect1 || !compareSelect2 || !compareTableBody) return;

    const car1 = CARS_DATA.find((c) => c.id === compareSelect1.value);
    const car2 = CARS_DATA.find((c) => c.id === compareSelect2.value);
    const hasPair = Boolean(car1 && car2);
    compareResults.hidden = !hasPair;
    compareEmpty.hidden = hasPair;
    compareSwap.disabled = !hasPair;
    compareDifferences.disabled = !hasPair;
    if (!hasPair) return;

    compareHead1.textContent = car1.name;
    compareHead2.textContent = car2.name;

    const rows = [
      { label: "Variant ili", v1: car1.year, v2: car2.year },
      { label: "Kateqoriya", v1: car1.categoryLabel, v2: car2.categoryLabel },
      { label: "Foto ili", v1: getCarPhoto(car1)?.year ?? "Məlum deyil", v2: getCarPhoto(car2)?.year ?? "Məlum deyil" },
      { label: "Mühərrik", v1: car1.engine, v2: car2.engine },
      { label: "Güc (a.g.)", v1: car1.horsepower, v2: car2.horsepower },
      { label: "Ötürmə tipi", v1: car1.drivetrain, v2: car2.drivetrain },
      { label: "Çəki", v1: car1.weightKg, v2: car2.weightKg },
      { label: "0–100 km/saat", v1: car1.zeroToHundred, v2: car2.zeroToHundred },
      { label: "Zavod təkər ölçüsü", v1: car1.stockTire, v2: car2.stockTire },
      { label: "Güc / çəki (hesablanıb)", v1: calculatedSpecs(car1).ratio, v2: calculatedSpecs(car2).ratio },
      { label: "Təkərin xarici diametri (hesablanıb)", v1: calculatedSpecs(car1).diameter, v2: calculatedSpecs(car2).diameter }
    ];

    comparePreviews.innerHTML = [car1, car2].map((car, index) => {
      const photo = getCarPhoto(car);
      return `<article class="compare-preview">
        ${photo?.image ? `<img class="compare-preview__photo" src="${photo.image}" alt="${car.name}" loading="lazy" onerror="this.hidden=true">` : ""}
        <div class="compare-preview__body">
          <h3>${index + 1}. ${car.name}</h3>
          <p>${car.year} · ${car.engine}</p>
          ${photo?.source ? `<a href="${photo.source}" target="_blank" rel="noopener noreferrer">Foto: ${photo.author}</a>` : ""}
          ${photo?.license ? `<a href="${photo.license}" target="_blank" rel="noopener noreferrer">${photo.licenseLabel}</a>` : ""}
          ${car.source ? `<a href="${car.source}" target="_blank" rel="noopener noreferrer">Texniki mənbə</a>` : ""}
        </div>
      </article>`;
    }).join("");

    const toPositiveNumber = (value) => {
      const number = Number.parseFloat(String(value).replace(",", "."));
      return Number.isFinite(number) && number > 0 ? number : null;
    };
    const highlights = [
      { title: "At gücü", values: [car1.horsepower, car2.horsepower], unit: "a.g.", suffix: "daha güclü", higher: true },
      { title: "0–100 km/saat", values: [car1.zeroToHundred, car2.zeroToHundred], unit: "san", suffix: "daha sürətli", higher: false },
      { title: "Çəki", values: [car1.weightKg, car2.weightKg], unit: "kq", suffix: "daha yüngül", higher: false },
    ].flatMap(({ title, values, unit, suffix, higher }) => {
      const [first, second] = values.map(toPositiveNumber);
      if (first === null || second === null || first === second) return [];
      const side = (higher ? first > second : first < second) ? 1 : 2;
      return `<div class="compare-highlight"><span>${title}</span>
        <strong>${compareNumber.format(Math.abs(first - second))} ${unit} ${suffix}</strong>
        <small>${side}-ci avtomobil</small></div>`;
    });
    compareSummary.hidden = highlights.length === 0;
    compareHighlights.innerHTML = highlights.join("");

    const known = (value) => value != null && !/^(?:məlum deyil|—|0\s|$)/iu.test(String(value).trim());
    const differs = ({ v1, v2 }) => known(v1) && known(v2) && v1 !== v2;
    const visibleRows = compareDifferences.checked ? rows.filter(differs) : rows;
    compareTableWrap.hidden = visibleRows.length === 0;
    compareStatus.hidden = !compareDifferences.checked && car1.id !== car2.id;
    compareStatus.textContent = car1.id === car2.id
      ? "Hər iki tərəfdə eyni variant seçilib."
      : visibleRows.length ? `${visibleRows.length} fərqli göstərici` : "Məlumatı olan göstəricilər arasında fərq yoxdur.";

    compareTableBody.innerHTML = visibleRows
      .map((row) => {
        const diffClass = differs(row) ? "is-different" : "";
        return `
          <tr>
            <th scope="row" class="compare-table__metric">${row.label}</th>
            <td class="compare-table__val font-mono ${diffClass}">${known(row.v1) ? row.v1 : "—"}</td>
            <td class="compare-table__val font-mono ${diffClass}">${known(row.v2) ? row.v2 : "—"}</td>
          </tr>
        `;
      })
      .join("");
  }

  function sendCarToCompare(carId) {
    if (!compareSelect1 || !compareSelect2) return;

    if (compareSelect1.value !== carId && compareSelect2.value !== carId) {
      if (nextCompareSlot === 1) {
        if (compareSearch1) compareSearch1.value = "";
        fillCompareOptions(compareSelect1, "", carId);
        nextCompareSlot = 2;
      } else {
        if (compareSearch2) compareSearch2.value = "";
        fillCompareOptions(compareSelect2, "", carId);
        nextCompareSlot = 1;
      }
    }

    renderComparisonTable();
    switchTab("compare", true);
  }

  if (compareSelect1 && compareSelect2) {
    populateCompareSelects();
    renderComparisonTable();
    compareSelect1.addEventListener("change", renderComparisonTable);
    compareSelect2.addEventListener("change", renderComparisonTable);
    compareDifferences.addEventListener("change", renderComparisonTable);
    compareSwap.addEventListener("click", () => {
      const firstId = compareSelect1.value;
      const secondId = compareSelect2.value;
      const firstQuery = compareSearch1.value;
      compareSearch1.value = compareSearch2.value;
      compareSearch2.value = firstQuery;
      fillCompareOptions(compareSelect1, compareSearch1.value, secondId);
      fillCompareOptions(compareSelect2, compareSearch2.value, firstId);
      renderComparisonTable();
    });

    if (compareSearch1) {
      compareSearch1.addEventListener("input", () => {
        fillCompareOptions(compareSelect1, compareSearch1.value, compareSelect1.value);
        renderComparisonTable();
      });
    }

    if (compareSearch2) {
      compareSearch2.addEventListener("input", () => {
        fillCompareOptions(compareSelect2, compareSearch2.value, compareSelect2.value);
        renderComparisonTable();
      });
    }
  }

  // =========================================================================
  // V2: Təkər Ölçüsü və Klirens Kalkulyatoru (#calculator)
  // =========================================================================
  const oldWidthInput = document.getElementById("oldWidth");
  const oldProfileInput = document.getElementById("oldProfile");
  const oldRimInput = document.getElementById("oldRim");

  const newWidthInput = document.getElementById("newWidth");
  const newProfileInput = document.getElementById("newProfile");
  const newRimInput = document.getElementById("newRim");

  const oldTirePreview = document.getElementById("oldTirePreview");
  const newTirePreview = document.getElementById("newTirePreview");

  const clearanceIndicator = document.getElementById("clearanceIndicator");
  const clearanceIcon = document.getElementById("clearanceIcon");
  const clearanceStatusTitle = document.getElementById("clearanceStatusTitle");
  const clearanceStatusDesc = document.getElementById("clearanceStatusDesc");

  const clearanceDiffValue = document.getElementById("clearanceDiffValue");
  const diameterDiffValue = document.getElementById("diameterDiffValue");
  const diametersDetail = document.getElementById("diametersDetail");
  const speedoDiffValue = document.getElementById("speedoDiffValue");
  const speedoDetail = document.getElementById("speedoDetail");

  const oldTireBar = document.getElementById("oldTireBar");
  const newTireBar = document.getElementById("newTireBar");
  const oldDiameterMm = document.getElementById("oldDiameterMm");
  const newDiameterMm = document.getElementById("newDiameterMm");

  function calcDiameterMm(width, profile, rimInches) {
    const sidewall = width * (profile / 100);
    return rimInches * 25.4 + 2 * sidewall;
  }

  function formatSigned(num, decimals, suffix) {
    if (Math.abs(num) < 0.05) {
      return `0.${"0".repeat(decimals)}${suffix}`;
    }
    const sign = num > 0 ? "+" : "-";
    return `${sign}${Math.abs(num).toFixed(decimals)}${suffix}`;
  }

  function updateTireCalculator() {
    if (!oldWidthInput || !newWidthInput) return;

    const ow = Math.max(100, Number(oldWidthInput.value) || 0);
    const op = Math.max(20, Number(oldProfileInput.value) || 0);
    const or = Math.max(10, Number(oldRimInput.value) || 0);

    const nw = Math.max(100, Number(newWidthInput.value) || 0);
    const np = Math.max(20, Number(newProfileInput.value) || 0);
    const nr = Math.max(10, Number(newRimInput.value) || 0);

    oldTirePreview.textContent = `${ow}/${op} R${or}`;
    newTirePreview.textContent = `${nw}/${np} R${nr}`;

    const oldDia = calcDiameterMm(ow, op, or);
    const newDia = calcDiameterMm(nw, np, nr);
    const diaDiff = newDia - oldDia;
    const clearanceDiff = diaDiff / 2;
    const speedoDiffPct = oldDia > 0 ? ((newDia - oldDia) / oldDia) * 100 : 0;
    const realSpeedAt100 = oldDia > 0 ? 100 * (newDia / oldDia) : 100;

    clearanceDiffValue.textContent = formatSigned(clearanceDiff, 1, " mm");
    diameterDiffValue.textContent = formatSigned(diaDiff, 1, " mm");
    diametersDetail.textContent = `${oldDia.toFixed(1)} mm → ${newDia.toFixed(1)} mm`;
    speedoDiffValue.textContent = formatSigned(speedoDiffPct, 1, "%");
    speedoDetail.textContent = `100 km/s-də real: ${realSpeedAt100.toFixed(1)} km/s`;

    clearanceIndicator.classList.remove("is-up", "is-down", "is-neutral");
    if (clearanceDiff > 0.05) {
      clearanceIndicator.classList.add("is-up");
      clearanceIcon.innerHTML = "&#9650;";
      clearanceStatusTitle.textContent = `Klirens artır (${formatSigned(clearanceDiff, 1, " mm")})`;
      clearanceStatusDesc.textContent = "Avtomobilin yerdən hündürlüyü yüksələcək.";
    } else if (clearanceDiff < -0.05) {
      clearanceIndicator.classList.add("is-down");
      clearanceIcon.innerHTML = "&#9660;";
      clearanceStatusTitle.textContent = `Klirens azalır (${formatSigned(clearanceDiff, 1, " mm")})`;
      clearanceStatusDesc.textContent = "Avtomobil yerə daha yaxın olacaq.";
    } else {
      clearanceIndicator.classList.add("is-neutral");
      clearanceIcon.innerHTML = "&#9679;";
      clearanceStatusTitle.textContent = "Klirens dəyişmir (0.0 mm)";
      clearanceStatusDesc.textContent = "Zavod ölçüsü ilə eyni hündürlük qorunur.";
    }

    const maxDia = Math.max(oldDia, newDia, 1);
    oldTireBar.style.width = `${Math.max(25, (oldDia / maxDia) * 92).toFixed(1)}%`;
    newTireBar.style.width = `${Math.max(25, (newDia / maxDia) * 92).toFixed(1)}%`;
    oldDiameterMm.textContent = `${oldDia.toFixed(1)} mm`;
    newDiameterMm.textContent = `${newDia.toFixed(1)} mm`;
  }

  [
    oldWidthInput,
    oldProfileInput,
    oldRimInput,
    newWidthInput,
    newProfileInput,
    newRimInput
  ].forEach((input) => {
    if (input) {
      input.addEventListener("input", updateTireCalculator);
    }
  });

  updateTireCalculator();
});
