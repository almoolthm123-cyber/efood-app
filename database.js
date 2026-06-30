const Datastore = require('nedb-promises');
// إنشاء ملف لقاعدة البيانات باسم users.db داخل مجلد مشروعك
const db = Datastore.create({ filename: './users.db', autoload: true });

console.log("-> قاعدة البيانات الجديدة (NeDB) جاهزة وتعمل بنجاح!");

module.exports = db;

