import { supabase } from './supabase.js';

// Получаем ID товара из адресной строки (например, product.html?id=...)
const urlParams = new URLSearchParams(window.location.search);
const productId = urlParams.get('id');

// DOM Элементы
const skeletons = [document.getElementById('gallerySkeleton'), document.getElementById('detailsSkeleton')];
const productContent = document.getElementById('productContent');
const productError = document.getElementById('productError');

let currentProduct = null; // Здесь будем хранить данные товара

document.addEventListener('DOMContentLoaded', () => {
    if (!productId) {
        showError();
        return;
    }
    loadProduct(productId);
    initQuantitySelector();
});

/* =========================================
   1. ЗАГРУЗКА ТОВАРА ИЗ SUPABASE
   ========================================= */
async function loadProduct(id) {
    try {
        const { data: product, error } = await supabase
            .from('products')
            .select(`
                *,
                categories ( name_ru )
            `)
            .eq('id', id)
            .eq('is_active', true)
            .single(); // .single() означает, что мы ждем ровно один результат

        if (error || !product) throw new Error('Товар не найден');

        currentProduct = product;
        renderProduct(product);

    } catch (error) {
        console.error('Ошибка загрузки товара:', error);
        showError();
    }
}

/* =========================================
   2. ОТРИСОВКА ДАННЫХ НА СТРАНИЦЕ
   ========================================= */
function renderProduct(product) {
    // Скрываем скелетоны, показываем контент
    skeletons.forEach(el => el.style.display = 'none');
    productContent.style.display = 'grid';

    // 1. Хлебные крошки и Заголовок страницы
    document.getElementById('bcProductName').textContent = product.name;
    document.title = `${product.name} | ДИАС-АВТО`;

    // 2. Картинка или заглушка
    const imageWrap = document.getElementById('mainImageWrap');
    if (product.image_url) {
        imageWrap.innerHTML = `<img src="${product.image_url}" alt="${product.name}">`;
    } else {
        imageWrap.innerHTML = `<div class="product-img-placeholder"><i class="fa-solid fa-gear"></i></div>`;
    }

    // 3. Категория и Артикул
    document.getElementById('pCategory').textContent = product.categories?.name_ru || 'Запчасти';
    document.getElementById('pSku').textContent = product.sku ? `Артикул: ${product.sku}` : 'Артикул: не указан';

    // 4. Название и Описание
    document.getElementById('pName').textContent = product.name;
    document.getElementById('pDesc').textContent = product.description || 'Подробное описание для этой детали пока не добавлено.';

    // 5. Цена
    const formattedPrice = new Intl.NumberFormat('ru-RU').format(product.price) + ' сом';
    document.getElementById('pPrice').textContent = formattedPrice;

    if (product.old_price) {
        const oldPriceEl = document.getElementById('pOldPrice');
        oldPriceEl.textContent = new Intl.NumberFormat('ru-RU').format(product.old_price) + ' сом';
        oldPriceEl.style.display = 'block';
    }

    // 6. Наличие на складе
    const availabilityEl = document.getElementById('pAvailability');
    if (product.stock > 0) {
        availabilityEl.textContent = `В наличии: ${product.stock} шт.`;
        availabilityEl.className = 'product-availability in-stock';
    } else {
        availabilityEl.textContent = 'Нет в наличии';
        availabilityEl.className = 'product-availability out-stock';
        document.getElementById('addToCartBtn').disabled = true; // Блокируем кнопку
        document.getElementById('addToCartBtn').style.opacity = '0.5';
        document.getElementById('addToCartBtn').style.cursor = 'not-allowed';
    }

    // 7. Ссылка на WhatsApp
    const waBtn = document.getElementById('waAskBtn');
    const waText = encodeURIComponent(`Здравствуйте! Хочу узнать о товаре: ${product.name} (Артикул: ${product.sku || 'нет'}). Есть в наличии?`);
    waBtn.href = `https://wa.me/996507378235?text=${waText}`;
}

/* =========================================
   3. ВЫБОР КОЛИЧЕСТВА (Плюс / Минус)
   ========================================= */
function initQuantitySelector() {
    const qtyInput = document.getElementById('pQty');
    const btnMinus = document.getElementById('qtyMinus');
    const btnPlus = document.getElementById('qtyPlus');

    btnMinus.addEventListener('click', () => {
        let currentVal = parseInt(qtyInput.value);
        if (currentVal > 1) {
            qtyInput.value = currentVal - 1;
        }
    });

    btnPlus.addEventListener('click', () => {
        let currentVal = parseInt(qtyInput.value);
        // Ограничиваем количество до 99 или до наличия на складе
        const maxStock = currentProduct ? currentProduct.stock : 99;
        if (currentVal < 99 && currentVal < maxStock) {
            qtyInput.value = currentVal + 1;
        } else if (currentVal >= maxStock) {
            alert(`На складе доступно только ${maxStock} шт.`);
        }
    });
}

/* =========================================
   4. ДОБАВЛЕНИЕ В КОРЗИНУ (localStorage)
   ========================================= */
document.getElementById('addToCartBtn').addEventListener('click', (e) => {
    if (!currentProduct) return;

    const qtyToAdd = parseInt(document.getElementById('pQty').value);
    const btn = e.currentTarget;

    // Получаем текущую корзину (или создаем пустую)
    let cart = JSON.parse(localStorage.getItem('cart') || '[]');

    // Проверяем, есть ли уже этот товар в корзине
    const existingItemIndex = cart.findIndex(item => item.id === currentProduct.id);

    if (existingItemIndex > -1) {
        // Если есть - увеличиваем количество
        cart[existingItemIndex].qty += qtyToAdd;
    } else {
        // Если нет - добавляем новый объект
        cart.push({
            id: currentProduct.id,
            name: currentProduct.name,
            price: currentProduct.price,
            image_url: currentProduct.image_url,
            qty: qtyToAdd
        });
    }

    // Сохраняем обратно в localStorage
    localStorage.setItem('cart', JSON.stringify(cart));

    // Обновляем счетчик в шапке
    updateCartCount(cart);

    // Визуальный отклик на кнопке
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-check"></i> Добавлено!';
    btn.style.background = 'var(--whatsapp)';
    btn.style.color = '#fff';

    setTimeout(() => {
        btn.innerHTML = originalText;
        btn.style.background = '';
        btn.style.color = '';
    }, 2000);
});

function updateCartCount(cart) {
    const cartCountElement = document.getElementById('cartCount');
    if (!cartCountElement) return;
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    cartCountElement.textContent = totalItems;
    cartCountElement.style.display = totalItems > 0 ? 'flex' : 'none';
}

/* =========================================
   5. ОШИБКА (Если товар не найден)
   ========================================= */
function showError() {
    skeletons.forEach(el => el.style.display = 'none');
    productContent.style.display = 'none';
    productError.style.display = 'block';
}