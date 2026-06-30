const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const Datastore = require('nedb-promises');
const multer = require('multer');
const path = require('path');

const app = express();
const PORT = 3000;

// إعداد قواعد البيانات (المستخدمين، المنتجات، معلومات المطاعم)
const db = Datastore.create({ filename: './users.db', autoload: true });
const productsDb = Datastore.create({ filename: './products.db', autoload: true });
const restaurantDb = Datastore.create({ filename: './restaurant.db', autoload: true });

console.log("-> قواعد البيانات جاهزة ومتصلة.");

// إعداد multer لتخزين صور الوجبات المرفوعة
const storage = multer.diskStorage({
    destination: './public/uploads/',
    filename: function (req, file, cb) {
        cb(null, 'food-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
    secret: 'efood-secret-key',
    resave: false,
    saveUninitialized: true
}));

// مسارات الحسابات الأساسية
app.post('/register', async (req, res) => {
    const { username, password, role } = req.body;
    try {
        const userExists = await db.findOne({ username });
        if (userExists) return res.send('<h3>الاسم محجوز!</h3><a href="/">عودة</a>');
        const newUser = await db.insert({ username, password, role });
        req.session.user = newUser;
        redirectUser(role, res);
    } catch (err) { res.send('خطأ في التسجيل'); }
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await db.findOne({ username, password });
        if (user) { req.session.user = user; return redirectUser(user.role, res); }
        else { return res.send('بيانات خاطئة'); }
    } catch (err) { res.send('خطأ في الدخول'); }
});

// ميزات لوحة تحكم البائع (إضافة منتج مع صورة + تحديد موقع)
app.post('/vendor/add-product', upload.single('productImage'), async (req, res) => {
    const { productName, productPrice } = req.body;
    const imagePath = req.file ? '/uploads/' + req.file.filename : '/uploads/default.png';
    try {
        await productsDb.insert({
            name: productName,
            price: parseFloat(productPrice),
            image: imagePath
        });
        res.send('<h3>تم إضافة المنتج بنجاح!</h3><a href="/vendor.html">العودة للوحة التحكم</a>');
    } catch (err) { res.send('خطأ أثناء إضافة المنتج'); }
});

app.post('/vendor/update-restaurant', async (req, res) => {
    const { restaurantName, restaurantLocation } = req.body;
    try {
        await restaurantDb.update(
            { type: 'info' },
            { type: 'info', name: restaurantName, location: restaurantLocation },
            { upsert: true }
        );
        res.send('<h3>تم تحديث موقع ومعلومات المطعم بنجاح!</h3><a href="/vendor.html">العودة للوحة التحكم</a>');
    } catch (err) { res.send('خطأ أثناء تحديث البيانات'); }
});

// مسار إجباري لعرض تصميم واجهة البائع لتفادي الكاش أو الصفحات البيضاء
app.get('/vendor.html', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>e-Food | لوحة تحكم البائع</title>
        <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
    </head>
    <body class="bg-gray-100 text-gray-800 pb-12">
        <header class="bg-gray-800 text-white p-4 shadow-md flex justify-between items-center">
            <h1 class="text-lg font-bold">🏪 لوحة تحكم المطعم / السوبرماركت</h1>
            <a href="/" class="bg-gray-700 hover:bg-gray-600 text-xs px-3 py-1.5 rounded-xl">تسجيل خروج</a>
        </header>
        <main class="max-w-md mx-auto p-4 space-y-6">
            <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
                <h2 class="text-md font-bold text-gray-700 mb-3">📍 إعدادات المتجر والموقع</h2>
                <form action="/vendor/update-restaurant" method="POST" class="space-y-3">
                    <input type="text" name="restaurantName" placeholder="اسم المطعم أو السوبرماركت" required class="w-full border border-gray-300 rounded-xl p-2 text-sm text-right">
                    <input type="text" name="restaurantLocation" placeholder="موقع المطعم بالتفصيل (أو رابط الخريطة)" required class="w-full border border-gray-300 rounded-xl p-2 text-sm text-right">
                    <button type="submit" class="w-full bg-gray-800 text-white text-xs font-bold py-2.5 rounded-xl">حفظ معلومات الموقع</button>
                </form>
            </div>
            <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
                <h2 class="text-md font-bold text-red-500 mb-3">➕ إضافة وجبة / منتج جديد</h2>
                <form action="/vendor/add-product" method="POST" enctype="multipart/form-data" class="space-y-3">
                    <input type="text" name="productName" placeholder="اسم الوجبة أو المنتج" required class="w-full border border-gray-300 rounded-xl p-2 text-sm text-right">
                    <input type="number" name="productPrice" placeholder="السعر (ل.س)" required class="w-full border border-gray-300 rounded-xl p-2 text-sm text-right">
                    <input type="file" name="productImage" accept="image/*" required class="w-full text-xs text-gray-500">
                    <button type="submit" class="w-full bg-red-500 text-white text-xs font-bold py-2.5 rounded-xl">إضافة المنتج للقائمة فوراً</button>
                </form>
            </div>
        </main>
    </body>
    </html>
    `);
});

function redirectUser(role, res) {
    if (role === 'customer') res.redirect('/customer.html');
    else if (role === 'vendor') res.redirect('/vendor.html');
}

app.listen(PORT, () => {
    console.log(`\n🚀 سيرفر e-Food يعمل بنجاح على منفذ ${PORT}`);
});

