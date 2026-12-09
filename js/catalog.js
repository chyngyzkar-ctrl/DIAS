import { supabase } from './supabase.js';

// Глобальные переменные для хранения данных
let allProducts = [];
let allCategories = [];

document.addEventListener('DOMContentLoaded', () => {
    initMobileFilters();
    loadData();
    initEventListeners();
});

/* =========================================
   1. МОБИЛЬНЫЕ ФИЛЬТРЫ (Выезжающая панель)
   ========================================= */
function initMobileFilters() {
    const sidebar = document.getElementById('catalogSidebar');
    const openBtn = document.getElementById('openFilterBtn');
    const closeBtn = document.getElementById('closeFilterBtn');
    const overlay = document.getElementById('mobileOverlay'); // Берем оверлей из main.js

    if (!sidebar || !openBtn) return;

    openBtn.addEventListener('click', () => {
        sidebar.classList.add('active');
        overlay.classList.add('active');
    });

    closeBtn.addEventListener('click', () => {
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
    });

    // Закрываем при клике на оверлей (фон)
    overlay.addEventListener('click', () => {
        sidebar.classList.remove('active');
    });
}

/* =========================================
   2. ЗАГРУЗКА ДАННЫХ ИЗ SUPABASE
   ========================================= */
async function loadData() {
    try {
        // Загружаем категории
        const { data: categories, error: catError } = await supabase
            .from('categories')
            .select('*')
            .order('sort_order');
        
        if (catError) throw catError;
        allCategories = categories;
        renderCategoryFilters(categories);

        // Загружаем товары (только активные)
        const { data: products, error: prodError } = await supabase
            .from('products')
            .select(`
                id, name, price, old_price, image_url, stock, sku,
                categories ( name_ru )
            `)
            .eq('is_active', true)
            .order('created_at', { ascending: false });

        if (prodError) throw prodError;
        allProducts = products;

        // Проверяем, есть ли параметры в URL (например, ?category=engine или ?search=фильтр)
        applyUrlParams();
        
        // Отрисовываем товары
        applyFiltersAndRender();

    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
        document.getElementById('catalogProducts').innerHTML = 
            '<p style="color: red;">Не удалось загрузить каталог. Проверьте подключение.</p>';
    }
}

/* =========================================
   3. ОТРИСОВКА ФИЛЬТРОВ КАТЕГОРИЙ
   ========================================= */
function renderCategoryFilters(categories) {
    const container = document.getElementById('categoryFilters');
    
    // Оставляем первый пункт "Все категории"
    container.innerHTML = `
        <li>
            <label>
                <input type="radio" name="category" value="" checked> Все категории
            </label>
        </li>
    `;

    categories.forEach(cat => {
        const li = document.createElement('li');
        li.innerHTML = `
            <label>
                <input type="radio" name="category" value="${cat.slug}" data-id="${cat.id}"> 
                ${cat.name_ru}
            </label>
        `;
        container.appendChild(li);
    });

    // Добавляем обработчик на изменение радио-кнопок
    container.addEventListener('change', () => {
        applyFiltersAndRender();
    });
}

/* =========================================
   4. ФИЛЬТРАЦИЯ, СОРТИРОВКА И ПОИСК
   ========================================= */
function initEventListeners() {
    const searchInput = document.getElementById('searchInput');
    const sortSelect = document.getElementById('sortSelect');
    const minPrice = document.getElementById('minPrice');
    const maxPrice = document.getElementById('maxPrice');
    const applyPriceBtn = document.getElementById('applyPriceBtn');

    // Поиск с задержкой (чтобы не грузить каждую букву)
    let searchTimeout;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(applyFiltersAndRender, 300);
    });

    // Сортировка
    sortSelect.addEventListener('change', applyFiltersAndRender);

    // Фильтр по цене
    applyPriceBtn.addEventListener('click', applyFiltersAndRender);
    // Также применяем при нажатии Enter в полях ввода
    [minPrice, maxPrice].forEach(input => {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') applyFiltersAndRender();
        });
    });
}

// Главная функция фильтрации
function applyFiltersAndRender() {
    const searchQuery = document.getElementById('searchInput').value.toLowerCase().trim();
    const selectedCategory = document.querySelector('input[name="category"]:checked').value;
    const minP = parseFloat(document.getElementById('minPrice').value) || 0;
    const maxP = parseFloat(document.getElementById('maxPrice').value) || Infinity;
    const sortType = document.getElementById('sortSelect').value;

    // 1. Фильтруем
    let filtered = allProducts.filter(product => {
        // Поиск по названию или артикулу
        const matchesSearch = product.name.toLowerCase().includes(searchQuery) || 
                              (product.sku && product.sku.toLowerCase().includes(searchQuery));
        
        // Фильтр по категории (по slug)
        let matchesCategory = true;
        if (selectedCategory !== '') {
            // Находим ID категории по slug
            const catObj = allCategories.find(c => c.slug === selectedCategory);
            matchesCategory = catObj && product.categories?.name_ru === catObj.name_ru;
        }

        // Фильтр по цене
        const matchesPrice = product.price >= minP && product.price <= maxP;

        return matchesSearch && matchesCategory && matchesPrice;
    });

    // 2. Сортируем
    if (sortType === 'price_asc') {
        filtered.sort((a, b) => a.price - b.price);
    } else if (sortType === 'price_desc') {
        filtered.sort((a, b) => b.price - a.price);
    } else if (sortType === 'name_asc') {
        filtered.sort((a, b) => a.name.localeCompare(b.name));
    }
    // 'newest' — по умолчанию (как загрузили из базы)

    // 3. Отрисовываем
    renderProducts(filtered);
}

/* =========================================
   5. ОТРИСОВКА КАРТОЧЕК ТОВАРОВ
   ========================================= */
function renderProducts(products) {
    const grid = document.getElementById('catalogProducts');
    const noResults = document.getElementById('noResults');
    
    grid.innerHTML = '';

    if (products.length === 0) {
        grid.style.display = 'none';
        noResults.style.display = 'block';
        return;
    }

    grid.style.display = 'grid';
    noResults.style.display = 'none';

    products.forEach(product => {
        // Если нет картинки, используем заглушку (иконку)
        const imageHtml = product.image_url 
            ? `<img src="${product.image_url}" alt="${product.name}" class="product-img" loading="lazy">`
            : `<div class="product-img-placeholder"><i class="fa-solid fa-gear"></i></div>`;

        // Форматируем цену
        const formattedPrice = new Intl.NumberFormat('ru-RU').format(product.price) + ' сом';
        
        // Старая цена (если есть скидка)
        const oldPriceHtml = product.old_price 
            ? `<span class="old-price">${new Intl.NumberFormat('ru-RU').format(product.old_price)} сом</span>` 
            : '';

        // Проверка наличия
        const stockHtml = product.stock > 0 
            ? `<span class="stock-status in-stock">В наличии</span>`
            : `<span class="stock-status out-stock">Нет в наличии</span>`;

        const card = document.createElement('a');
        card.href = `product.html?id=${product.id}`;
        card.className = 'product-card';
        card.innerHTML = `
            <div class="product-image-wrap">
                ${imageHtml}
            </div>
            <div class="product-info">
                <span class="product-category">${product.categories?.name_ru || 'Запчасти'}</span>
                <h3 class="product-name">${product.name}</h3>
                <div class="product-price-wrap">
                    <div class="product-price">${formattedPrice}</div>
                    ${oldPriceHtml}
                </div>
                ${stockHtml}
            </div>
        `;
        grid.appendChild(card);
    });
}

/* =========================================
   6. ОБРАБОТКА URL-ПАРАМЕТРОВ (Крошки)
   ========================================= */
function applyUrlParams() {
    const urlParams = new URLSearchParams(window.location.search);
    
    // Если пришли с главной страницы по категории (например, ?category=engine)
    const categoryParam = urlParams.get('category');
    if (categoryParam) {
        const radio = document.querySelector(`input[name="category"][value="${categoryParam}"]`);
        if (radio) radio.checked = true;
    }

    // Если пришли из формы подбора по авто (например, ?make=...&model=...)
    // Примечание: для полноценного поиска по авто нужно связывать товары с таблицей product_fitment.
    // Пока мы просто показываем уведомление, чтобы пользователь знал, что фильтр применен.
    const makeParam = urlParams.get('make');
    if (makeParam) {
        // Можно добавить баннер "Показаны детали для вашего авто"
        console.log('Загружен фильтр по авто:', makeParam);
    }
}