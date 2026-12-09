import { supabase } from './supabase.js';

document.addEventListener('DOMContentLoaded', () => {
    const loginSection = document.getElementById('loginSection');
    const dashboardSection = document.getElementById('dashboardSection');
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const logoutBtn = document.getElementById('logoutBtn');
    const addProductForm = document.getElementById('addProductForm');
    const adminMessage = document.getElementById('adminMessage');
    const categorySelect = document.getElementById('prodCategory');

    // 1. Проверяем, не вошел ли админ уже (сессия)
    checkSession();

    async function checkSession() {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
            showDashboard();
        }
    }

    // 2. Обработка входа
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('adminEmail').value;
        const password = document.getElementById('adminPassword').value;
        
        loginError.style.display = 'none';
        const submitBtn = loginForm.querySelector('button');
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Вход...';

        try {
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;
            
            showDashboard();
        } catch (error) {
            loginError.textContent = 'Ошибка входа: ' + (error.message === 'Invalid login credentials' ? 'Неверный email или пароль' : error.message);
            loginError.style.display = 'block';
        } finally {
            submitBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Войти';
        }
    });

    // 3. Выход
    logoutBtn.addEventListener('click', async () => {
        await supabase.auth.signOut();
        window.location.reload();
    });

    // 4. Показ панели и загрузка категорий
    async function showDashboard() {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'block';
        loadCategories();
    }

    // Загрузка категорий в селект
    async function loadCategories() {
        const { data: categories, error } = await supabase.from('categories').select('*').order('name_ru');
        if (error) return console.error(error);
        
        categorySelect.innerHTML = '<option value="">Выберите категорию</option>';
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = cat.name_ru;
            categorySelect.appendChild(option);
        });
    }

    // 5. Добавление товара
    addProductForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = addProductForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Сохранение...';
        submitBtn.disabled = true;
        adminMessage.style.display = 'none';

        try {
            // Собираем данные
            const name = document.getElementById('prodName').value;
            const category_id = categorySelect.value;
            const price = parseFloat(document.getElementById('prodPrice').value);
            const old_price = parseFloat(document.getElementById('prodOldPrice').value) || null;
            const stock = parseInt(document.getElementById('prodStock').value);
            const sku = document.getElementById('prodSku').value || null;
            const description = document.getElementById('prodDesc').value || null;
            const is_featured = document.getElementById('prodFeatured').checked;
            const imageFile = document.getElementById('prodImage').files[0];

            let image_url = null;

            // Если есть фото - загружаем в Storage
            if (imageFile) {
                const fileExt = imageFile.name.split('.').pop();
                const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
                
                const { error: uploadError } = await supabase.storage
                    .from('products')
                    .upload(fileName, imageFile);

                if (uploadError) throw new Error('Ошибка загрузки фото: ' + uploadError.message);

                // Получаем публичную ссылку
                const { data: { publicUrl } } = supabase.storage.from('products').getPublicUrl(fileName);
                image_url = publicUrl;
            }

            // Сохраняем товар в БД
            const { error: dbError } = await supabase.from('products').insert([{
                name, category_id, price, old_price, stock, sku, description, is_featured, image_url
            }]);

            if (dbError) throw dbError;

            // Успех!
            showMessage('Товар успешно добавлен! Он уже на сайте.', 'success');
            addProductForm.reset();
            
        } catch (error) {
            showMessage('Ошибка: ' + error.message, 'error');
        } finally {
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
        }
    });

    function showMessage(msg, type) {
        adminMessage.textContent = msg;
        adminMessage.className = `admin-message ${type}`;
        adminMessage.style.display = 'block';
        setTimeout(() => { adminMessage.style.display = 'none'; }, 5000);
    }
});