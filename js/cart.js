import { supabase } from './supabase.js';

// Загружаем корзину из localStorage (или создаем пустой массив)
let cart = JSON.parse(localStorage.getItem('cart') || '[]');

// DOM Элементы
const emptyCart = document.getElementById('emptyCart');
const cartContent = document.getElementById('cartContent');
const cartItemsList = document.getElementById('cartItemsList');
const cartTotalPrice = document.getElementById('cartTotalPrice');
const checkoutForm = document.getElementById('checkoutForm');
const checkoutBtn = document.getElementById('checkoutBtn');
const checkoutError = document.getElementById('checkoutError');
const successScreen = document.getElementById('successScreen');

document.addEventListener('DOMContentLoaded', () => {
    renderCart();
    initCartEvents();
    initCheckout();
});

/* =========================================
   1. ОТРИСОВКА КОРЗИНЫ
   ========================================= */
function renderCart() {
    // Если корзина пуста
    if (cart.length === 0) {
        emptyCart.style.display = 'block';
        cartContent.style.display = 'none';
        updateHeaderCount(0);
        return;
    }

    // Показываем контент
    emptyCart.style.display = 'none';
    cartContent.style.display = 'grid';

    // Очищаем список
    cartItemsList.innerHTML = '';

    let total = 0;
    let totalItems = 0;

    // Проходимся по каждому товару
    cart.forEach(item => {
        const itemTotal = item.price * item.qty;
        total += itemTotal;
        totalItems += item.qty;

        // Если нет фото, ставим заглушку
        const imgHtml = item.image_url 
            ? `<img src="${item.image_url}" alt="${item.name}">`
            : `<i class="fa-solid fa-gear text-muted" style="font-size: 2rem;"></i>`;

        // Форматируем цены
        const formattedPrice = new Intl.NumberFormat('ru-RU').format(item.price) + ' сом';
        const formattedTotal = new Intl.NumberFormat('ru-RU').format(itemTotal) + ' сом';

        const itemDiv = document.createElement('div');
        itemDiv.className = 'cart-item';
        itemDiv.innerHTML = `
            <div class="cart-item-img">${imgHtml}</div>
            <div class="cart-item-info">
                <a href="product.html?id=${item.id}" class="cart-item-name">${item.name}</a>
                <div class="cart-item-price">${formattedPrice}</div>
            </div>
            <div class="cart-item-controls">
                <div class="cart-item-qty">
                    <button class="qty-minus" data-id="${item.id}"><i class="fa-solid fa-minus"></i></button>
                    <span>${item.qty}</span>
                    <button class="qty-plus" data-id="${item.id}"><i class="fa-solid fa-plus"></i></button>
                </div>
                <div class="cart-item-total" style="font-weight: 700; min-width: 80px; text-align: right;">${formattedTotal}</div>
                <button class="cart-item-remove" data-id="${item.id}" aria-label="Удалить">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
        cartItemsList.appendChild(itemDiv);
    });

    // Выводим итог
    cartTotalPrice.textContent = new Intl.NumberFormat('ru-RU').format(total) + ' сом';
    updateHeaderCount(totalItems);
}

/* =========================================
   2. ОБРАБОТКА КНОПОК (+ / - / Удалить)
   ========================================= */
function initCartEvents() {
    // Используем делегирование событий, так как элементы создаются динамически
    cartItemsList.addEventListener('click', (e) => {
        const minusBtn = e.target.closest('.qty-minus');
        const plusBtn = e.target.closest('.qty-plus');
        const removeBtn = e.target.closest('.cart-item-remove');

        if (minusBtn) {
            const id = minusBtn.dataset.id;
            changeQty(id, -1);
        } else if (plusBtn) {
            const id = plusBtn.dataset.id;
            changeQty(id, 1);
        } else if (removeBtn) {
            const id = removeBtn.dataset.id;
            removeItem(id);
        }
    });
}

function changeQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if (!item) return;

    item.qty += delta;

    // Если количество упало до 0, удаляем товар
    if (item.qty <= 0) {
        removeItem(id);
        return;
    }

    // Ограничение на 99 штук
    if (item.qty > 99) {
        item.qty = 99;
        alert('Максимум 99 штук одного товара');
    }

    saveAndRender();
}

function removeItem(id) {
    cart = cart.filter(i => i.id !== id);
    saveAndRender();
}

function saveAndRender() {
    localStorage.setItem('cart', JSON.stringify(cart));
    renderCart();
}

function updateHeaderCount(count) {
    const cartCountElement = document.getElementById('cartCount');
    if (cartCountElement) {
        cartCountElement.textContent = count;
        cartCountElement.style.display = count > 0 ? 'flex' : 'none';
    }
}

/* =========================================
   3. ОФОРМЛЕНИЕ ЗАКАЗА (Отправка в RPC)
   ========================================= */
function initCheckout() {
    checkoutForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Меняем кнопку на "Загрузка"
        const originalText = checkoutBtn.innerHTML;
        checkoutBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Оформление...';
        checkoutBtn.disabled = true;
        checkoutError.style.display = 'none';

        const name = document.getElementById('customerName').value.trim();
        const phone = document.getElementById('customerPhone').value.trim();
        const comment = document.getElementById('customerComment').value.trim();

        // Формируем массив для RPC функции: только ID и количество
        // (цены база проверит сама!)
        const itemsPayload = cart.map(item => ({
            product_id: item.id,
            qty: item.qty
        }));

        try {
            // Вызываем нашу безопасную функцию в Postgres
            const { data, error } = await supabase.rpc('create_order', {
                p_customer_name: name,
                p_phone: phone,
                p_comment: comment,
                p_items: itemsPayload
            });

            if (error) throw error;

            // Успех!
            localStorage.removeItem('cart'); // Очищаем корзину
            cartContent.style.display = 'none';
            successScreen.style.display = 'block';

        } catch (error) {
            console.error('Ошибка при создании заказа:', error);
            
            // Выводим понятную ошибку пользователю
            let errorMsg = 'Произошла ошибка при оформлении. Попробуйте позже.';
            if (error.message.includes('Товар не найден')) {
                errorMsg = 'К сожалению, одного из товаров уже нет в наличии. Обновите корзину.';
            } else if (error.message.includes('Корзина пуста')) {
                errorMsg = 'Ваша корзина пуста.';
            } else {
                errorMsg = error.message;
            }

            checkoutError.textContent = errorMsg;
            checkoutError.style.display = 'block';
            
            // Возвращаем кнопку
            checkoutBtn.innerHTML = originalText;
            checkoutBtn.disabled = false;
        }
    });
}