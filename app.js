const DB_NAME = "mendakiiwKuDB";
const DB_VERSION = 1;

const DEFAULT_CATEGORIES = [
  "Peralatan Jalan",
  "Pakaian",
  "Alas Kaki",
  "Peralatan Camp",
  "Peralatan Tidur",
  "Makan & Masak",
  "Logistik",
  "MCK & Perawatan Diri",
  "P3K & Kesehatan",
  "Survival & Repair",
  "Navigasi",
  "Peralatan Technical",
  "Elektronik & Wadah"
];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      const categories = db.createObjectStore(
        "categories",
        { keyPath: "id", autoIncrement: true }
      );

      db.createObjectStore(
        "gear",
        { keyPath: "id", autoIncrement: true }
      );

      DEFAULT_CATEGORIES.forEach((name) => {
        categories.add({
          name,
          type: "standard",
          locked: true
        });
      });
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getCategories() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction("categories", "readonly");
    const request = transaction.objectStore("categories").getAll();

    request.onsuccess = () => {
      resolve(request.result);
      db.close();
    };

    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

console.log("Database mendakiiw ku siap digunakan.");
