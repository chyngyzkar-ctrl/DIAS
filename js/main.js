// Подключаем клиента Supabase
import { supabase } from './supabase.js';

document.addEventListener('DOMContentLoaded', () => {
    initMobileMenu();
    initCartCount();
    initCarSelector();
    loadFeaturedProducts();
});

/* =========================================
   1. МОБИЛЬНОЕ МЕНЮ
   ========================================= */
function initMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mainNav = document.getElementById('mainNav');
    const overlay = document.getElementById('mobileOverlay');
    const navLinks = mainNav.querySelectorAll('a');

    // Открытие/закрытие меню
    function toggleMenu() {
        mainNav.classList.toggle('active');
        overlay.classList.toggle('active');
        
        // Меняем иконку бургера на крестик и обратно
        const icon = mobileMenuBtn.querySelector('i');
        if (mainNav.classList.contains('active')) {
            icon.classList.remove('fa-bars');
            icon.classList.add('fa-xmark');
        } else {
            icon.classList.remove('fa-xmark');
            icon.classList.add('fa-bars');
        }
    }

    mobileMenuBtn.addEventListener('click', toggleMenu);
    overlay.addEventListener('click', toggleMenu);

    // Закрываем меню при клике на ссылку
    navLinks.forEach(link => {
        link.addEventListener('click', toggleMenu);
    });
}

/* =========================================
   2. ПОДСЧЕТ ТОВАРОВ В КОРЗИНЕ
   ========================================= */
function initCartCount() {
    const cartCountElement = document.getElementById('cartCount');
    if (!cartCountElement) return;

    // Берем корзину из localStorage (если пусто, то пустой массив)
    const cart = JSON.parse(localStorage.getItem('cart') || '[]');
    
    // Считаем общее количество товаров (сумма всех quantity)
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    
    cartCountElement.textContent = totalItems;
    // Скрываем кружок, если корзина пуста
    cartCountElement.style.display = totalItems > 0 ? 'flex' : 'none';
}

/* =========================================
   3. ПОДБОР ПО АВТОМОБИЛЮ (Форма на главной)
   ========================================= */
async function initCarSelector() {
    const selectMake = document.getElementById('selectMake');
    const selectModel = document.getElementById('selectModel');
    const selectYear = document.getElementById('selectYear');
    const form = document.getElementById('carSelectorForm');

    if (!selectMake) return; // Защита, если элемента нет на странице

    // 1. Загружаем марки авто из базы
    try {
        const { data: makes, error } = await supabase
            .from('car_makes')
            .select('*')
            .order('name');

        if (error) throw error;

        makes.forEach(make => {
            const option = document.createElement('option');
            option.value = make.id;
            option.textContent = make.name;
            selectMake.appendChild(option);
        });
    } catch (error) {
        console.error('Ошибка загрузки марок:', error);
    }

    // 2. При выборе марки загружаем модели
    selectMake.addEventListener('change', async (e) => {
        const makeId = e.target.value;
        
        // Сбрасываем и блокируем следующие селекты
        selectModel.innerHTML = '<option value="">Выберите модель</option>';
        selectYear.innerHTML = '<option value="">Сначала модель</option>';
        selectModel.disabled = true;
        selectYear.disabled = true;

        if (!makeId) return;

        try {
            const { data: models, error } = await supabase
                .from('car_models')
                .select('*')
                .eq('make_id', makeId)
                .order('name');

            if (error) throw error;

            models.forEach(model => {
                const option = document.createElement('option');
                option.value = model.id;
                option.textContent = model.name;
                // Сохраняем годы в data-атрибуты для следующего шага
                option.dataset.yearFrom = model.year_from;
                option.dataset.yearTo = model.year_to;
                selectModel.appendChild(option);
            });
            selectModel.disabled = false;
        } catch (error) {
            console.error('Ошибка загрузки моделей:', error);
        }
    });

    // 3. При выборе модели генерируем годы выпуска
    selectModel.addEventListener('change', (e) => {
        const selectedOption = e.target.options[e.target.selectedIndex];
        
        selectYear.innerHTML = '<option value="">Выберите год</option>';
        selectYear.disabled = true;

        if (!e.target.value) return;

        const yearFrom = parseInt(selectedOption.dataset.yearFrom);
        const yearTo = parseInt(selectedOption.dataset.yearTo);
        const currentYear = new Date().getFullYear();

        // Генерируем список от текущего года до yearFrom
        const startYear = yearTo || currentYear;
        
        for (let year = startYear; year >= yearFrom; year--) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            selectYear.appendChild(option);
        }
        selectYear.disabled = false;
    });

    // 4. Отправка формы (переход в каталог с фильтрами)
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const makeId = selectMake.value;
        const modelId = selectModel.value;
        const year = selectYear.value;

        if (makeId && modelId && year) {
            // Переходим в каталог с параметрами в URL
            window.location.href = `catalog.html?make=${makeId}&model=${modelId}&year=${year}`;
        }
    });
}

/* =========================================
   4. ЗАГРУЗКА ХИТОВ ПРОДАЖ (Товары на главной)
   ========================================= */
async function loadFeaturedProducts() {
    const grid = document.getElementById('featuredProducts');
    if (!grid) return;

    try {
        // Запрашиваем 4 товара, которые помечены как is_featured
        const { data: products, error } = await supabase
            .from('products')
            .select(`
                id, name, price, image_url, stock,
                categories ( name_ru )
            `)
            .eq('is_active', true)
            .eq('is_featured', true)
            .limit(4);

        if (error) throw error;

        // Очищаем скелетоны
        grid.innerHTML = '';

        if (products.length === 0) {
            grid.innerHTML = '<p style="color: var(--text-muted);">Пока нет хитов продаж. Добавьте их в админке.</p>';
            return;
        }

        // Рендерим карточки
        products.forEach(product => {
            // Если нет картинки, используем заглушку (иконку)
            const imageHtml = product.image_url 
                ? `<img src="${product.image_url}" alt="${product.name}" class="product-img" loading="lazy">`
                : `<div class="product-img-placeholder"><i class="fa-solid fa-gear"></i></div>`;

            // Форматируем цену (например: 1 500 сом)
            const formattedPrice = new Intl.NumberFormat('ru-RU').format(product.price) + ' сом';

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
                    <div class="product-price">${formattedPrice}</div>
                </div>
            `;
            grid.appendChild(card);
        });

    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
        grid.innerHTML = '<p style="color: red;">Не удалось загрузить товары. Проверьте консоль.</p>';
    }
}