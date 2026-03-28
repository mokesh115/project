// ==============================================
// YUMMY KITCHEN - ORDER MANAGEMENT SYSTEM
// ==============================================

// API Configuration
const API = {
    BASE_URL: '', // empty string ensures endpoints keep leading slash
    ENDPOINTS: {
        ORDER: '/order',
        ORDERS: '/orders',
        START_COOKING: '/start',
        MARK_READY: '/ready',
        SERVE: '/serve'
    }
};

// Application State
const app = {
    orders: [],
    updateInterval: null,
    isLoading: false,
    refreshRate: 1000 // milliseconds
};

// ==============================================
// UTILITY FUNCTIONS
// ==============================================

/**
 * Show temporary notification message
 */
function showNotification(message, type = 'success', duration = 3000) {
    const notification = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    const icon = type === 'success' ? '✓' : '✕';
    
    notification.className = `fixed top-4 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-2 z-50 animate-fade-in`;
    notification.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('animate-fade-out');
        setTimeout(() => notification.remove(), 300);
    }, duration);
}

/**
 * Make API request with error handling
 */
async function apiRequest(endpoint, method = 'GET', params = null) {
    try {
        let url = API.BASE_URL + endpoint;
        const options = { method };

        if (method === 'POST' && params) {
            const queryParams = new URLSearchParams(params).toString();
            url += '?' + queryParams;
        }

        const response = await fetch(url, options);

        if (!response.ok) {
            throw new Error(`API Error: ${response.status} ${response.statusText}`);
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return await response.json();
        } else {
            return await response.text();
        }
    } catch (error) {
        console.error('API Request Failed:', error);
        showNotification('Connection error. Please try again.', 'error');
        throw error;
    }
}

/**
 * Get customer name with fallback
 */
function getCustomerName() {
    const nameInput = document.getElementById('customer-name');
    return nameInput ? nameInput.value.trim() || 'Guest' : 'Guest';
}

/**
 * Format order display with emoji and details
 */
function formatOrderCard(order) {
    const { id, item, name, status } = order;
    
    let statusIcon = '⏳';
    let statusClass = 'status-pending';
    let statusText = 'Pending';
    let animation = '';

    if (status === 'cooking') {
        statusIcon = '🔥';
        statusClass = 'status-cooking';
        statusText = 'Cooking';
        animation = 'cooking-animation';
    } else if (status === 'ready') {
        statusIcon = '✅';
        statusClass = 'status-ready';
        statusText = 'Ready!';
    }

    return `
        <div class="order-card ${statusClass} rounded-2xl p-3 border-2 flex items-center gap-3" data-id="${id}">
            <span class="text-3xl ${animation}">🍽️</span>
            <div class="flex-1 min-w-0">
                <p class="font-bold text-gray-800 text-sm truncate">${item}</p>
                <p class="text-xs text-gray-600 truncate">for ${name}</p>
            </div>
            <div class="text-right">
                <span class="text-lg">${statusIcon}</span>
                <p class="text-xs font-semibold">${statusText}</p>
            </div>
        </div>
    `;
}

// ==============================================
// CORE FUNCTIONS - PRODUCER (CUSTOMER)
// ==============================================

/**
 * Place a new order
 */
async function addOrder(emoji, itemName) {
    const customerName = getCustomerName();

    // Check buffer limit (5 orders max)
    if (app.orders.length >= 5) {
        showNotification('⚠️ Kitchen is busy! Please wait for orders to be served.', 'error');
        const warning = document.getElementById('limit-warning');
        if (warning) warning.classList.remove('hidden');
        return;
    }

    try {
        const params = {
            item: itemName,
            name: customerName
        };

        const response = await apiRequest(API.ENDPOINTS.ORDER, 'POST', params);
        
        // Show success notification
        showNotification('🍕 ' + response, 'success');
        
        // Clear any warning messages
        const warning = document.getElementById('limit-warning');
        if (warning) warning.classList.add('hidden');

        // Update display
        await updateOrders();
    } catch (error) {
        console.error('Failed to place order:', error);
    }
}

// ==============================================
// CORE FUNCTIONS - QUEUE (BUFFER)
// ==============================================

/**
 * Fetch and update all orders from server
 */
async function updateOrders() {
    try {
        const data = await apiRequest(API.ENDPOINTS.ORDERS, 'GET');
        app.orders = data;
        updateUI();
    } catch (error) {
        console.error('Failed to update orders:', error);
    }
}

/**
 * Update the UI based on current orders
 */
function updateUI() {
    updateQueueDisplay();
    updateStats();
    updateCurrentOrder();
    updateButtonStates();
}

/**
 * Update queue list display
 */
function updateQueueDisplay() {
    const queueList = document.getElementById('queue-list');
    if (!queueList) return;

    if (app.orders.length === 0) {
        queueList.innerHTML = `
            <div class="text-center py-8 text-gray-400">
                <span class="text-4xl block mb-2">🍽️</span>
                <p class="text-sm">No orders yet...</p>
                <p class="text-xs">Place an order to begin!</p>
            </div>
        `;
    } else {
        queueList.innerHTML = app.orders.map(order => formatOrderCard(order)).join('');
    }
}

/**
 * Update order statistics
 */
function updateStats() {
    const pending = app.orders.filter(o => o.status === 'pending').length;
    const cooking = app.orders.filter(o => o.status === 'cooking').length;
    const ready = app.orders.filter(o => o.status === 'ready').length;

    const updates = {
        'pending-count': pending.toString(),
        'cooking-count': cooking.toString(),
        'ready-count': ready.toString(),
        'total-orders': app.orders.length.toString()
    };

    Object.entries(updates).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
}

/**
 * Update current order being cooked
 */
function updateCurrentOrder() {
    const currentOrderDiv = document.getElementById('current-order');
    const chefIcon = document.getElementById('chef-icon');
    if (!currentOrderDiv) return;

    const cookingOrder = app.orders.find(o => o.status === 'cooking');
    
    if (cookingOrder) {
        currentOrderDiv.innerHTML = `
            <span class="text-4xl block mb-1 cooking-animation">🔥</span>
            <p class="font-bold text-gray-800">${cookingOrder.item}</p>
            <p class="text-xs text-gray-600">for ${cookingOrder.name}</p>
            <p class="text-xs text-orange-500 font-semibold mt-1">🔥 Cooking...</p>
        `;
        if (chefIcon) chefIcon.classList.add('cooking-animation');
    } else {
        const readyOrder = app.orders.find(o => o.status === 'ready');
        if (readyOrder) {
            currentOrderDiv.innerHTML = `
                <span class="text-4xl block mb-1">✨</span>
                <p class="font-bold text-gray-800">${readyOrder.item}</p>
                <p class="text-xs text-gray-600">for ${readyOrder.name}</p>
                <p class="text-xs text-green-500 font-semibold mt-1">✅ Ready to serve!</p>
            `;
        } else {
            currentOrderDiv.innerHTML = `
                <span class="text-3xl block mb-1">😴</span>
                <p class="text-sm text-gray-500">Kitchen is idle</p>
            `;
        }
        if (chefIcon) chefIcon.classList.remove('cooking-animation');
    }
}

/**
 * Update button disabled states based on order status
 */
function updateButtonStates() {
    const hasPending = app.orders.some(o => o.status === 'pending');
    const hasCooking = app.orders.some(o => o.status === 'cooking');
    const hasReady = app.orders.some(o => o.status === 'ready');

    const cookBtn = document.getElementById('cook-btn');
    const readyBtn = document.getElementById('ready-btn');
    const serveBtn = document.getElementById('serve-btn');

    if (cookBtn) cookBtn.disabled = !hasPending || hasCooking;
    if (readyBtn) readyBtn.disabled = !hasCooking;
    if (serveBtn) serveBtn.disabled = !hasReady;
}

// ==============================================
// CORE FUNCTIONS - CONSUMER (KITCHEN)
// ==============================================

/**
 * Start cooking the next pending order
 */
async function processNextOrder() {
    try {
        const response = await apiRequest(API.ENDPOINTS.START_COOKING, 'POST');
        showNotification('🔥 Started cooking!', 'success');
        await updateOrders();
    } catch (error) {
        showNotification('Failed to start cooking', 'error');
        console.error('Cook error:', error);
    }
}

/**
 * Mark current cooking order as ready
 */
async function markOrderReady() {
    try {
        const response = await apiRequest(API.ENDPOINTS.MARK_READY, 'POST');
        showNotification('✅ Order ready!', 'success');
        await updateOrders();
    } catch (error) {
        showNotification('Failed to mark order ready', 'error');
        console.error('Ready error:', error);
    }
}

/**
 * Serve and complete the ready order
 */
async function serveOrder() {
    try {
        const response = await apiRequest(API.ENDPOINTS.SERVE, 'POST');
        showNotification('🎉 Order served!', 'success');
        await updateOrders();
    } catch (error) {
        showNotification('Failed to serve order', 'error');
        console.error('Serve error:', error);
    }
}

// ==============================================
// INITIALIZATION & AUTO-UPDATE
// ==============================================

/**
 * Initialize the application
 */
function initializeApp() {
    console.log('🍳 Yummy Kitchen - Initializing...');
    
    // Initial load
    updateOrders();
    
    // Setup auto-refresh
    if (app.updateInterval) clearInterval(app.updateInterval);
    app.updateInterval = setInterval(() => {
        updateOrders();
    }, app.refreshRate);
    
    console.log('✅ Application ready!');
}

// Start the app when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}